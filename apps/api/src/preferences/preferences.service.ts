import { HttpStatus, Injectable } from '@nestjs/common';
import { ATMOS_ERROR_CODES, type Preferences } from '@atmos/shared';
import { AtmosException } from '../common/errors/atmos.exception';
import { PrismaService } from '../database/prisma.service';
import type { UpdatePreferencesDto } from './dto/update-preferences.dto';

@Injectable()
export class PreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<Preferences> {
    const pref = await this.prisma.userPreference.upsert({
      where: { userId },
      update: {},
      create: { userId, units: 'metric', theme: 'system' },
    });

    return {
      units: pref.units,
      theme: pref.theme,
      updatedAt: pref.updatedAt.toISOString(),
    };
  }

  async update(userId: string, dto: UpdatePreferencesDto): Promise<Preferences> {
    if (dto.units === undefined && dto.theme === undefined) {
      throw new AtmosException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        code: ATMOS_ERROR_CODES.VALIDATION_ERROR,
        title: 'Validation failed',
        detail: 'At least one preference field (units or theme) must be provided.',
      });
    }

    const updated = await this.prisma.userPreference.upsert({
      where: { userId },
      update: {
        ...(dto.units !== undefined ? { units: dto.units } : {}),
        ...(dto.theme !== undefined ? { theme: dto.theme } : {}),
      },
      create: {
        userId,
        units: dto.units ?? 'metric',
        theme: dto.theme ?? 'system',
      },
    });

    return {
      units: updated.units,
      theme: updated.theme,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }
}
