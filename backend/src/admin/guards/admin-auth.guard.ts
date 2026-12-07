import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AdminRole } from '@prisma/client';
import type { Request } from 'express';
import { AdminService, type AdminView } from '../admin.service';

export type AdminRequest = Request & { admin: AdminView };

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(private readonly admins: AdminService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();

    request.admin = await this.admins.authenticate(token);
    return true;
  }
}

// Locations and tour guide applications are moderated by Super Admins and Content Moderators only.
@Injectable()
export class ContentModeratorGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { admin } = context.switchToHttp().getRequest<AdminRequest>();
    if (admin?.role !== AdminRole.SUPER_ADMIN && admin?.role !== AdminRole.CONTENT_MODERATOR) {
      throw new ForbiddenException('Only Super Admins and Content Moderators can manage locations and tour guides');
    }
    return true;
  }
}

// Tourist and provider accounts are managed by Super Admins, Content Moderators and Support Agents.
@Injectable()
export class AccountManagerGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { admin } = context.switchToHttp().getRequest<AdminRequest>();
    const allowed: AdminRole[] = [AdminRole.SUPER_ADMIN, AdminRole.CONTENT_MODERATOR, AdminRole.SUPPORT_AGENT];
    if (!admin || !allowed.includes(admin.role)) {
      throw new ForbiddenException('Only Super Admins, Content Moderators and Support Agents can manage user accounts');
    }
    return true;
  }
}

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { admin } = context.switchToHttp().getRequest<AdminRequest>();
    if (admin?.role !== AdminRole.SUPER_ADMIN) throw new ForbiddenException('Only a Super Admin can manage admins');
    return true;
  }
}
