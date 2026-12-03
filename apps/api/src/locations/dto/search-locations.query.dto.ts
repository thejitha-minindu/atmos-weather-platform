import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';
import { parseStrictInt } from '../../common/validators/query-validators';

export class SearchLocationsQueryDto {
  @ApiProperty({ description: 'Location search query', minLength: 2, maxLength: 100, example: 'Colombo' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 100)
  q!: string;

  @ApiPropertyOptional({ description: 'Max number of locations to return (1-10)', default: 5 })
  @IsOptional()
  @Transform(({ value }) => parseStrictInt(value))
  @IsInt()
  @Min(1)
  @Max(10)
  limit?: number = 5;

  @ApiPropertyOptional({ description: 'ISO 639-1 lowercase language code', default: 'en', example: 'en' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z]{2}$/, { message: 'language must be a two-letter lowercase ISO 639-1 code' })
  language?: string = 'en';

  @ApiPropertyOptional({ description: 'ISO 3166-1 alpha-2 uppercase country code', example: 'LK' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{2}$/, {
    message: 'countryCode must be a two-letter uppercase ISO 3166-1 alpha-2 code',
  })
  countryCode?: string;
}
