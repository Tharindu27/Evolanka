import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { GuideBookingStatus, Prisma, TourGuideStatus } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDocumentsService } from '../media/provider-documents.service';
import { BlockedDatesDto, CreateGuideBookingDto, CreateGuideReviewDto, GUIDE_STATUS_ACTIONS } from './dto/guide-booking.dto';

const ACTIVE_STATUSES: GuideBookingStatus[] = [GuideBookingStatus.PENDING, GuideBookingStatus.CONFIRMED];
const EARNING_STATUSES: GuideBookingStatus[] = [GuideBookingStatus.CONFIRMED, GuideBookingStatus.COMPLETED];

const pad = (value: number) => String(value).padStart(2, '0');
const dateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

function parseKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (dateKey(date) !== key) throw new BadRequestException(`${key} is not a valid date`);
  return date;
}

const rangeKeys = (start: string, days: number) => {
  const first = parseKey(start);
  return Array.from({ length: days }, (_, index) => dateKey(addDays(first, index)));
};

// "Seasonal" or no preference means the guide works any day.
function worksOn(availability: string[], date: Date) {
  if (availability.length === 0 || availability.includes('Seasonal')) return true;
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  return weekend ? availability.includes('Weekends') : availability.includes('Weekdays');
}

type BookingWithPeople = Prisma.GuideBookingGetPayload<{
  include: { tourist: true; review: true; assignedGuide: true; tourGuide: { include: { documents: true } } };
}>;

// Agencies are tour guide profiles registered as a company; they take as many tours a day as they have active guides.
export const AGENCY_TYPE = 'company-agency';
export const isAgency = (guide: { guideTypes: string[] }) => guide.guideTypes.includes(AGENCY_TYPE);

