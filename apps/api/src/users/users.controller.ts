import { Controller, Get, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ATMOS_ERROR_CODES, type ApiSuccessResponse, type UserProfile } from '@atmos/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AtmosException } from '../common/errors/atmos.exception';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../common/types/request.types';
import { PrismaService } from '../database/prisma.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Read current authenticated user profile' })
  @ApiResponse({ status: 200, description: 'Current user profile' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<ApiSuccessResponse<UserProfile>> {
    const record = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, name: true, email: true, createdAt: true },
    });

    if (!record) {
      throw new AtmosException({
        status: HttpStatus.UNAUTHORIZED,
        code: ATMOS_ERROR_CODES.UNAUTHORIZED,
        title: 'User not found',
        detail: 'Authenticated account no longer exists.',
      });
    }

    return {
      data: {
        id: record.id,
        name: record.name,
        email: record.email,
        createdAt: record.createdAt.toISOString(),
      },
    };
  }
}
