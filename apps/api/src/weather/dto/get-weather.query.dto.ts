import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';
import type { UnitsSystem } from '@atmos/shared';
import {
  IsValidIanaTimezone,
  MaxDecimalPlaces,
  parseStrictInt,
  parseStrictNumber,
} from '../../common/validators/query-validators';

export class GetWeatherQueryDto {
  @ApiProperty({ description: 'Latitude (-90 to 90, max 6 decimal places)', example: 6.9271 })
  @Transform(({ value }) => parseStrictNumber(value))
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  @MaxDecimalPlaces(6)
  latitude!: number;

  @ApiProperty({ description: 'Longitude (-180 to 180, max 6 decimal places)', example: 79.8612 })
  @Transform(({ value }) => parseStrictNumber(value))
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  @MaxDecimalPlaces(6)
  longitude!: number;

  @ApiPropertyOptional({ enum: ['metric', 'imperial'], default: 'metric' })
  @IsOptional()
  @IsIn(['metric', 'imperial'])
  units?: UnitsSystem = 'metric';

  @ApiPropertyOptional({ description: 'Number of daily forecast items (1-16)', default: 7 })
  @IsOptional()
  @Transform(({ value }) => parseStrictInt(value))
  @IsInt()
  @Min(1)
  @Max(16)
  forecastDays?: number = 7;

  @ApiPropertyOptional({
    description: '"auto" or valid IANA timezone',
    default: 'auto',
    example: 'Asia/Colombo',
  })
  @IsOptional()
  @IsValidIanaTimezone(true)
  timezone?: string = 'auto';
}
