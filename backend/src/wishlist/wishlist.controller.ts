import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  JwtAuthGuard,
  type AuthRequest,
} from '../common/guards/jwt-auth.guard';
import { AddWishlistItemDto } from './dto/wishlist.dto';
import { WishlistService } from './wishlist.service';

const touristId = (req: AuthRequest) => {
  if (req.user.role !== 'tourist')
    throw new ForbiddenException(
      'Sign in with a traveler account to use the wishlist',
    );
  return req.user.id;
};

// A traveler's saved locations, tour guides and rental services.
@Controller('wishlist')
@UseGuards(JwtAuthGuard)
export class WishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  @Get()
  list(@Req() req: AuthRequest) {
    return this.wishlist.list(touristId(req));
  }

  @Get('ids')
  ids(@Req() req: AuthRequest) {
    return this.wishlist.ids(touristId(req));
  }

  @Post()
  add(@Req() req: AuthRequest, @Body() dto: AddWishlistItemDto) {
    return this.wishlist.add(touristId(req), dto.kind, dto.id);
  }

  @Delete(':kind/:id')
  remove(
    @Req() req: AuthRequest,
    @Param('kind') kind: string,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.wishlist.remove(touristId(req), kind, id);
  }
}
