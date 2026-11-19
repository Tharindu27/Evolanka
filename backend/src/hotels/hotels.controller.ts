import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { JwtAuthGuard, type AuthRequest } from '../common/guards/jwt-auth.guard';
import { SubmitHotelDto } from './dto/hotel.dto';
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

