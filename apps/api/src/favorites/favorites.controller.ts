import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ATMOS_ERROR_CODES, type ApiSuccessResponse, type Favorite } from '@atmos/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateLocationRecordDto } from '../common/dto/location-snapshot.dto';
import { AtmosException } from '../common/errors/atmos.exception';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../common/types/request.types';
import { FavoritesService } from './favorites.service';

const uuidPipe = new ParseUUIDPipe({
  exceptionFactory: () =>
    new AtmosException({
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      code: ATMOS_ERROR_CODES.VALIDATION_ERROR,
      title: 'Validation failed',
      detail: 'favoriteId must be a valid UUID.',
      errors: [{ field: 'favoriteId', message: 'favoriteId must be a valid UUID', code: 'INVALID_UUID' }],
    }),
});

@ApiTags('Favorites')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  @ApiOperation({ summary: 'List authenticated user favorites (newest first)' })
  async list(@CurrentUser() user: AuthenticatedUser): Promise<ApiSuccessResponse<Favorite[]>> {
    const favorites = await this.favoritesService.list(user.id);
    return { data: favorites };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Save a favorite location (max 20 per user)' })
  @ApiResponse({ status: 201, description: 'Favorite saved' })
  @ApiResponse({ status: 409, description: 'Duplicate location' })
  @ApiResponse({ status: 422, description: 'Validation error or favorite limit reached' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateLocationRecordDto,
  ): Promise<ApiSuccessResponse<Favorite>> {
    const favorite = await this.favoritesService.create(user.id, dto.location);
    return { data: favorite };
  }

  @Delete(':favoriteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a saved favorite location' })
  @ApiResponse({ status: 204, description: 'Favorite deleted' })
  @ApiResponse({ status: 404, description: 'Favorite not found' })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('favoriteId', uuidPipe) favoriteId: string,
  ): Promise<void> {
    await this.favoritesService.remove(user.id, favoriteId);
  }
}
