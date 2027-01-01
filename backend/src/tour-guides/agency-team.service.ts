import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { GuideBookingStatus, Prisma } from '@prisma/client';
import { isEmail } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAgencyGuideDto, UpdateAgencyGuideDto } from './dto/agency.dto';
import { GuideBookingsService, isAgency } from './guide-bookings.service';

const MAX_TEAM = 200;
const LICENSE = /^[A-Za-z0-9][A-Za-z0-9 /-]{1,38}[A-Za-z0-9]$/;
const ACTIVE_STATUSES: GuideBookingStatus[] = [GuideBookingStatus.PENDING, GuideBookingStatus.CONFIRMED];

const pad = (value: number) => String(value).padStart(2, '0');
const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

// Trims, drops blanks and duplicates (ignoring case).
function cleanLanguages(list: string[] | undefined) {
  const seen = new Set<string>();
  return (list ?? [])
    .map((item) => item.trim())
    .filter((item) => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()));
}

// The guides on a tour guide agency's team. Every change returns the agency's activity, like the other dashboard actions.
@Injectable()
export class AgencyTeamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookings: GuideBookingsService,
  ) {}

  async add(providerId: number, tourGuideId: number, dto: CreateAgencyGuideDto) {
    const agency = await this.agencyOf(providerId, tourGuideId);
    const size = await this.prisma.agencyGuide.count({ where: { tourGuideId: agency.tourGuideId } });
    if (size >= MAX_TEAM) throw new BadRequestException(`A team can have up to ${MAX_TEAM} guides`);

    const phone = dto.phone.trim();
    await this.assertUniquePhone(agency.tourGuideId, phone);
    await this.prisma.agencyGuide.create({
      data: {
        tourGuideId: agency.tourGuideId,
        fullName: dto.fullName.trim(),
        phone,
        email: dto.email?.trim().toLowerCase() || null,
        licenseNumber: dto.licenseNumber?.trim() || null,
        languages: cleanLanguages(dto.languages),
        yearsExperience: dto.yearsExperience ?? 0,
      },
    });
    return this.bookings.activity(providerId, tourGuideId);
  }

  async update(providerId: number, tourGuideId: number, memberId: number, dto: UpdateAgencyGuideDto) {
    const agency = await this.agencyOf(providerId, tourGuideId);
    const member = await this.memberOf(agency.tourGuideId, memberId);

    const data: Prisma.AgencyGuideUpdateInput = {};
    if (dto.fullName !== undefined) {
      const name = dto.fullName.trim();
      if (name.length < 2) throw new BadRequestException('fullName must be at least 2 characters');
      data.fullName = name;
    }
    if (dto.phone !== undefined) {
      data.phone = dto.phone.trim();
      await this.assertUniquePhone(agency.tourGuideId, data.phone, memberId);
    }
    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();
      if (email && !isEmail(email)) throw new BadRequestException('email must be an email');
      data.email = email || null;
    }
    if (dto.licenseNumber !== undefined) {
      const license = dto.licenseNumber.trim();
      if (license && !LICENSE.test(license)) throw new BadRequestException('licenseNumber may only contain letters, numbers, spaces, / and -');
      data.licenseNumber = license || null;
    }
    if (dto.languages !== undefined) data.languages = cleanLanguages(dto.languages);
    if (dto.yearsExperience !== undefined) data.yearsExperience = dto.yearsExperience;
    if (dto.status !== undefined && dto.status !== member.status) {
      if (dto.status === 'INACTIVE') await this.assertNoUpcomingTours(member.agencyGuideId, member.fullName, 'deactivating');
      data.status = dto.status;
    }

    await this.prisma.agencyGuide.update({ where: { agencyGuideId: member.agencyGuideId }, data });
    return this.bookings.activity(providerId, tourGuideId);
  }

  // Past tours keep their dates and traveller but lose the guide's name.
  async remove(providerId: number, tourGuideId: number, memberId: number) {
    const agency = await this.agencyOf(providerId, tourGuideId);
    const member = await this.memberOf(agency.tourGuideId, memberId);
    await this.assertNoUpcomingTours(member.agencyGuideId, member.fullName, 'removing');
    await this.prisma.agencyGuide.delete({ where: { agencyGuideId: member.agencyGuideId } });
    return this.bookings.activity(providerId, tourGuideId);
  }

  private async agencyOf(providerId: number, tourGuideId: number) {
    const agency = await this.prisma.tourGuide.findFirst({ where: { tourGuideId, providerId } });
    if (!agency) throw new NotFoundException('Tour guide not found');
    if (!isAgency(agency)) throw new BadRequestException('Only agency profiles have a team');
    return agency;
  }

  private async memberOf(tourGuideId: number, agencyGuideId: number) {
    const member = await this.prisma.agencyGuide.findFirst({ where: { agencyGuideId, tourGuideId } });
    if (!member) throw new NotFoundException('Team guide not found');
    return member;
  }

  private async assertUniquePhone(tourGuideId: number, phone: string, exceptId?: number) {
    const digits = phone.replace(/\D/g, '');
    const others = await this.prisma.agencyGuide.findMany({
      where: { tourGuideId, ...(exceptId ? { agencyGuideId: { not: exceptId } } : {}) },
      select: { phone: true, fullName: true },
    });
    const same = others.find((other) => other.phone.replace(/\D/g, '') === digits);
    if (same) throw new ConflictException(`${same.fullName} already uses this phone number`);
  }

  private async assertNoUpcomingTours(agencyGuideId: number, name: string, action: string) {
    const upcoming = await this.prisma.guideBooking.count({
      where: { assignedGuideId: agencyGuideId, status: { in: ACTIVE_STATUSES }, endDate: { gte: todayKey() } },
    });
    if (upcoming > 0) {
      throw new BadRequestException(
        `${name} leads ${upcoming} upcoming ${upcoming === 1 ? 'tour' : 'tours'}. Reassign ${upcoming === 1 ? 'it' : 'them'} before ${action} this guide.`,
      );
    }
  }
}
