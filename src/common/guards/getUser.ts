import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { type AuthUser } from '@/types';
import { Request } from 'express';

export interface RequestWithUser extends Request {
  user: AuthUser;
}

export const GetUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request: RequestWithUser = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
