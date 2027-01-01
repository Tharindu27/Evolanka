import { Body, Controller, Delete, ForbiddenException, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, type AuthRequest } from '../common/guards/jwt-auth.guard';
import { AgencyTeamService } from './agency-team.service';
import { AssignGuideDto, CreateAgencyGuideDto, UpdateAgencyGuideDto } from './dto/agency.dto';
import { GuideBookingsService } from './guide-bookings.service';

const providerId = (req: AuthRequest) => {
  if (req.user.role !== 'provider') throw new ForbiddenException('Only tour guide accounts can do this');
  return req.user.id;
};

// A tour guide agency's team of guides, and which of them leads each booking.
@Controller('tour-guides/me/:tourGuideId')
@UseGuards(JwtAuthGuard)
export class AgencyTeamController {
  constructor(
    private readonly team: AgencyTeamService,
    private readonly bookings: GuideBookingsService,
  ) {}

  @Post('team')
  add(@Req() req: AuthRequest, @Param('tourGuideId', ParseIntPipe) tourGuideId: number, @Body() dto: CreateAgencyGuideDto) {
    return this.team.add(providerId(req), tourGuideId, dto);
  }

  @Patch('team/:memberId')
  update(
    @Req() req: AuthRequest,
    @Param('tourGuideId', ParseIntPipe) tourGuideId: number,
    @Param('memberId', ParseIntPipe) memberId: number,
    @Body() dto: UpdateAgencyGuideDto,
  ) {
    return this.team.update(providerId(req), tourGuideId, memberId, dto);
  }

  @Delete('team/:memberId')
  remove(@Req() req: AuthRequest, @Param('tourGuideId', ParseIntPipe) tourGuideId: number, @Param('memberId', ParseIntPipe) memberId: number) {
    return this.team.remove(providerId(req), tourGuideId, memberId);
  }

  @Patch('bookings/:id/assign')
  assign(
    @Req() req: AuthRequest,
    @Param('tourGuideId', ParseIntPipe) tourGuideId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignGuideDto,
  ) {
    return this.bookings.assign(providerId(req), tourGuideId, id, dto.agencyGuideId ?? null);
  }
}
