import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { PUBLIC, ROLES } from './auth.metadata';
import type { AuthUser, Role } from './auth.metadata';

export type AuthRequest = Request & { user: AuthUser };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets)) return true;
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const match = /^Bearer ([^\s]+)$/i.exec(
      request.headers.authorization ?? '',
    );
    if (!match) throw new UnauthorizedException('Bearer token required');
    let id: number;
    try {
      const payload = await this.jwt.verifyAsync<{
        sub?: string;
        exp?: number;
      }>(match[1]);
      if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp))
        throw new Error('Expiry required');
      if (typeof payload.sub !== 'string' || !/^[1-9]\d*$/.test(payload.sub))
        throw new Error('Invalid subject');
      id = Number(payload.sub);
      if (!Number.isSafeInteger(id) || id > 2147483647)
        throw new Error('Invalid subject');
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    request.user = await this.auth.findActiveUser(id);
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, targets);
    if (roles && !roles.includes(request.user.role))
      throw new ForbiddenException('Insufficient permissions');
    return true;
  }
}
