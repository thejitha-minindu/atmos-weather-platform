import { Module } from '@nestjs/common';
import { OpenMeteoModule } from '../providers/open-meteo/open-meteo.module';
import { WeatherController } from './weather.controller';
import { WeatherService } from './weather.service';

@Module({
  imports: [OpenMeteoModule],
  controllers: [WeatherController],
  providers: [WeatherService],
  exports: [WeatherService],
})
export class WeatherModule {}
