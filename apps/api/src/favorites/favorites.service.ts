import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ATMOS_ERROR_CODES, normalizeCoordinate, type Favorite } from '@atmos/shared';
import type { LocationSnapshotDto } from '../common/dto/location-snapshot.dto';
import { AtmosException } from '../common/errors/atmos.exception';
import { PrismaService } from '../database/prisma.service';

const MAX_FAVORITES_PER_USER = 20;

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<Favorite[]> {
    const records = await this.prisma.favoriteLocation.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return records.map((row) => this.toDto(row));
  }

  async create(userId: string, location: LocationSnapshotDto): Promise<Favorite> {
    const normalizedLat = new Prisma.Decimal(normalizeCoordinate(location.latitude, 4).toFixed(4));
    const normalizedLon = new Prisma.Decimal(normalizeCoordinate(location.longitude, 4).toFixed(4));
    const displayLat = new Prisma.Decimal(location.latitude.toFixed(6));
    const displayLon = new Prisma.Decimal(location.longitude.toFixed(6));

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        // Lock user row to prevent concurrent POST /favorites bypassing the 20-favorite cap
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;

        const count = await tx.favoriteLocation.count({ where: { userId } });
        if (count >= MAX_FAVORITES_PER_USER) {
          throw new AtmosException({
            status: HttpStatus.UNPROCESSABLE_ENTITY,
            code: ATMOS_ERROR_CODES.FAVORITE_LIMIT_REACHED,
            title: 'Favorite limit reached',
            detail: `You can save at most ${MAX_FAVORITES_PER_USER} favorite locations.`,
          });
        }

        return tx.favoriteLocation.create({
          data: {
            userId,
            externalId: location.externalId,
            name: location.name,
            admin1: location.admin1 ?? null,
            country: location.country,
            countryCode: location.countryCode,
            normalizedLat,
            normalizedLon,
            displayLat,
            displayLon,
            timezone: location.timezone,
          },
        });
      });

      return this.toDto(created);
    } catch (error) {
      if (error instanceof AtmosException) {
        throw error;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AtmosException({
          status: HttpStatus.CONFLICT,
          code: ATMOS_ERROR_CODES.FAVORITE_ALREADY_EXISTS,
          title: 'Favorite already exists',
          detail: 'This location is already saved in your favorites.',
        });
      }
      throw error;
    }
  }

  async remove(userId: string, favoriteId: string): Promise<void> {
    const deleted = await this.prisma.favoriteLocation.deleteMany({
      where: { id: favoriteId, userId },
    });

    if (deleted.count === 0) {
      throw new AtmosException({
        status: HttpStatus.NOT_FOUND,
        code: ATMOS_ERROR_CODES.RESOURCE_NOT_FOUND,
        title: 'Favorite not found',
        detail: 'The requested favorite location was not found.',
      });
    }
  }

  private toDto(row: {
    id: string;
    externalId: string;
    name: string;
    admin1: string | null;
    country: string;
    countryCode: string;
    displayLat: Prisma.Decimal;
    displayLon: Prisma.Decimal;
    timezone: string;
    createdAt: Date;
  }): Favorite {
    return {
      id: row.id,
      location: {
        externalId: row.externalId,
        name: row.name,
        admin1: row.admin1,
        country: row.country,
        countryCode: row.countryCode,
        latitude: Number(row.displayLat),
        longitude: Number(row.displayLon),
        timezone: row.timezone,
      },
      createdAt: row.createdAt.toISOString(),
    };
  }
}
