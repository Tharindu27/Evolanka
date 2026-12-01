import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { StorageModule } from '../storage/storage.module';
import { GuideActivityController, TouristGuideBookingsController } from './guide-bookings.controller';
import { GuideBookingsService } from './guide-bookings.service';
import { AdminTourGuidesController, PublicTourGuidesController, TourGuidesController } from './tour-guides.controller';
import { TourGuidesService } from './tour-guides.service';

@Module({
  imports: [AuthModule, AdminModule, StorageModule],
  controllers: [
    TourGuidesController,
    GuideActivityController,
    TouristGuideBookingsController,
    PublicTourGuidesController,
    AdminTourGuidesController,
  ],
  providers: [TourGuidesService, GuideBookingsService],
})
export class TourGuidesModule {}
