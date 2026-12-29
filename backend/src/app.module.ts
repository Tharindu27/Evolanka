import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TouristModule } from './tourist/tourist.module';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { AdminModule } from './admin/admin.module';
import { LocationsModule } from './locations/locations.module';
import { TourGuidesModule } from './tour-guides/tour-guides.module';
import { PostsModule } from './posts/posts.module';
import { RentalsModule } from './rentals/rentals.module';
import { TripPlannerModule } from './trip-planner/trip-planner.module';
import { WishlistModule } from './wishlist/wishlist.module';
import { FeedbackModule } from './feedback/feedback.module';

@Module({
  imports: [
    PrismaModule,
    TouristModule,
    AuthModule,
    AdminModule,
    LocationsModule,
    TourGuidesModule,
    PostsModule,
    RentalsModule,
    TripPlannerModule,
    WishlistModule,
    FeedbackModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