// How many of the given bookings cover each date.
function countPerDay(bookings: { startDate: string; days: number }[]) {
  const counts = new Map<string, number>();
  for (const booking of bookings) for (const key of rangeKeys(booking.startDate, booking.days)) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

@Injectable()
export class GuideBookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: ProviderDocumentsService,
  ) {}

  async create(touristId: number, dto: CreateGuideBookingDto) {
    const guide = await this.prisma.tourGuide.findFirst({
      where: { tourGuideId: dto.guideId, status: TourGuideStatus.ACTIVE },
    });
    if (!guide) throw new NotFoundException('Tour guide not found');

    const today = parseKey(dateKey(new Date()));
    const keys = rangeKeys(dto.startDate, dto.days);
    if (parseKey(keys[0]) < addDays(today, guide.advanceBookingDays)) {
      throw new BadRequestException(
        guide.advanceBookingDays > 0
          ? `This guide needs at least ${guide.advanceBookingDays} days notice`
          : 'Choose today or a future date',
      );
    }
    const closed = keys.find((key) => !worksOn(guide.availability, parseKey(key)));
    if (closed) throw new BadRequestException(`This guide is not available on ${closed}`);

    const lastDay = keys[keys.length - 1];
    try {
      const booking = await this.prisma.$transaction(
        async (tx) => {
          const overlapping = await tx.guideBooking.findMany({
            where: { tourGuideId: guide.tourGuideId, status: { in: ACTIVE_STATUSES }, startDate: { lte: lastDay }, endDate: { gte: keys[0] } },
            select: { startDate: true, days: true },
          });
          const capacity = await this.capacity(tx, guide);
          const perDay = countPerDay(overlapping);
          const full = keys.some((key) => (perDay.get(key) ?? 0) >= capacity);
          const blocked = await tx.guideBlockedDate.findFirst({ where: { tourGuideId: guide.tourGuideId, date: { in: keys } } });
          if (full || blocked) throw new ConflictException('The guide is not available on one or more of the selected dates');

          return tx.guideBooking.create({
            data: {
              reference: `TR-${randomBytes(3).toString('hex').toUpperCase()}`,
              tourGuideId: guide.tourGuideId,
              touristId,
              startDate: keys[0],
              endDate: lastDay,
              days: dto.days,
              guests: dto.guests,
              totalAmount: guide.pricePerDay === null ? null : guide.pricePerDay * dto.days,
              notes: dto.notes?.trim() || null,
            },
            include: { tourist: true, review: true, assignedGuide: true, tourGuide: { include: { documents: { where: { type: 'photo' } } } } },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return this.touristView(booking);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Someone just booked these dates. Please try again.');
      }
      throw error;
    }
  }

  async listForTourist(touristId: number) {
    const bookings = await this.prisma.guideBooking.findMany({
      where: { touristId },
      include: { tourist: true, review: true, assignedGuide: true, tourGuide: { include: { documents: { where: { type: 'photo' } } } } },
      orderBy: { startDate: 'desc' },
    });
    return bookings.map((booking) => this.touristView(booking));
  }

  async cancelAsTourist(touristId: number, bookingId: number) {
    const booking = await this.prisma.guideBooking.findFirst({ where: { bookingId, touristId } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (!ACTIVE_STATUSES.includes(booking.status)) throw new BadRequestException('This booking can no longer be cancelled');
    await this.prisma.guideBooking.update({ where: { bookingId }, data: { status: GuideBookingStatus.CANCELLED } });
    return this.listForTourist(touristId);
  }

  async review(touristId: number, bookingId: number, dto: CreateGuideReviewDto) {
    const booking = await this.prisma.guideBooking.findFirst({ where: { bookingId, touristId }, include: { review: true } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status !== GuideBookingStatus.COMPLETED) throw new BadRequestException('You can review a tour once it is completed');
    if (booking.review) throw new ConflictException('You have already reviewed this tour');
    await this.prisma.guideReview.create({
      data: { bookingId, touristId, tourGuideId: booking.tourGuideId, rating: dto.rating, comment: dto.comment.trim() },
    });
    return this.listForTourist(touristId);
  }

  // Dates visitors cannot book: held by a pending or confirmed booking, or blocked by the guide.
  async unavailableDates(guideId: number) {
    const guide = await this.prisma.tourGuide.findFirst({
      where: { tourGuideId: guideId, status: TourGuideStatus.ACTIVE },
      select: { tourGuideId: true, guideTypes: true },
    });
    if (!guide) throw new NotFoundException('Tour guide not found');
    const capacity = await this.capacity(this.prisma, guide);

    const todayKey = dateKey(new Date());
    const [bookings, blocked] = await Promise.all([
      this.prisma.guideBooking.findMany({
        where: { tourGuideId: guideId, status: { in: ACTIVE_STATUSES }, endDate: { gte: todayKey } },
        select: { startDate: true, days: true },
      }),
      this.prisma.guideBlockedDate.findMany({ where: { tourGuideId: guideId, date: { gte: todayKey } }, select: { date: true } }),
    ]);
    const dates = new Set<string>(blocked.map((row) => row.date));
    for (const [key, count] of countPerDay(bookings)) if (count >= capacity) dates.add(key);
    return { dates: [...dates].sort() };
  }

  async publicReviews(guideId: number) {
    const reviews = await this.prisma.guideReview.findMany({
      where: { tourGuideId: guideId },
      include: { tourist: { select: { name: true, country: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return reviews.map((review) => ({
      id: review.reviewId,
      rating: review.rating,
      comment: review.comment,
      reply: review.reply,
      createdAt: review.createdAt,
      traveler: review.tourist.name,
      country: review.tourist.country,
    }));
  }

  async activity(providerId: number, tourGuideId: number) {
    const guide = await this.guideOf(providerId, tourGuideId);
    const [bookings, blocked, reviews, team] = await Promise.all([
      this.prisma.guideBooking.findMany({
        where: { tourGuideId: guide.tourGuideId },
        include: { tourist: true, review: true, assignedGuide: true, tourGuide: { include: { documents: true } } },
        orderBy: { startDate: 'asc' },
      }),
      this.prisma.guideBlockedDate.findMany({ where: { tourGuideId: guide.tourGuideId }, orderBy: { date: 'asc' } }),
      this.prisma.guideReview.findMany({
        where: { tourGuideId: guide.tourGuideId },
        include: { tourist: true, booking: { select: { reference: true, startDate: true, days: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      isAgency(guide) ? this.prisma.agencyGuide.findMany({ where: { tourGuideId: guide.tourGuideId }, orderBy: { fullName: 'asc' } }) : [],
    ]);

    const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0;
    return {
      bookings: bookings.map((booking) => this.guideView(booking)),
      blockedDates: blocked.map((row) => row.date),
      reviews: reviews.map((review) => ({
        id: review.reviewId,
        rating: review.rating,
        comment: review.comment,
        reply: review.reply,
        createdAt: review.createdAt,
        traveler: review.tourist.name,
        reference: review.booking.reference,
        startDate: review.booking.startDate,
        days: review.booking.days,
      })),
      rating: { average: Math.round(average * 10) / 10, count: reviews.length },
      earnings: this.earnings(bookings),
      isAgency: isAgency(guide),
      team: team.map((member) => ({
        id: member.agencyGuideId,
        fullName: member.fullName,
        phone: member.phone,
        email: member.email,
        licenseNumber: member.licenseNumber,
        languages: member.languages,
        yearsExperience: member.yearsExperience,
        status: member.status,
        createdAt: member.createdAt,
      })),
    };
  }

  async setStatus(providerId: number, tourGuideId: number, bookingId: number, status: (typeof GUIDE_STATUS_ACTIONS)[number]) {
    const guide = await this.guideOf(providerId, tourGuideId);
    const booking = await this.prisma.guideBooking.findFirst({ where: { bookingId, tourGuideId: guide.tourGuideId } });
    if (!booking) throw new NotFoundException('Booking not found');

    const allowed: Record<GuideBookingStatus, GuideBookingStatus[]> = {
      PENDING: [GuideBookingStatus.CONFIRMED, GuideBookingStatus.DECLINED],
      CONFIRMED: [GuideBookingStatus.COMPLETED, GuideBookingStatus.CANCELLED],
      DECLINED: [],
      CANCELLED: [],
      COMPLETED: [],
    };
    if (!allowed[booking.status].includes(status)) {
      throw new BadRequestException(`A ${booking.status.toLowerCase()} booking cannot be marked ${status.toLowerCase()}`);
    }
    if (status === GuideBookingStatus.COMPLETED && booking.startDate > dateKey(new Date())) {
      throw new BadRequestException('A tour can only be completed once it has started');
    }
    await this.prisma.guideBooking.update({ where: { bookingId }, data: { status } });
    return this.activity(providerId, tourGuideId);
  }

  async updateBlocked(providerId: number, tourGuideId: number, dto: BlockedDatesDto) {
    const guide = await this.guideOf(providerId, tourGuideId);
    const block = [...new Set(dto.block ?? [])];
    const unblock = [...new Set(dto.unblock ?? [])];
    if (block.length + unblock.length > 400) throw new BadRequestException('Too many dates at once');

    const today = dateKey(new Date());
    [...block, ...unblock].forEach(parseKey);
    if (block.some((key) => key < today)) throw new BadRequestException('Only future dates can be blocked');

    if (block.length) {
      const booked = await this.prisma.guideBooking.findMany({
        where: { tourGuideId: guide.tourGuideId, status: { in: ACTIVE_STATUSES }, endDate: { gte: today } },
        select: { startDate: true, days: true },
      });
      const held = new Set(booked.flatMap((booking) => rangeKeys(booking.startDate, booking.days)));
      const clash = block.find((key) => held.has(key));
      if (clash) throw new BadRequestException(`A booking already covers ${clash}`);
    }

    await this.prisma.$transaction([
      this.prisma.guideBlockedDate.deleteMany({ where: { tourGuideId: guide.tourGuideId, date: { in: unblock } } }),
      this.prisma.guideBlockedDate.createMany({
        data: block.map((date) => ({ tourGuideId: guide.tourGuideId, date })),
        skipDuplicates: true,
      }),
    ]);
    return this.activity(providerId, tourGuideId);
  }

  async reply(providerId: number, tourGuideId: number, reviewId: number, reply: string) {
    const guide = await this.guideOf(providerId, tourGuideId);
    const review = await this.prisma.guideReview.findFirst({ where: { reviewId, tourGuideId: guide.tourGuideId } });
    if (!review) throw new NotFoundException('Review not found');
    await this.prisma.guideReview.update({ where: { reviewId }, data: { reply: reply.trim(), repliedAt: new Date() } });
    return this.activity(providerId, tourGuideId);
  }

  // An agency picks which of its team guides leads a booking; null clears the choice.
  async assign(providerId: number, tourGuideId: number, bookingId: number, agencyGuideId: number | null) {
    const agency = await this.guideOf(providerId, tourGuideId);
    if (!isAgency(agency)) throw new BadRequestException('Only agency profiles can assign guides');
    const booking = await this.prisma.guideBooking.findFirst({ where: { bookingId, tourGuideId: agency.tourGuideId } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (!ACTIVE_STATUSES.includes(booking.status)) throw new BadRequestException('Only new or confirmed bookings can be assigned');

    if (agencyGuideId !== null) {
      const member = await this.prisma.agencyGuide.findFirst({ where: { agencyGuideId, tourGuideId: agency.tourGuideId } });
      if (!member) throw new NotFoundException('Team guide not found');
      if (member.status !== 'ACTIVE') throw new BadRequestException(`${member.fullName} is inactive`);
      const busy = await this.prisma.guideBooking.findFirst({
        where: {
          assignedGuideId: agencyGuideId,
          bookingId: { not: bookingId },
          status: { in: ACTIVE_STATUSES },
          startDate: { lte: booking.endDate },
          endDate: { gte: booking.startDate },
        },
        select: { reference: true },
      });
      if (busy) throw new ConflictException(`${member.fullName} already leads booking ${busy.reference} on these dates`);
    }

    await this.prisma.guideBooking.update({ where: { bookingId }, data: { assignedGuideId: agencyGuideId } });
    return this.activity(providerId, tourGuideId);
  }

  // Tours a profile can run on one day: an agency's active team size (at least one), otherwise one.
  private async capacity(db: Pick<Prisma.TransactionClient, 'agencyGuide'>, guide: { tourGuideId: number; guideTypes: string[] }) {
    if (!isAgency(guide)) return 1;
    const active = await db.agencyGuide.count({ where: { tourGuideId: guide.tourGuideId, status: 'ACTIVE' } });
    return Math.max(active, 1);
  }

  // Average rating and review count per guide, for public profiles.
  async ratings(guideIds?: number[]) {
    const rows = await this.prisma.guideReview.groupBy({
      by: ['tourGuideId'],
      where: guideIds ? { tourGuideId: { in: guideIds } } : undefined,
      _avg: { rating: true },
      _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.tourGuideId, { rating: Math.round((row._avg.rating ?? 0) * 10) / 10, reviews: row._count._all }]));
  }

  // One of the provider's own tour guide profiles; another provider's id is treated as not found.
  private async guideOf(providerId: number, tourGuideId: number) {
    const guide = await this.prisma.tourGuide.findFirst({ where: { tourGuideId, providerId } });
    if (!guide) throw new NotFoundException('Tour guide not found');
    return guide;
  }

  private earnings(bookings: { startDate: string; totalAmount: number | null; status: GuideBookingStatus; reference: string; days: number }[]) {
    const now = new Date();
    const monthKey = (offset: number) => dateKey(new Date(now.getFullYear(), now.getMonth() + offset, 1)).slice(0, 7);
    const sumFor = (month: string) =>
      bookings
        .filter((booking) => EARNING_STATUSES.includes(booking.status) && booking.startDate.startsWith(month))
        .reduce((sum, booking) => sum + (booking.totalAmount ?? 0), 0);

    const thisMonth = sumFor(monthKey(0));
    const lastMonth = sumFor(monthKey(-1));
    const completed = bookings.filter((booking) => booking.status === GuideBookingStatus.COMPLETED);
    const upcoming = bookings.filter((booking) => booking.status === GuideBookingStatus.CONFIRMED);
    const total = (list: typeof bookings) => list.reduce((sum, booking) => sum + (booking.totalAmount ?? 0), 0);

    return {
      thisMonth,
      lastMonth,
      changePercent: lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : null,
      completedTours: completed.length,
      paidTotal: total(completed),
      upcomingTotal: total(upcoming),
      monthly: Array.from({ length: 8 }, (_, index) => {
        const month = monthKey(index - 7);
        return { month, total: sumFor(month) };
      }),
    };
  }

  // The guide's phone and email are shared with the traveller once the booking is accepted, as the guide sees theirs.
  private touristView(booking: BookingWithPeople) {
    const guide = booking.tourGuide;
    const shared = booking.status === GuideBookingStatus.CONFIRMED || booking.status === GuideBookingStatus.COMPLETED;
    return {
      id: booking.bookingId,
      reference: booking.reference,
      status: booking.status,
      startDate: booking.startDate,
      endDate: booking.endDate,
      days: booking.days,
      guests: booking.guests,
      totalAmount: booking.totalAmount,
      notes: booking.notes,
      createdAt: booking.createdAt,
      guide: {
        id: booking.tourGuideId,
        name: booking.tourGuide.fullName,
        location: booking.tourGuide.primaryRegion ?? booking.tourGuide.district,
        photoUrl: this.documents.publicUrl(booking.tourGuide.documents.find((document) => document.type === 'photo')?.url),
        languages: guide.languages,
        yearsExperience: guide.yearsExperience,
        pricePerDay: guide.pricePerDay,
        cancellationPolicy: guide.cancellationPolicy,
        vehicle: guide.providesVehicle
          ? {
              type: guide.vehicleType,
              model: guide.vehicleModel,
              capacity: guide.vehicleCapacity,
              driverIncluded: guide.driverIncluded,
              fuelIncluded: guide.fuelIncluded,
            }
          : null,
        phone: shared ? guide.mobile : null,
        email: shared ? guide.email : null,
      },
      // With an agency, the team guide who leads the tour; their phone is shared once the booking is accepted.
      assignedGuide: booking.assignedGuide
        ? {
            name: booking.assignedGuide.fullName,
            languages: booking.assignedGuide.languages,
            phone: shared ? booking.assignedGuide.phone : null,
          }
        : null,
      review: booking.review ? { rating: booking.review.rating, comment: booking.review.comment } : null,
    };
  }

  private guideView(booking: BookingWithPeople) {
    const shared = booking.status === GuideBookingStatus.CONFIRMED || booking.status === GuideBookingStatus.COMPLETED;
    return {
      id: booking.bookingId,
      reference: booking.reference,
      status: booking.status,
      startDate: booking.startDate,
      endDate: booking.endDate,
      days: booking.days,
      guests: booking.guests,
      totalAmount: booking.totalAmount,
      notes: booking.notes,
      createdAt: booking.createdAt,
      location: booking.tourGuide.primaryRegion ?? booking.tourGuide.district,
      traveler: {
        name: booking.tourist.name,
        country: booking.tourist.country,
        // Contact details are only released once the guide has accepted.
        email: shared ? booking.tourist.email : null,
        phone: shared ? booking.tourist.mobileNumber : null,
      },
      assignedGuide: booking.assignedGuide ? { id: booking.assignedGuide.agencyGuideId, name: booking.assignedGuide.fullName } : null,
      review: booking.review ? { rating: booking.review.rating, comment: booking.review.comment } : null,
    };
  }
}
