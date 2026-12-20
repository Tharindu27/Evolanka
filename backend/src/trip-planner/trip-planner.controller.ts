import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  JwtAuthGuard,
  type AuthRequest,
} from '../common/guards/jwt-auth.guard';
import {
  OptimizeTripDto,
  SaveItineraryDto,
  TownRouteDto,
} from './dto/trip-plan.dto';
import { TripPlannerService } from './trip-planner.service';

// Planning is open to everyone; saving needs a traveler account.
@Controller('trip-planner')
export class TripPlannerController {
  constructor(private readonly planner: TripPlannerService) {}

  @Get('towns')
  towns() {
    return this.planner.towns();
  }

  @Post('optimize')
  @HttpCode(200)
  optimize(@Body() dto: OptimizeTripDto) {
    return this.planner.optimize(dto);
  }

  @Post('town-route')
  @HttpCode(200)
  townRoute(@Body() dto: TownRouteDto) {
    return this.planner.townRoute(dto);
  }
}

const touristId = (req: AuthRequest) => {
  if (req.user.role !== 'tourist')
    throw new ForbiddenException(
      'Sign in with a traveler account to save trips',
    );
  return req.user.id;
};

@Controller('itineraries')
@UseGuards(JwtAuthGuard)
export class ItinerariesController {
  constructor(private readonly planner: TripPlannerService) {}

  @Get()
  list(@Req() req: AuthRequest) {
    return this.planner.list(touristId(req));
  }

  @Get(':id')
  get(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.planner.get(touristId(req), id);
  }

  @Post()
  create(@Req() req: AuthRequest, @Body() dto: SaveItineraryDto) {
    return this.planner.create(touristId(req), dto);
  }

  @Put(':id')
  update(
    @Req() req: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveItineraryDto,
  ) {
    return this.planner.update(touristId(req), id, dto);
  }

  @Delete(':id')
  remove(@Req() req: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.planner.remove(touristId(req), id);
  }
}
