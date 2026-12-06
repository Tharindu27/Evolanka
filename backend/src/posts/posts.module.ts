import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { MediaModule } from '../media/media.module';
import { AdminSocialController } from './admin-social.controller';
import { OptionalJwtAuthGuard } from './optional-auth.guard';
import { PostsController, StoriesController } from './posts.controller';
import { PostsService } from './posts.service';
import { SocialAdminService } from './social-admin.service';

@Module({
  imports: [AuthModule, AdminModule, MediaModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
  controllers: [PostsController, StoriesController, AdminSocialController],
  providers: [PostsService, SocialAdminService, OptionalJwtAuthGuard],
})
export class PostsModule {}
