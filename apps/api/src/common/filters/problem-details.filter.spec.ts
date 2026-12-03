import { HttpStatus } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { ATMOS_ERROR_CODES } from '@atmos/shared';
import { AtmosException } from '../errors/atmos.exception';
import { ProblemDetailsExceptionFilter } from './problem-details.filter';

describe('ProblemDetailsExceptionFilter', () => {
  const filter = new ProblemDetailsExceptionFilter();

  function createHost(overrides?: Partial<{ requestId: string; originalUrl: string }>) {
    const json = jest.fn();
    const type = jest.fn().mockReturnValue({ json });
    const status = jest.fn().mockReturnValue({ type });
    const setHeader = jest.fn();

    const host = {
      switchToHttp: () => ({
        getRequest: () => ({
          requestId: overrides?.requestId ?? 'req_test123456',
          originalUrl: overrides?.originalUrl ?? '/api/v1/weather?latitude=999',
          method: 'GET',
        }),
        getResponse: () => ({ status, setHeader }),
      }),
    } as unknown as ArgumentsHost;

    return { host, status, type, json, setHeader };
  }

  it('formats AtmosException as RFC 7807 application/problem+json', () => {
    const { host, status, type, json } = createHost();

    filter.catch(
      new AtmosException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        code: ATMOS_ERROR_CODES.VALIDATION_ERROR,
        title: 'Validation failed',
        detail: 'One or more request values are invalid.',
        errors: [{ field: 'latitude', message: 'latitude out of range', code: 'OUT_OF_RANGE' }],
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(422);
    expect(type).toHaveBeenCalledWith('application/problem+json');
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'https://atmos.example/problems/validation-error',
        title: 'Validation failed',
        status: 422,
        code: 'VALIDATION_ERROR',
        requestId: 'req_test123456',
        errors: [{ field: 'latitude', message: 'latitude out of range', code: 'OUT_OF_RANGE' }],
      }),
    );
  });

  it('never leaks internal exception messages for unhandled errors', () => {
    const { host, status, json } = createHost();

    filter.catch(new Error('SQL syntax error near secret_table'), host);

    expect(status).toHaveBeenCalledWith(500);
    const payload = json.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload.code).toBe('INTERNAL_ERROR');
    expect(String(payload.detail)).not.toContain('secret_table');
  });
});
