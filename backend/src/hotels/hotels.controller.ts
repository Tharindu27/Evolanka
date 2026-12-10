import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { JwtAuthGuard, type AuthRequest } from '../common/guards/jwt-auth.guard';
import {
  CreateHotelBookingDto,
  CreateHotelFacilityDto,
  CreateHotelPackageDto,
  CreateHotelReviewDto,
  CreateHotelRoomDto,
  ReplyHotelReviewDto,
  SubmitHotelDto,
  UpdateHotelAmenitiesPolicyDto,
  UpdateHotelBookingStatusDto,
  UpdateHotelFacilityDto,
  UpdateHotelPackageDto,
  UpdateHotelRoomDto,
  UpdateHotelRoomStatusDto,
  UpdateHotelSettingsDto,
} from './dto/hotel.dto';
import { hotelPhotos } from './hotel-files';
import { HotelsService } from './hotels.service';

const providerId = (req: AuthRequest) => {
  if (req.user.role !== 'provider') {
    throw new ForbiddenException('Only service provider accounts can register or manage hotels');
  }
  return req.user.id;
};

const touristId = (req: AuthRequest) => {
  if (req.user.role !== 'tourist') {
    throw new ForbiddenException('Sign in with a traveler account to book a hotel');
  }
  return req.user.id;
};

@Controller('hotels')
@UseGuards(JwtAuthGuard)
export class HotelsController {
  constructor(private readonly hotels: HotelsService) {}

  @Post('application')
  @UseInterceptors(hotelPhotos())
  apply(
    @Req() req: AuthRequest,
    @Body() dto: SubmitHotelDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.hotels.submit(providerId(req), dto.data, files ?? []);
  }

  @Get('me')
  mine(@Req() req: AuthRequest) {
    return this.hotels.listMine(providerId(req));
  }

  @Get('me/:hotelId')
  one(@Req() req: AuthRequest, @Param('hotelId', ParseIntPipe) hotelId: number) {
    return this.hotels.getMine(providerId(req), hotelId);
  }

  @Get('me/:hotelId/overview')
  overview(@Req() req: AuthRequest, @Param('hotelId', ParseIntPipe) hotelId: number) {
    return this.hotels.getOverview(providerId(req), hotelId);
  }

  @Get('me/:hotelId/bookings')
  listBookings(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.hotels.listBookings(providerId(req), hotelId, { status, search });
  }

  @Patch('me/:hotelId/bookings/:bookingId/status')
  updateBookingStatus(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @Body() dto: UpdateHotelBookingStatusDto,
  ) {
    return this.hotels.updateBookingStatus(providerId(req), hotelId, bookingId, dto);
  }

  @Get('me/:hotelId/rooms')
  listRooms(@Req() req: AuthRequest, @Param('hotelId', ParseIntPipe) hotelId: number) {
    return this.hotels.listRooms(providerId(req), hotelId);
  }

  @Post('me/:hotelId/rooms')
  createRoom(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Body() dto: CreateHotelRoomDto,
  ) {
    return this.hotels.createRoom(providerId(req), hotelId, dto);
  }

  @Patch('me/:hotelId/rooms/:roomId')
  updateRoom(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Param('roomId', ParseIntPipe) roomId: number,
    @Body() dto: UpdateHotelRoomDto,
  ) {
    return this.hotels.updateRoom(providerId(req), hotelId, roomId, dto);
  }

  @Patch('me/:hotelId/rooms/:roomId/status')
  updateRoomStatus(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Param('roomId', ParseIntPipe) roomId: number,
    @Body() dto: UpdateHotelRoomStatusDto,
  ) {
    return this.hotels.updateRoomStatus(providerId(req), hotelId, roomId, dto.status);
  }

  @Delete('me/:hotelId/rooms/:roomId')
  deleteRoom(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Param('roomId', ParseIntPipe) roomId: number,
  ) {
    return this.hotels.deleteRoom(providerId(req), hotelId, roomId);
  }

  @Get('me/:hotelId/facilities')
  listFacilities(@Req() req: AuthRequest, @Param('hotelId', ParseIntPipe) hotelId: number) {
    return this.hotels.getFacilitiesAndAmenities(providerId(req), hotelId);
  }

