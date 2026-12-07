import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, type AuthRequest } from '../common/guards/jwt-auth.guard';
import { CreateRentalVehicleDto, UpdateRentalVehicleDto } from './dto/rental-vehicle.dto';
import { RentalFleetService } from './rental-fleet.service';

const providerId = (req: AuthRequest) => {
  if (req.user.role !== 'provider') throw new ForbiddenException('Only service provider accounts can manage a rental fleet');
  return req.user.id;
};

@Controller('rentals/me/vehicles')
@UseGuards(JwtAuthGuard)
export class RentalFleetController {
  constructor(private readonly fleet: RentalFleetService) {}

  @Get()
  list(@Req() req: AuthRequest) {
    return this.fleet.listMine(providerId(req));
  }

  @Post()
  create(@Req() req: AuthRequest, @Body() dto: CreateRentalVehicleDto) {
    return this.fleet.create(providerId(req), dto);
  }

  @Patch(':id')
  update(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRentalVehicleDto) {
    return this.fleet.update(providerId(req), id, dto);
  }

  @Delete(':id')
  remove(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.fleet.remove(providerId(req), id);
  }
}

@Controller('public/rentals/:id/vehicles')
export class PublicRentalFleetController {
  constructor(private readonly fleet: RentalFleetService) {}

  @Get()
  list(@Param('id', ParseIntPipe) id: number) {
    return this.fleet.listPublic(id);
  }
}
