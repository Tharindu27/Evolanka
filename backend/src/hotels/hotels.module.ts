import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MediaModule } from '../media/media.module';
import { StorageModule } from '../storage/storage.module';
import { HotelsController, PublicHotelsController, TouristHotelBookingsController } from './hotels.controller';
import { HotelsService } from './hotels.service';

@Module({
  imports: [AuthModule, MediaModule, StorageModule],
  controllers: [HotelsController, PublicHotelsController, TouristHotelBookingsController],
  providers: [HotelsService],
  exports: [HotelsService],
})
export class HotelsModule {}

