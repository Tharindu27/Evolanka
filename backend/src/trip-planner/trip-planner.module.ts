import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  ItinerariesController,
  TripPlannerController,
} from './trip-planner.controller';
import { OrsClient } from './road/ors.client';
import { RoadService } from './road/road.service';
import { TripPlannerService } from './trip-planner.service';

@Module({
  imports: [AuthModule],
  controllers: [TripPlannerController, ItinerariesController],
  providers: [TripPlannerService, RoadService, OrsClient],
})
export class TripPlannerModule {}
