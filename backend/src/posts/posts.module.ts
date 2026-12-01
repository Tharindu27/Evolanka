import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StorageModule } from '../storage/storage.module';
import { PostsController, PublicPostsController } from './posts.controller';
import { PostsService } from './posts.service';

@Module({
  imports: [AuthModule, StorageModule],
  controllers: [PostsController, PublicPostsController],
  providers: [PostsService],
})
export class PostsModule {}