  @Post('me/:hotelId/facilities')
  createFacility(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Body() dto: CreateHotelFacilityDto,
  ) {
    return this.hotels.createFacility(providerId(req), hotelId, dto);
  }

  @Patch('me/:hotelId/facilities/:facilityId')
  updateFacility(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Param('facilityId', ParseIntPipe) facilityId: number,
    @Body() dto: UpdateHotelFacilityDto,
  ) {
    return this.hotels.updateFacility(providerId(req), hotelId, facilityId, dto);
  }

  @Delete('me/:hotelId/facilities/:facilityId')
  deleteFacility(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Param('facilityId', ParseIntPipe) facilityId: number,
  ) {
    return this.hotels.deleteFacility(providerId(req), hotelId, facilityId);
  }

  @Patch('me/:hotelId/amenities-policy')
  updateAmenitiesPolicy(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Body() dto: UpdateHotelAmenitiesPolicyDto,
  ) {
    return this.hotels.updateAmenitiesPolicy(providerId(req), hotelId, dto);
  }

  @Get('me/:hotelId/packages')
  listPackages(@Req() req: AuthRequest, @Param('hotelId', ParseIntPipe) hotelId: number) {
    return this.hotels.listPackages(providerId(req), hotelId);
  }

  @Post('me/:hotelId/packages')
  createPackage(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Body() dto: CreateHotelPackageDto,
  ) {
    return this.hotels.createPackage(providerId(req), hotelId, dto);
  }

  @Patch('me/:hotelId/packages/:packageId')
  updatePackage(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Param('packageId', ParseIntPipe) packageId: number,
    @Body() dto: UpdateHotelPackageDto,
  ) {
    return this.hotels.updatePackage(providerId(req), hotelId, packageId, dto);
  }

  @Delete('me/:hotelId/packages/:packageId')
  deletePackage(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Param('packageId', ParseIntPipe) packageId: number,
  ) {
    return this.hotels.deletePackage(providerId(req), hotelId, packageId);
  }

  @Get('me/:hotelId/reviews')
  listReviews(@Req() req: AuthRequest, @Param('hotelId', ParseIntPipe) hotelId: number) {
    return this.hotels.listReviews(providerId(req), hotelId);
  }

  @Patch('me/:hotelId/reviews/:reviewId/reply')
  replyReview(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Param('reviewId', ParseIntPipe) reviewId: number,
    @Body() dto: ReplyHotelReviewDto,
  ) {
    return this.hotels.replyToReview(providerId(req), hotelId, reviewId, dto.reply);
  }

  @Get('me/:hotelId/financials')
  financials(@Req() req: AuthRequest, @Param('hotelId', ParseIntPipe) hotelId: number) {
    return this.hotels.getFinancials(providerId(req), hotelId);
  }

  @Patch('me/:hotelId/settings')
  updateSettings(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Body() dto: UpdateHotelSettingsDto,
  ) {
    return this.hotels.updateSettings(providerId(req), hotelId, dto);
  }
}

@Controller('hotel-bookings')
@UseGuards(JwtAuthGuard)
export class TouristHotelBookingsController {
  constructor(private readonly hotels: HotelsService) {}

  @Post()
  create(@Req() req: AuthRequest, @Body() dto: CreateHotelBookingDto) {
    return this.hotels.createTouristBooking(touristId(req), dto);
  }

  @Get('mine')
  mine(@Req() req: AuthRequest) {
    return this.hotels.listTouristBookings(touristId(req));
  }

  @Patch(':id/cancel')
  cancel(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.hotels.cancelTouristBooking(touristId(req), id);
  }

  @Post(':id/review')
  review(
    @Req() req: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateHotelReviewDto,
  ) {
    return this.hotels.createTouristReview(touristId(req), id, dto);
  }
}

@Controller('public/hotels')
export class PublicHotelsController {
  constructor(private readonly hotels: HotelsService) {}

  @Get()
  list(
    @Query('district') district?: string,
    @Query('category') category?: string,
    @Query('search') search?: string,
  ) {
    return this.hotels.listPublic({ district, category, search });
  }

  @Get(':id')
  one(@Param('id', ParseIntPipe) id: number) {
    return this.hotels.getPublic(id);
  }

  @Get(':id/reviews')
  reviews(@Param('id', ParseIntPipe) id: number) {
    return this.hotels.publicReviews(id);
  }
}

