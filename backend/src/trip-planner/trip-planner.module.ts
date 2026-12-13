import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  ItinerariesController,
  TripPlannerController,
} from './trip-planner.controller';
import { TripPlannerService } from './trip-planner.service';

@Module({
  imports: [AuthModule],
  controllers: [TripPlannerController, ItinerariesController],
  providers: [TripPlannerService],
})
export class TripPlannerModule {}
