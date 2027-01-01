import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { MediaModule } from '../media/media.module';
import { AgencyTeamController } from './agency-team.controller';
import { AgencyTeamService } from './agency-team.service';
import { GuideActivityController, TouristGuideBookingsController } from './guide-bookings.controller';
import { GuideBookingsService } from './guide-bookings.service';
import { AdminTourGuidesController, PublicTourGuidesController, TourGuidesController } from './tour-guides.controller';
import { TourGuidesService } from './tour-guides.service';

@Module({
  imports: [AuthModule, AdminModule, MediaModule],
  controllers: [
    TourGuidesController,
    GuideActivityController,
    AgencyTeamController,
    TouristGuideBookingsController,
    PublicTourGuidesController,
    AdminTourGuidesController,
  ],
  providers: [TourGuidesService, GuideBookingsService, AgencyTeamService],
})
export class TourGuidesModule {}
