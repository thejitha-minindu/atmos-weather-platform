import { Module } from '@nestjs/common';
import { OpenMeteoModule } from '../providers/open-meteo/open-meteo.module';
import { LocationsController } from './locations.controller';
import { LocationsService } from './locations.service';

@Module({
  imports: [OpenMeteoModule],
  controllers: [LocationsController],
  providers: [LocationsService],
  exports: [LocationsService],
})
export class LocationsModule {}
