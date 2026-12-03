import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import type { CookieOptions } from 'express';
import {
  ATMOS_ERROR_CODES,
  type AuthSessionData,
  type RefreshTokenData,
  type UserProfile,
} from '@atmos/shared';
import { AtmosException } from '../common/errors/atmos.exception';
import { APP_CONFIG, type AppConfig } from '../config/env.config';
import { PrismaService } from '../database/prisma.service';
import type { LoginDto, RegisterDto } from './dto/auth.dto';

export interface RequestMeta {
  userAgent?: string;
  ip?: string;
}

export interface AuthServiceResult<T> {
  payload: T;
  refreshCookieValue?: string;
  clearCookie?: boolean;
}

// Constant Argon2id hash for timing-safe verification when an email is not found
const DUMMY_ARGON2_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHR2YWx1ZTEyMw$4B9yQ8L7pG2vW1sX5nH3kM9zR6tY0uC8eF2aD4jK6mI';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  getRefreshCookieOptions(clear = false): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.COOKIE_SECURE,
      sameSite: 'lax',
      path: '/api/v1/auth',
      ...(clear
        ? { maxAge: 0 }
        : { maxAge: this.config.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000 }),
    };
  }

  verifyOriginHeader(origin: string | undefined, referer: string | undefined): void {
    const candidate = origin ?? (referer ? this.extractOriginFromUrl(referer) : undefined);

    if (!candidate) {
      if (this.config.NODE_ENV === 'production') {
        throw new AtmosException({
          status: HttpStatus.FORBIDDEN,
          code: ATMOS_ERROR_CODES.FORBIDDEN,
          title: 'Forbidden origin',
          detail: 'Missing Origin header on cookie-authenticated request.',
        });
      }
      return;
    }

    if (!this.config.ALLOWED_ORIGINS.includes(candidate)) {
      throw new AtmosException({
        status: HttpStatus.FORBIDDEN,
        code: ATMOS_ERROR_CODES.FORBIDDEN,
        title: 'Forbidden origin',
        detail: 'Request origin is not permitted.',
      });
    }
  }

  async register(dto: RegisterDto, meta: RequestMeta): Promise<AuthServiceResult<AuthSessionData>> {
    const email = dto.email.trim().toLowerCase();
    const name = dto.name.trim();
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    const sessionId = randomUUID();
    const familyId = randomUUID();
    const secret = randomBytes(32).toString('base64url');
    const tokenHash = this.sha256(secret);
    const expiresAt = this.computeRefreshExpiry();

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            name,
            email,
            passwordHash,
            preference: {
              create: {
                units: 'metric',
                theme: 'system',
              },
            },
            refreshSessions: {
              create: {
                id: sessionId,
                familyId,
                tokenHash,
                expiresAt,
                userAgent: meta.userAgent?.slice(0, 512) ?? null,
                ipHash: meta.ip ? this.hashIp(meta.ip) : null,
              },
            },
          },
        });
        return created;
      });

      const accessToken = await this.signAccessToken(user.id, user.email);
      return {
        payload: {
          user: this.toUserProfile(user),
          accessToken,
          expiresIn: this.config.JWT_ACCESS_TTL_SECONDS,
        },
        refreshCookieValue: `${sessionId}.${secret}`,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AtmosException({
          status: HttpStatus.CONFLICT,
          code: ATMOS_ERROR_CODES.EMAIL_ALREADY_EXISTS,
          title: 'Email already registered',
          detail: 'An account with this email address already exists.',
        });
      }
      throw error;
    }
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<AuthServiceResult<AuthSessionData>> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    let validPassword = false;
    try {
      validPassword = await argon2.verify(user?.passwordHash ?? DUMMY_ARGON2_HASH, dto.password);
    } catch {
      validPassword = false;
    }

    if (!user || !validPassword) {
      throw new AtmosException({
        status: HttpStatus.UNAUTHORIZED,
        code: ATMOS_ERROR_CODES.INVALID_CREDENTIALS,
        title: 'Invalid credentials',
        detail: 'Email address or password is incorrect.',
      });
    }

    const sessionId = randomUUID();
    const familyId = randomUUID();
    const secret = randomBytes(32).toString('base64url');
    const tokenHash = this.sha256(secret);

    await this.prisma.refreshSession.create({
      data: {
        id: sessionId,
        userId: user.id,
        familyId,
        tokenHash,
        expiresAt: this.computeRefreshExpiry(),
        userAgent: meta.userAgent?.slice(0, 512) ?? null,
        ipHash: meta.ip ? this.hashIp(meta.ip) : null,
      },
    });

    const accessToken = await this.signAccessToken(user.id, user.email);

    return {
      payload: {
        user: this.toUserProfile(user),
        accessToken,
        expiresIn: this.config.JWT_ACCESS_TTL_SECONDS,
      },
      refreshCookieValue: `${sessionId}.${secret}`,
    };
  }

  async refresh(
    rawCookie: string | undefined,
    meta: RequestMeta,
  ): Promise<AuthServiceResult<RefreshTokenData>> {
    const parsed = this.parseCookie(rawCookie);
    if (!parsed) {
      throw this.unauthorizedRefresh();
    }

    const session = await this.prisma.refreshSession.findUnique({
      where: { id: parsed.sessionId },
      include: { user: true },
    });

    if (!session) {
      throw this.unauthorizedRefresh();
    }

    const presentedHash = this.sha256(parsed.secret);
    const hashMatches = this.constantTimeHexEquals(presentedHash, session.tokenHash);
    if (!hashMatches) {
      throw this.unauthorizedRefresh();
    }

    const now = new Date();
    if (session.expiresAt <= now) {
      throw this.unauthorizedRefresh();
    }

    // Check already-revoked session (multi-tab grace window vs token reuse attack)
    if (session.revokedAt !== null) {
      const elapsedMs = now.getTime() - session.revokedAt.getTime();
      const graceMs = this.config.REFRESH_GRACE_WINDOW_SECONDS * 1000;

      if (session.replacedById && elapsedMs >= 0 && elapsedMs <= graceMs) {
        const accessToken = await this.signAccessToken(session.user.id, session.user.email);
        return {
          payload: {
            accessToken,
            expiresIn: this.config.JWT_ACCESS_TTL_SECONDS,
          },
        };
      }

      this.logger.warn(
        { userId: session.userId, familyId: session.familyId },
        'Refresh token reuse detected; revoking entire session family',
      );
      await this.prisma.refreshSession.updateMany({
        where: { familyId: session.familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      throw this.unauthorizedRefresh();
    }

    // Rotate refresh session atomically
    const nextSessionId = randomUUID();
    const nextSecret = randomBytes(32).toString('base64url');
    const nextTokenHash = this.sha256(nextSecret);

    const rotated = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.refreshSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: now, replacedById: nextSessionId },
      });

      if (updated.count === 0) {
        return false;
      }

      await tx.refreshSession.create({
        data: {
          id: nextSessionId,
          userId: session.userId,
          familyId: session.familyId,
          tokenHash: nextTokenHash,
          expiresAt: this.computeRefreshExpiry(),
          userAgent: meta.userAgent?.slice(0, 512) ?? null,
          ipHash: meta.ip ? this.hashIp(meta.ip) : null,
        },
      });
      return true;
    });

    if (!rotated) {
      // Lost concurrent rotation race — issue access token within grace semantics
      const accessToken = await this.signAccessToken(session.user.id, session.user.email);
      return {
        payload: {
          accessToken,
          expiresIn: this.config.JWT_ACCESS_TTL_SECONDS,
        },
      };
    }

    const accessToken = await this.signAccessToken(session.user.id, session.user.email);
    return {
      payload: {
        accessToken,
        expiresIn: this.config.JWT_ACCESS_TTL_SECONDS,
      },
      refreshCookieValue: `${nextSessionId}.${nextSecret}`,
    };
  }

  async logout(rawCookie: string | undefined): Promise<void> {
    const parsed = this.parseCookie(rawCookie);
    if (!parsed) return;

    const session = await this.prisma.refreshSession.findUnique({
      where: { id: parsed.sessionId },
    });

    if (!session) return;
    const presentedHash = this.sha256(parsed.secret);
    if (!this.constantTimeHexEquals(presentedHash, session.tokenHash)) return;

    await this.prisma.refreshSession.updateMany({
      where: { familyId: session.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async signAccessToken(userId: string, email: string): Promise<string> {
    return this.jwtService.signAsync(
      { sub: userId, email, typ: 'access' },
      {
        secret: this.config.JWT_ACCESS_SECRET,
        expiresIn: this.config.JWT_ACCESS_TTL_SECONDS,
      },
    );
  }

  private toUserProfile(user: {
    id: string;
    name: string;
    email: string;
    createdAt: Date;
  }): UserProfile {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private parseCookie(raw: string | undefined): { sessionId: string; secret: string } | null {
    if (!raw) return null;
    const dotIndex = raw.indexOf('.');
    if (dotIndex <= 0) return null;
    const sessionId = raw.slice(0, dotIndex);
    const secret = raw.slice(dotIndex + 1);
    if (!UUID_REGEX.test(sessionId) || secret.length < 16 || secret.length > 256) {
      return null;
    }
    return { sessionId, secret };
  }

  private sha256(input: string): string {
    return createHash('sha256').update(input).digest('hex');
  }

  private hashIp(ip: string): string {
    return createHash('sha256').update(`${this.config.IP_HASH_SALT}:${ip}`).digest('hex');
  }

  private constantTimeHexEquals(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    return timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  }

  private computeRefreshExpiry(): Date {
    return new Date(Date.now() + this.config.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  }

  private extractOriginFromUrl(rawUrl: string): string | undefined {
    try {
      return new URL(rawUrl).origin;
    } catch {
      return undefined;
    }
  }

  private unauthorizedRefresh(): AtmosException {
    return new AtmosException({
      status: HttpStatus.UNAUTHORIZED,
      code: ATMOS_ERROR_CODES.UNAUTHORIZED,
      title: 'Invalid refresh session',
      detail: 'Refresh session is missing, expired, or revoked.',
    });
  }
}
