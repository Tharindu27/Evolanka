import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthRequest } from '../common/guards/jwt-auth.guard';

// The feed is public; a valid tourist or provider token only adds likes, bookmarks and members-only posts.
@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Partial<AuthRequest>>();
    const [scheme, token] = request.headers?.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) return true;

    try {
      const payload = await this.jwt.verifyAsync<{ sub: number; role: string }>(token);
      if (payload.role === 'tourist' || payload.role === 'provider') {
        request.user = { id: payload.sub, role: payload.role };
      }
    } catch {
      // An expired token is treated like a visitor.
    }
    return true;
  }
}
