import { Controller, Get, Inject, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { ApiSuccessResponse, Location } from '@atmos/shared';
import type { AtmosRequest } from '../common/types/request.types';
import { APP_CONFIG, type AppConfig } from '../config/env.config';
import { SearchLocationsQueryDto } from './dto/search-locations.query.dto';
import { LocationsService } from './locations.service';

@ApiTags('Locations')
@Controller('locations')
export class LocationsController {
  constructor(
    private readonly locationsService: LocationsService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('search')
  @ApiOperation({ summary: 'Search geocoding locations by text query' })
  @ApiResponse({ status: 200, description: 'Matching normalized locations' })
  @ApiResponse({ status: 400, description: 'Unknown query parameters' })
  @ApiResponse({ status: 422, description: 'Invalid query parameter values' })
  async search(
    @Query() query: SearchLocationsQueryDto,
    @Req() req: AtmosRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessResponse<Location[]>> {
    const result = await this.locationsService.search(query);
    req.atmosCacheStatus = result.cacheStatus;
    req.atmosProviderDurationMs = result.providerDurationMs;

    if (this.config.NODE_ENV !== 'production') {
      res.setHeader('X-Cache', result.cacheStatus);
    }

    return { data: result.locations };
  }
}
