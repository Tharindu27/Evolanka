import { Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Post, Req, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { JwtAuthGuard, type AuthRequest } from '../common/guards/jwt-auth.guard';
import { SubmitRentalDto } from './dto/rental.dto';
import { rentalFiles } from './rental-files';
import { RentalsService, type RentalFiles } from './rentals.service';

const providerId = (req: AuthRequest) => {
  if (req.user.role !== 'provider') throw new ForbiddenException('Only service provider accounts can register a rental service');
  return req.user.id;
};

@Controller('rentals')
@UseGuards(JwtAuthGuard)
export class RentalsController {
  constructor(private readonly rentals: RentalsService) {}

  @Post('application')
  @UseInterceptors(rentalFiles())
  apply(@Req() req: AuthRequest, @Body() dto: SubmitRentalDto, @UploadedFiles() files: RentalFiles) {
    return this.rentals.submit(providerId(req), dto.data, files ?? {});
  }

  @Get('me')
  mine(@Req() req: AuthRequest) {
    return this.rentals.getMine(providerId(req));
  }
}

@Controller('public/rentals')
export class PublicRentalsController {
  constructor(private readonly rentals: RentalsService) {}

  @Get()
  list() {
    return this.rentals.listPublic();
  }

  @Get(':id')
  one(@Param('id', ParseIntPipe) id: number) {
    return this.rentals.getPublic(id);
  }
}
