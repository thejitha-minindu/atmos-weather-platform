import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDefined,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsValidIanaTimezone, MaxDecimalPlaces } from '../validators/query-validators';

export class LocationSnapshotDto {
  @ApiProperty({ example: 'open-meteo:1248991' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 128)
  externalId!: string;

  @ApiProperty({ example: 'Colombo' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiPropertyOptional({ example: 'Western Province', nullable: true })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 120)
  admin1?: string | null;

  @ApiProperty({ example: 'Sri Lanka' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 120)
  country!: string;

  @ApiProperty({ example: 'LK' })
  @IsString()
  @Matches(/^[A-Z]{2}$/, { message: 'countryCode must be a 2-letter uppercase ISO code' })
  countryCode!: string;

  @ApiProperty({ example: 6.9271 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  @MaxDecimalPlaces(6)
  latitude!: number;

  @ApiProperty({ example: 79.8612 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  @MaxDecimalPlaces(6)
  longitude!: number;

  @ApiProperty({ example: 'Asia/Colombo' })
  @IsValidIanaTimezone(false)
  timezone!: string;
}

export class CreateLocationRecordDto {
  @ApiProperty({ type: LocationSnapshotDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => LocationSnapshotDto)
  location!: LocationSnapshotDto;
}
