import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ATMOS_ERROR_CODES,
  type AtmosErrorCode,
  buildProblemType,
  type ProblemDetails,
} from '@atmos/shared';
import { AtmosException } from '../errors/atmos.exception';
import type { AtmosRequest } from '../types/request.types';

const STATUS_FALLBACK: Readonly<Record<number, { code: AtmosErrorCode; title: string }>> = {
  [HttpStatus.BAD_REQUEST]: {
    code: ATMOS_ERROR_CODES.MALFORMED_REQUEST,
    title: 'Bad request',
  },
  [HttpStatus.UNAUTHORIZED]: {
    code: ATMOS_ERROR_CODES.UNAUTHORIZED,
    title: 'Unauthorized',
  },
  [HttpStatus.FORBIDDEN]: {
    code: ATMOS_ERROR_CODES.FORBIDDEN,
    title: 'Forbidden',
  },
  [HttpStatus.NOT_FOUND]: {
    code: ATMOS_ERROR_CODES.RESOURCE_NOT_FOUND,
    title: 'Resource not found',
  },
  [HttpStatus.CONFLICT]: {
    code: ATMOS_ERROR_CODES.MALFORMED_REQUEST,
    title: 'Conflict',
  },
  [HttpStatus.UNPROCESSABLE_ENTITY]: {
    code: ATMOS_ERROR_CODES.VALIDATION_ERROR,
    title: 'Validation failed',
  },
  [HttpStatus.TOO_MANY_REQUESTS]: {
    code: ATMOS_ERROR_CODES.RATE_LIMIT_EXCEEDED,
    title: 'Too many requests',
  },
  [HttpStatus.BAD_GATEWAY]: {
    code: ATMOS_ERROR_CODES.WEATHER_PROVIDER_ERROR,
    title: 'Bad gateway',
  },
  [HttpStatus.SERVICE_UNAVAILABLE]: {
    code: ATMOS_ERROR_CODES.SERVICE_UNAVAILABLE,
    title: 'Service unavailable',
  },
  [HttpStatus.GATEWAY_TIMEOUT]: {
    code: ATMOS_ERROR_CODES.PROVIDER_TIMEOUT,
    title: 'Gateway timeout',
  },
};

@Catch()
export class ProblemDetailsExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<AtmosRequest>();
    const response = ctx.getResponse<Response>();

    const requestId = request.requestId ?? 'req_unknown';
    const instance = request.originalUrl || request.url || '/';
    const timestamp = new Date().toISOString();

    if (exception instanceof AtmosException) {
      if (exception.headers) {
        for (const [key, value] of Object.entries(exception.headers)) {
          response.setHeader(key, value);
        }
      }

      const body: ProblemDetails = {
        type: buildProblemType(exception.code),
        title: exception.title,
        status: exception.getStatus(),
        detail: exception.detail,
        instance,
        code: exception.code,
        ...(exception.errors && exception.errors.length > 0 ? { errors: exception.errors } : {}),
        requestId,
        timestamp,
      };

      response.status(body.status).type('application/problem+json').json(body);
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const fallback = STATUS_FALLBACK[status] ?? {
        code: ATMOS_ERROR_CODES.INTERNAL_ERROR,
        title: 'Internal server error',
      };
      const rawResponse = exception.getResponse();
      const detail =
        status >= 500
          ? 'An unexpected internal error occurred.'
          : typeof rawResponse === 'string'
            ? rawResponse
            : typeof rawResponse === 'object' &&
                rawResponse !== null &&
                'message' in rawResponse &&
                typeof (rawResponse as { message: unknown }).message === 'string'
              ? (rawResponse as { message: string }).message
              : fallback.title;

      const body: ProblemDetails = {
        type: buildProblemType(fallback.code),
        title: fallback.title,
        status,
        detail,
        instance,
        code: fallback.code,
        requestId,
        timestamp,
      };

      response.status(status).type('application/problem+json').json(body);
      return;
    }

    // Body-parser malformed JSON errors
    if (
      exception instanceof SyntaxError &&
      'status' in exception &&
      (exception as { status?: number }).status === 400
    ) {
      const body: ProblemDetails = {
        type: buildProblemType(ATMOS_ERROR_CODES.MALFORMED_REQUEST),
        title: 'Malformed request',
        status: HttpStatus.BAD_REQUEST,
        detail: 'Request body contains malformed JSON.',
        instance,
        code: ATMOS_ERROR_CODES.MALFORMED_REQUEST,
        requestId,
        timestamp,
      };
      response.status(HttpStatus.BAD_REQUEST).type('application/problem+json').json(body);
      return;
    }

    this.logger.error(
      {
        requestId,
        method: request.method,
        url: instance,
        err: exception instanceof Error ? exception.message : String(exception),
      },
      'Unhandled exception',
    );

    const body: ProblemDetails = {
      type: buildProblemType(ATMOS_ERROR_CODES.INTERNAL_ERROR),
      title: 'Internal server error',
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      detail: 'An unexpected error occurred.',
      instance,
      code: ATMOS_ERROR_CODES.INTERNAL_ERROR,
      requestId,
      timestamp,
    };

    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .type('application/problem+json')
      .json(body);
  }
}
