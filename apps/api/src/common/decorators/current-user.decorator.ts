import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AtmosRequest, AuthenticatedUser } from '../types/request.types';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const req = ctx.switchToHttp().getRequest<AtmosRequest>();
    if (!req.user) {
      throw new Error('CurrentUser decorator used on unauthenticated route');
    }
    return req.user;
  },
);
