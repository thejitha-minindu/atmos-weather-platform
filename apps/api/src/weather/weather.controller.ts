import { Controller, Get, Inject, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { ApiSuccessResponse, WeatherData } from '@atmos/shared';
import type { AtmosRequest } from '../common/types/request.types';
import { APP_CONFIG, type AppConfig } from '../config/env.config';
import { GetWeatherQueryDto } from './dto/get-weather.query.dto';
import { WeatherService } from './weather.service';

@ApiTags('Weather')
@Controller('weather')
export class WeatherController {
  constructor(
    private readonly weatherService: WeatherService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Retrieve normalized current, hourly, and daily weather forecast' })
  @ApiResponse({ status: 200, description: 'Normalized weather aggregate' })
  @ApiResponse({ status: 400, description: 'Unknown query parameters' })
  @ApiResponse({ status: 422, description: 'Invalid coordinates, units, forecastDays, or timezone' })
  @ApiResponse({ status: 502, description: 'Upstream weather provider error' })
  @ApiResponse({ status: 504, description: 'Upstream weather provider timeout' })
  async getWeather(
    @Query() query: GetWeatherQueryDto,
    @Req() req: AtmosRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessResponse<WeatherData>> {
    const result = await this.weatherService.getWeather(query);
    req.atmosCacheStatus = result.cacheStatus;
    req.atmosProviderDurationMs = result.providerDurationMs;

    if (this.config.NODE_ENV !== 'production') {
      res.setHeader('X-Cache', result.cacheStatus);
    }

    return { data: result.weather };
  }
}
