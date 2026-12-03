import { type CanActivate, type ExecutionContext, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ATMOS_ERROR_CODES } from '@atmos/shared';
import { APP_CONFIG, type AppConfig } from '../../config/env.config';
import { AtmosException } from '../errors/atmos.exception';
import type { AtmosRequest } from '../types/request.types';

interface AccessJwtPayload {
  sub: string;
  email: string;
  typ: 'access';
}

function extractBearerToken(authHeader?: string): string | null {
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AtmosRequest>();
    const token = extractBearerToken(req.header('authorization'));

    if (!token) {
      throw new AtmosException({
        status: HttpStatus.UNAUTHORIZED,
        code: ATMOS_ERROR_CODES.UNAUTHORIZED,
        title: 'Authentication required',
        detail: 'A valid Bearer access token is required.',
      });
    }

    try {
      const payload = await this.jwtService.verifyAsync<AccessJwtPayload>(token, {
        secret: this.config.JWT_ACCESS_SECRET,
      });

      if (payload.typ !== 'access' || !payload.sub || !payload.email) {
        throw new Error('Invalid token payload');
      }

      req.user = { id: payload.sub, email: payload.email };
      return true;
    } catch (error) {
      const isExpired = error instanceof Error && error.name === 'TokenExpiredError';
      throw new AtmosException({
        status: HttpStatus.UNAUTHORIZED,
        code: isExpired ? ATMOS_ERROR_CODES.TOKEN_EXPIRED : ATMOS_ERROR_CODES.UNAUTHORIZED,
        title: isExpired ? 'Access token expired' : 'Invalid access token',
        detail: isExpired
          ? 'The access token has expired. Refresh your session and retry.'
          : 'The supplied access token is invalid.',
      });
    }
  }
}

@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AtmosRequest>();
    const authHeader = req.header('authorization');
    if (!authHeader) {
      return true;
    }

    const token = extractBearerToken(authHeader);
    if (!token) {
      throw new AtmosException({
        status: HttpStatus.UNAUTHORIZED,
        code: ATMOS_ERROR_CODES.UNAUTHORIZED,
        title: 'Invalid authorization header',
        detail: 'Authorization header must use Bearer token syntax.',
      });
    }

    try {
      const payload = await this.jwtService.verifyAsync<AccessJwtPayload>(token, {
        secret: this.config.JWT_ACCESS_SECRET,
      });
      if (payload.typ !== 'access' || !payload.sub || !payload.email) {
        throw new Error('Invalid token payload');
      }
      req.user = { id: payload.sub, email: payload.email };
      return true;
    } catch (error) {
      const isExpired = error instanceof Error && error.name === 'TokenExpiredError';
      throw new AtmosException({
        status: HttpStatus.UNAUTHORIZED,
        code: isExpired ? ATMOS_ERROR_CODES.TOKEN_EXPIRED : ATMOS_ERROR_CODES.UNAUTHORIZED,
        title: isExpired ? 'Access token expired' : 'Invalid access token',
        detail: isExpired
          ? 'The supplied access token has expired.'
          : 'The supplied access token is invalid.',
      });
    }
  }
}
