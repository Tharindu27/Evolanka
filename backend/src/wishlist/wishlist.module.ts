import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MediaModule } from '../media/media.module';
import { WishlistController } from './wishlist.controller';
import { WishlistService } from './wishlist.service';

@Module({
  imports: [AuthModule, MediaModule],
  controllers: [WishlistController],
  providers: [WishlistService],
})
export class WishlistModule {}
