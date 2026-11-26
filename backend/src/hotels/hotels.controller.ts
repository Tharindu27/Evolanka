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
  CreateHotelRoomDto,
  SubmitHotelDto,
  UpdateHotelBookingStatusDto,
  UpdateHotelRoomDto,
  UpdateHotelRoomStatusDto,
} from './dto/hotel.dto';
import { hotelPhotos } from './hotel-files';
import { HotelsService } from './hotels.service';

const providerId = (req: AuthRequest) => {
  if (req.user.role !== 'provider') {
    throw new ForbiddenException('Only service provider accounts can register or manage hotels');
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

  @Patch('me/:hotelId/bookings/:bookingId/status')
  updateBookingStatus(
    @Req() req: AuthRequest,
    @Param('hotelId', ParseIntPipe) hotelId: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @Body() dto: UpdateHotelBookingStatusDto,
  ) {
    return this.hotels.updateBookingStatus(providerId(req), hotelId, bookingId, dto.status);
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
}

