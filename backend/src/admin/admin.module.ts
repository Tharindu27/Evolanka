import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module';
import { MailModule } from '../mail/mail.module';
import { AdminAuthController } from './admin-auth.controller';
import { AdminService } from './admin.service';
import { AdminsController } from './admins.controller';
import { AccountManagerGuard, AdminAuthGuard, SuperAdminGuard } from './guards/admin-auth.guard';
import { AdminUsersController } from './users/admin-users.controller';
import { AdminUsersService } from './users/admin-users.service';

@Module({
  imports: [AuthModule, MailModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
  controllers: [AdminAuthController, AdminsController, AdminUsersController],
  providers: [AdminService, AdminUsersService, AdminAuthGuard, SuperAdminGuard, AccountManagerGuard],
  exports: [AdminService, AdminAuthGuard],
})
export class AdminModule {}
