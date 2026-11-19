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
import { HotelsModule } from './hotels/hotels.module';

@Module({
  imports: [PrismaModule, TouristModule, AuthModule, AdminModule, LocationsModule, TourGuidesModule, PostsModule, RentalsModule, HotelsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
