import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MediaModule } from '../media/media.module';
import { StorageModule } from '../storage/storage.module';
import { HotelsController, PublicHotelsController } from './hotels.controller';
import { HotelsService } from './hotels.service';

@Module({
  imports: [AuthModule, MediaModule, StorageModule],
  controllers: [HotelsController, PublicHotelsController],
  providers: [HotelsService],
  exports: [HotelsService],
})
export class HotelsModule {}

