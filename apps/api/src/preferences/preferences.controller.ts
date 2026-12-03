import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiSuccessResponse, Preferences } from '@atmos/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../common/types/request.types';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { PreferencesService } from './preferences.service';

@ApiTags('Preferences')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('preferences')
export class PreferencesController {
  constructor(private readonly preferencesService: PreferencesService) {}

  @Get()
  @ApiOperation({ summary: 'Read current user preferences' })
  async get(@CurrentUser() user: AuthenticatedUser): Promise<ApiSuccessResponse<Preferences>> {
    const preferences = await this.preferencesService.get(user.id);
    return { data: preferences };
  }

  @Patch()
  @ApiOperation({ summary: 'Partially update user preferences' })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePreferencesDto,
  ): Promise<ApiSuccessResponse<Preferences>> {
    const preferences = await this.preferencesService.update(user.id, dto);
    return { data: preferences };
  }
}
