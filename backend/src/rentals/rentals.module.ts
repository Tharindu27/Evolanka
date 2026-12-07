import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MediaModule } from '../media/media.module';
import { PublicRentalFleetController, RentalFleetController } from './rental-fleet.controller';
import { RentalFleetService } from './rental-fleet.service';
import {
  PublicRentalReviewsController,
  RentalActivityController,
  TouristRentalBookingsController,
} from './rental-bookings.controller';
import { RentalBookingsService } from './rental-bookings.service';
import { PublicRentalsController, RentalsController } from './rentals.controller';
import { RentalsService } from './rentals.service';

@Module({
  imports: [AuthModule, MediaModule],
  controllers: [
    RentalsController,
    PublicRentalsController,
    RentalFleetController,
    PublicRentalFleetController,
    RentalActivityController,
    TouristRentalBookingsController,
    PublicRentalReviewsController,
  ],
  providers: [RentalsService, RentalFleetService, RentalBookingsService],
})
export class RentalsModule {}
