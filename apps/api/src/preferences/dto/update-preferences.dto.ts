import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, ValidateIf } from 'class-validator';
import type { ThemePreference, UnitsSystem } from '@atmos/shared';

export class UpdatePreferencesDto {
  @ApiPropertyOptional({ enum: ['metric', 'imperial'] })
  @ValidateIf((o: UpdatePreferencesDto) => o.units !== undefined)
  @IsIn(['metric', 'imperial'], { message: 'units must be metric or imperial' })
  units?: UnitsSystem;

  @ApiPropertyOptional({ enum: ['light', 'dark', 'system'] })
  @ValidateIf((o: UpdatePreferencesDto) => o.theme !== undefined)
  @IsIn(['light', 'dark', 'system'], { message: 'theme must be light, dark, or system' })
  theme?: ThemePreference;
}
