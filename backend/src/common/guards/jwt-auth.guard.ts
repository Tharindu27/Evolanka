import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { AuthRole } from '../../auth/auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { assertNotBanned, loadAccountState } from '../account-status';

export type AuthRequest = Request & { user: { id: number; role: AuthRole } };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();

    let user: AuthRequest['user'];
    try {
      const payload = await this.jwt.verifyAsync<{ sub: number; role: string }>(token);
      // Admin tokens share the signing secret but must never act as a tourist or provider.
      if (payload.role !== 'tourist' && payload.role !== 'provider') throw new Error('Unsupported role');
      user = { id: payload.sub, role: payload.role };
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Checked on every request so a ban takes effect immediately, not when the token expires.
    assertNotBanned(await loadAccountState(this.prisma, user.role, user.id), true);
    request.user = user;
    return true;
  }
}
