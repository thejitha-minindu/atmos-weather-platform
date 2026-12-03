import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  ATMOS_ERROR_CODES,
  type ApiPaginatedResponse,
  type ApiSuccessResponse,
  type HistoryEntry,
} from '@atmos/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateLocationRecordDto } from '../common/dto/location-snapshot.dto';
import { AtmosException } from '../common/errors/atmos.exception';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../common/types/request.types';
import { ListHistoryQueryDto } from './dto/list-history.query.dto';
import { HistoryService } from './history.service';

const uuidPipe = new ParseUUIDPipe({
  exceptionFactory: () =>
    new AtmosException({
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      code: ATMOS_ERROR_CODES.VALIDATION_ERROR,
      title: 'Validation failed',
      detail: 'historyId must be a valid UUID.',
      errors: [{ field: 'historyId', message: 'historyId must be a valid UUID', code: 'INVALID_UUID' }],
    }),
});

@ApiTags('Search History')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('history')
export class HistoryController {
  constructor(private readonly historyService: HistoryService) {}

  @Get()
  @ApiOperation({ summary: 'List cursor-paginated search history (newest first)' })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListHistoryQueryDto,
  ): Promise<ApiPaginatedResponse<HistoryEntry>> {
    return this.historyService.list(user.id, query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record a selected location in search history' })
  @ApiResponse({ status: 201, description: 'History entry recorded' })
  async record(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateLocationRecordDto,
  ): Promise<ApiSuccessResponse<HistoryEntry>> {
    const entry = await this.historyService.record(user.id, dto.location);
    return { data: entry };
  }

  @Delete(':historyId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a single search history entry' })
  async removeOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('historyId', uuidPipe) historyId: string,
  ): Promise<void> {
    await this.historyService.removeOne(user.id, historyId);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Clear all search history for the current user' })
  async clearAll(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    await this.historyService.clearAll(user.id);
  }
}
