import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ATMOS_ERROR_CODES,
  normalizeCoordinate,
  type ApiPaginatedResponse,
  type HistoryEntry,
} from '@atmos/shared';
import type { LocationSnapshotDto } from '../common/dto/location-snapshot.dto';
import { AtmosException } from '../common/errors/atmos.exception';
import { PrismaService } from '../database/prisma.service';
import type { ListHistoryQueryDto } from './dto/list-history.query.dto';

const COALESCE_WINDOW_MS = 5 * 60 * 1000;
const MAX_HISTORY_ENTRIES = 100;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface DecodedHistoryCursor {
  searchedAt: Date;
  id: string;
}

@Injectable()
export class HistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    userId: string,
    query: ListHistoryQueryDto,
  ): Promise<ApiPaginatedResponse<HistoryEntry>> {
    const limit = query.limit ?? 20;
    const decoded = query.cursor ? this.decodeCursor(query.cursor) : null;

    const where: Prisma.SearchHistoryWhereInput = {
      userId,
      ...(decoded
        ? {
            OR: [
              { searchedAt: { lt: decoded.searchedAt } },
              {
                AND: [{ searchedAt: decoded.searchedAt }, { id: { lt: decoded.id } }],
              },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.searchHistory.findMany({
      where,
      orderBy: [{ searchedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow
        ? this.encodeCursor(lastRow.searchedAt, lastRow.id)
        : null;

    return {
      data: pageRows.map((row) => this.toDto(row)),
      pagination: {
        nextCursor,
        hasMore,
      },
    };
  }

  async record(userId: string, location: LocationSnapshotDto): Promise<HistoryEntry> {
    const normalizedLat = new Prisma.Decimal(normalizeCoordinate(location.latitude, 4).toFixed(4));
    const normalizedLon = new Prisma.Decimal(normalizeCoordinate(location.longitude, 4).toFixed(4));
    const displayLat = new Prisma.Decimal(location.latitude.toFixed(6));
    const displayLon = new Prisma.Decimal(location.longitude.toFixed(6));
    const now = new Date();
    const coalesceSince = new Date(now.getTime() - COALESCE_WINDOW_MS);

    const entry = await this.prisma.$transaction(async (tx) => {
      const recentDuplicate = await tx.searchHistory.findFirst({
        where: {
          userId,
          normalizedLat,
          normalizedLon,
          searchedAt: { gte: coalesceSince },
        },
        orderBy: { searchedAt: 'desc' },
      });

      if (recentDuplicate) {
        return tx.searchHistory.update({
          where: { id: recentDuplicate.id },
          data: {
            searchedAt: now,
            externalId: location.externalId,
            name: location.name,
            admin1: location.admin1 ?? null,
            country: location.country,
            countryCode: location.countryCode,
            displayLat,
            displayLon,
            timezone: location.timezone,
          },
        });
      }

      const created = await tx.searchHistory.create({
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
          searchedAt: now,
        },
      });

      // Prune entries older than the newest MAX_HISTORY_ENTRIES
      const overflow = await tx.searchHistory.findMany({
        where: { userId },
        orderBy: [{ searchedAt: 'desc' }, { id: 'desc' }],
        skip: MAX_HISTORY_ENTRIES,
        select: { id: true },
      });

      if (overflow.length > 0) {
        await tx.searchHistory.deleteMany({
          where: { id: { in: overflow.map((o) => o.id) } },
        });
      }

      return created;
    });

    return this.toDto(entry);
  }

  async removeOne(userId: string, historyId: string): Promise<void> {
    const deleted = await this.prisma.searchHistory.deleteMany({
      where: { id: historyId, userId },
    });

    if (deleted.count === 0) {
      throw new AtmosException({
        status: HttpStatus.NOT_FOUND,
        code: ATMOS_ERROR_CODES.RESOURCE_NOT_FOUND,
        title: 'History entry not found',
        detail: 'The requested search history entry was not found.',
      });
    }
  }

  async clearAll(userId: string): Promise<void> {
    await this.prisma.searchHistory.deleteMany({ where: { userId } });
  }

  private encodeCursor(searchedAt: Date, id: string): string {
    return Buffer.from(JSON.stringify({ s: searchedAt.toISOString(), id }), 'utf8').toString(
      'base64url',
    );
  }

  private decodeCursor(raw: string): DecodedHistoryCursor {
    try {
      const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as {
        s?: unknown;
        id?: unknown;
      };
      if (typeof parsed.s !== 'string' || typeof parsed.id !== 'string') {
        throw new Error('Invalid cursor shape');
      }
      const date = new Date(parsed.s);
      if (Number.isNaN(date.getTime()) || !UUID_REGEX.test(parsed.id)) {
        throw new Error('Invalid cursor values');
      }
      return { searchedAt: date, id: parsed.id };
    } catch {
      throw new AtmosException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        code: ATMOS_ERROR_CODES.VALIDATION_ERROR,
        title: 'Validation failed',
        detail: 'Invalid pagination cursor.',
        errors: [{ field: 'cursor', message: 'cursor is malformed', code: 'INVALID_FORMAT' }],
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
    searchedAt: Date;
  }): HistoryEntry {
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
      searchedAt: row.searchedAt.toISOString(),
    };
  }
}
