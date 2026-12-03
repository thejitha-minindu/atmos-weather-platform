import { HttpException } from '@nestjs/common';
import type { AtmosErrorCode, ProblemDetailFieldError } from '@atmos/shared';

export interface AtmosExceptionOptions {
  status: number;
  code: AtmosErrorCode;
  title: string;
  detail: string;
  errors?: ProblemDetailFieldError[];
  headers?: Record<string, string>;
}

export class AtmosException extends HttpException {
  readonly code: AtmosErrorCode;
  readonly title: string;
  readonly detail: string;
  readonly errors?: ProblemDetailFieldError[];
  readonly headers?: Record<string, string>;

  constructor(options: AtmosExceptionOptions) {
    super({ title: options.title, detail: options.detail, code: options.code }, options.status);
    this.code = options.code;
    this.title = options.title;
    this.detail = options.detail;
    this.errors = options.errors;
    this.headers = options.headers;
  }
}
