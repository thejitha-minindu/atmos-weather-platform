import { randomBytes } from 'node:crypto';
import type { NextFunction, Response } from 'express';
import type { AtmosRequest } from '../types/request.types';

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

export function requestIdMiddleware(req: AtmosRequest, res: Response, next: NextFunction): void {
  const incoming = req.header('x-request-id');
  const requestId =
    incoming && SAFE_REQUEST_ID.test(incoming)
      ? incoming
      : `req_${randomBytes(10).toString('hex')}`;

  req.requestId = requestId;
  res.setHeader('x-request-id', requestId);
  next();
}
