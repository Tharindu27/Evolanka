import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module';
import { MailModule } from '../mail/mail.module';
import { MediaModule } from '../media/media.module';
import { AdminAuthController } from './admin-auth.controller';
import { AdminService } from './admin.service';
import { AdminsController } from './admins.controller';
import { AccountManagerGuard, AdminAuthGuard, ContentModeratorGuard, SuperAdminGuard } from './guards/admin-auth.guard';
import { AdminListingsController } from './listings/admin-listings.controller';
import { AdminListingsService } from './listings/admin-listings.service';
import { AdminUsersController } from './users/admin-users.controller';
import { AdminUsersService } from './users/admin-users.service';

@Module({
  imports: [AuthModule, MailModule, MediaModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
  controllers: [AdminAuthController, AdminsController, AdminUsersController, AdminListingsController],
  providers: [
    AdminService,
    AdminUsersService,
    AdminListingsService,
    AdminAuthGuard,
    SuperAdminGuard,
    AccountManagerGuard,
    ContentModeratorGuard,
  ],
  exports: [AdminService, AdminAuthGuard],
})
export class AdminModule {}
