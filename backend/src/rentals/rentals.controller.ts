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
  apply(
    @Req() req: AuthRequest,
    @Body() dto: SubmitRentalDto,
    @UploadedFiles() files: RentalFiles,
    @Query('rentalId', new ParseIntPipe({ optional: true })) rentalId?: number,
  ) {
    return this.rentals.submit(providerId(req), dto.data, files ?? {}, rentalId);
  }

  // Every rental service the provider has registered, oldest first.
  @Get('me')
  mine(@Req() req: AuthRequest) {
    return this.rentals.listMine(providerId(req));
  }

  @Get('me/:rentalId')
  one(@Req() req: AuthRequest, @Param('rentalId', ParseIntPipe) rentalId: number) {
    return this.rentals.getMine(providerId(req), rentalId);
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
