import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type {
  ApiSuccessResponse,
  AuthSessionData,
  LogoutData,
  RefreshTokenData,
} from '@atmos/shared';
import { RateLimitTier } from '../common/decorators/rate-limit-tier.decorator';
import type { AtmosRequest } from '../common/types/request.types';
import { APP_CONFIG, type AppConfig } from '../config/env.config';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Post('register')
  @RateLimitTier('auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new Atmos account' })
  @ApiResponse({ status: 201, description: 'Account created and refresh cookie set' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  @ApiResponse({ status: 422, description: 'Validation error' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: AtmosRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessResponse<AuthSessionData>> {
    const result = await this.authService.register(dto, {
      userAgent: req.header('user-agent'),
      ip: req.ip,
    });

    if (result.refreshCookieValue) {
      res.cookie(
        this.config.COOKIE_NAME,
        result.refreshCookieValue,
        this.authService.getRefreshCookieOptions(false),
      );
    }

    return { data: result.payload };
  }

  @Post('login')
  @RateLimitTier('auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate with email and password' })
  @ApiResponse({ status: 200, description: 'Authenticated and refresh cookie set' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: AtmosRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessResponse<AuthSessionData>> {
    const result = await this.authService.login(dto, {
      userAgent: req.header('user-agent'),
      ip: req.ip,
    });

    if (result.refreshCookieValue) {
      res.cookie(
        this.config.COOKIE_NAME,
        result.refreshCookieValue,
        this.authService.getRefreshCookieOptions(false),
      );
    }

    return { data: result.payload };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh cookie and issue a new access JWT' })
  @ApiResponse({ status: 200, description: 'Session refreshed' })
  @ApiResponse({ status: 401, description: 'Missing, expired, or revoked refresh session' })
  async refresh(
    @Req() req: AtmosRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessResponse<RefreshTokenData>> {
    this.authService.verifyOriginHeader(req.header('origin'), req.header('referer'));

    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    const rawCookie = cookies?.[this.config.COOKIE_NAME];

    try {
      const result = await this.authService.refresh(rawCookie, {
        userAgent: req.header('user-agent'),
        ip: req.ip,
      });

      if (result.refreshCookieValue) {
        res.cookie(
          this.config.COOKIE_NAME,
          result.refreshCookieValue,
          this.authService.getRefreshCookieOptions(false),
        );
      }

      return { data: result.payload };
    } catch (error) {
      res.clearCookie(this.config.COOKIE_NAME, this.authService.getRefreshCookieOptions(true));
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke refresh session and clear cookie (idempotent)' })
  @ApiResponse({ status: 200, description: 'Logged out' })
  async logout(
    @Req() req: AtmosRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessResponse<LogoutData>> {
    this.authService.verifyOriginHeader(req.header('origin'), req.header('referer'));

    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    const rawCookie = cookies?.[this.config.COOKIE_NAME];
    await this.authService.logout(rawCookie);

    res.clearCookie(this.config.COOKIE_NAME, this.authService.getRefreshCookieOptions(true));
    return { data: { loggedOut: true } };
  }
}
