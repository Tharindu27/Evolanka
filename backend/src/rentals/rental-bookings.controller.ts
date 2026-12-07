import { Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, type AuthRequest } from '../common/guards/jwt-auth.guard';
import { CreateRentalBookingDto, CreateRentalReviewDto, RentalBookingStatusDto, ReplyRentalReviewDto } from './dto/rental-booking.dto';
import { RentalBookingsService } from './rental-bookings.service';

const roleId = (req: AuthRequest, role: 'tourist' | 'provider') => {
  if (req.user.role !== role) {
    throw new ForbiddenException(role === 'tourist' ? 'Sign in with a traveler account to book a vehicle' : 'Only rental provider accounts can do this');
  }
  return req.user.id;
};

@Controller('rental-bookings')
@UseGuards(JwtAuthGuard)
export class TouristRentalBookingsController {
  constructor(private readonly bookings: RentalBookingsService) {}

  @Post()
  create(@Req() req: AuthRequest, @Body() dto: CreateRentalBookingDto) {
    return this.bookings.create(roleId(req, 'tourist'), dto);
  }

  @Get('mine')
  mine(@Req() req: AuthRequest) {
    return this.bookings.listForTourist(roleId(req, 'tourist'));
  }

  @Patch(':id/cancel')
  cancel(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.bookings.cancelAsTourist(roleId(req, 'tourist'), id);
  }

  @Post(':id/review')
  review(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() dto: CreateRentalReviewDto) {
    return this.bookings.review(roleId(req, 'tourist'), id, dto);
  }
}

@Controller('rentals/me/:rentalId')
@UseGuards(JwtAuthGuard)
export class RentalActivityController {
  constructor(private readonly bookings: RentalBookingsService) {}

  @Get('activity')
  activity(@Req() req: AuthRequest, @Param('rentalId', ParseIntPipe) rentalId: number) {
    return this.bookings.activity(roleId(req, 'provider'), rentalId);
  }

  @Patch('bookings/:id/status')
  status(
    @Req() req: AuthRequest,
    @Param('rentalId', ParseIntPipe) rentalId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RentalBookingStatusDto,
  ) {
    return this.bookings.setStatus(roleId(req, 'provider'), rentalId, id, dto.status);
  }

  @Patch('reviews/:id/reply')
  reply(
    @Req() req: AuthRequest,
    @Param('rentalId', ParseIntPipe) rentalId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplyRentalReviewDto,
  ) {
    return this.bookings.reply(roleId(req, 'provider'), rentalId, id, dto.reply);
  }
}

@Controller('public/rentals/:id/reviews')
export class PublicRentalReviewsController {
  constructor(private readonly bookings: RentalBookingsService) {}

  @Get()
  list(@Param('id', ParseIntPipe) id: number) {
    return this.bookings.publicReviews(id);
  }
}
