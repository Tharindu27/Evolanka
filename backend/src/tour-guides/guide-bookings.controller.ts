import { Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Put, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, type AuthRequest } from '../common/guards/jwt-auth.guard';
import {
  BlockedDatesDto,
  CreateGuideBookingDto,
  CreateGuideReviewDto,
  GuideBookingStatusDto,
  ReplyGuideReviewDto,
} from './dto/guide-booking.dto';
import { GuideBookingsService } from './guide-bookings.service';

const roleId = (req: AuthRequest, role: 'tourist' | 'provider') => {
  if (req.user.role !== role) {
    throw new ForbiddenException(role === 'tourist' ? 'Sign in with a traveler account to book a guide' : 'Only tour guide accounts can do this');
  }
  return req.user.id;
};

@Controller('guide-bookings')
@UseGuards(JwtAuthGuard)
export class TouristGuideBookingsController {
  constructor(private readonly bookings: GuideBookingsService) {}

  @Post()
  create(@Req() req: AuthRequest, @Body() dto: CreateGuideBookingDto) {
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
  review(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() dto: CreateGuideReviewDto) {
    return this.bookings.review(roleId(req, 'tourist'), id, dto);
  }
}

@Controller('tour-guides/me')
@UseGuards(JwtAuthGuard)
export class GuideActivityController {
  constructor(private readonly bookings: GuideBookingsService) {}

  @Get('activity')
  activity(@Req() req: AuthRequest) {
    return this.bookings.activity(roleId(req, 'provider'));
  }

  @Patch('bookings/:id/status')
  status(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() dto: GuideBookingStatusDto) {
    return this.bookings.setStatus(roleId(req, 'provider'), id, dto.status);
  }

  @Put('blocked-dates')
  blocked(@Req() req: AuthRequest, @Body() dto: BlockedDatesDto) {
    return this.bookings.updateBlocked(roleId(req, 'provider'), dto);
  }

  @Patch('reviews/:id/reply')
  reply(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() dto: ReplyGuideReviewDto) {
    return this.bookings.reply(roleId(req, 'provider'), id, dto.reply);
  }
}
