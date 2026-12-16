import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, RentalBookingStatus, RentalServiceStatus } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRentalBookingDto, CreateRentalReviewDto, RENTAL_BOOKING_STATUS_ACTIONS } from './dto/rental-booking.dto';

const ACTIVE_STATUSES: RentalBookingStatus[] = [RentalBookingStatus.PENDING, RentalBookingStatus.CONFIRMED];
const EARNING_STATUSES: RentalBookingStatus[] = [RentalBookingStatus.CONFIRMED, RentalBookingStatus.COMPLETED];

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

type BookingWithPeople = Prisma.RentalBookingGetPayload<{
  include: { tourist: true; review: true; vehicle: true; rentalService: { include: { documents: true } } };
}>;

@Injectable()
export class RentalBookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(touristId: number, dto: CreateRentalBookingDto) {
    const vehicle = await this.prisma.rentalVehicle.findUnique({
      where: { vehicleId: dto.vehicleId },
      include: { rentalService: true },
    });
    if (!vehicle || vehicle.rentalService.status !== RentalServiceStatus.ACTIVE) {
      throw new NotFoundException('Vehicle not found');
    }
    if (vehicle.status === 'MAINTENANCE') throw new BadRequestException('This vehicle is currently under maintenance');

    const today = parseKey(dateKey(new Date()));
    const keys = rangeKeys(dto.startDate, dto.days);
    if (parseKey(keys[0]) < today) throw new BadRequestException('Choose today or a future date');
    const lastDay = keys[keys.length - 1];

    try {
      const booking = await this.prisma.$transaction(
        async (tx) => {
          const clash = await tx.rentalBooking.findFirst({
            where: { vehicleId: vehicle.vehicleId, status: { in: ACTIVE_STATUSES }, startDate: { lte: lastDay }, endDate: { gte: keys[0] } },
          });
          if (clash) throw new ConflictException('This vehicle is already booked on one or more of the selected dates');

          return tx.rentalBooking.create({
            data: {
              reference: `RB-${randomBytes(3).toString('hex').toUpperCase()}`,
              rentalId: vehicle.rentalId,
              vehicleId: vehicle.vehicleId,
              touristId,
              startDate: keys[0],
              endDate: lastDay,
              days: dto.days,
              pickupLocation: dto.pickupLocation?.trim() || null,
              totalAmount: vehicle.dailyRate * dto.days,
              notes: dto.notes?.trim() || null,
            },
            include: { tourist: true, review: true, vehicle: true, rentalService: { include: { documents: true } } },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return this.touristView(booking);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Someone just booked this vehicle for these dates. Please try again.');
      }
      throw error;
    }
  }

  async listForTourist(touristId: number) {
    const bookings = await this.prisma.rentalBooking.findMany({
      where: { touristId },
      include: { tourist: true, review: true, vehicle: true, rentalService: { include: { documents: true } } },
      orderBy: { startDate: 'desc' },
    });
    return bookings.map((booking) => this.touristView(booking));
  }

  async cancelAsTourist(touristId: number, bookingId: number) {
    const booking = await this.prisma.rentalBooking.findFirst({ where: { bookingId, touristId } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (!ACTIVE_STATUSES.includes(booking.status)) throw new BadRequestException('This booking can no longer be cancelled');
    await this.prisma.rentalBooking.update({ where: { bookingId }, data: { status: RentalBookingStatus.CANCELLED } });
    return this.listForTourist(touristId);
  }

  async review(touristId: number, bookingId: number, dto: CreateRentalReviewDto) {
    const booking = await this.prisma.rentalBooking.findFirst({ where: { bookingId, touristId }, include: { review: true } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status !== RentalBookingStatus.COMPLETED) throw new BadRequestException('You can review a rental once it is completed');
    if (booking.review) throw new ConflictException('You have already reviewed this rental');
    await this.prisma.rentalReview.create({
      data: { bookingId, touristId, rentalId: booking.rentalId, rating: dto.rating, comment: dto.comment.trim() },
    });
    return this.listForTourist(touristId);
  }

  async publicReviews(rentalId: number) {
    const reviews = await this.prisma.rentalReview.findMany({
      where: { rentalId },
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

  async activity(providerId: number, rentalId: number) {
    const rental = await this.rentalOf(providerId, rentalId);
    const [vehicles, bookings, reviews] = await Promise.all([
      this.prisma.rentalVehicle.findMany({ where: { rentalId: rental.rentalId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.rentalBooking.findMany({
        where: { rentalId: rental.rentalId },
        include: { tourist: true, review: true, vehicle: true, rentalService: { include: { documents: true } } },
        orderBy: { startDate: 'asc' },
      }),
      this.prisma.rentalReview.findMany({
        where: { rentalId: rental.rentalId },
        include: { tourist: true, booking: { select: { reference: true, startDate: true, days: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0;
    return {
      vehicles,
      bookings: bookings.map((booking) => this.providerView(booking)),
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
    };
  }

  async setStatus(providerId: number, rentalId: number, bookingId: number, status: (typeof RENTAL_BOOKING_STATUS_ACTIONS)[number]) {
    const rental = await this.rentalOf(providerId, rentalId);
    const booking = await this.prisma.rentalBooking.findFirst({ where: { bookingId, rentalId: rental.rentalId } });
    if (!booking) throw new NotFoundException('Booking not found');

    const allowed: Record<RentalBookingStatus, RentalBookingStatus[]> = {
      PENDING: [RentalBookingStatus.CONFIRMED, RentalBookingStatus.DECLINED],
      CONFIRMED: [RentalBookingStatus.COMPLETED, RentalBookingStatus.CANCELLED],
      DECLINED: [],
      CANCELLED: [],
      COMPLETED: [],
    };
    if (!allowed[booking.status].includes(status)) {
      throw new BadRequestException(`A ${booking.status.toLowerCase()} booking cannot be marked ${status.toLowerCase()}`);
    }
    if (status === RentalBookingStatus.COMPLETED && booking.startDate > dateKey(new Date())) {
      throw new BadRequestException('A rental can only be completed once it has started');
    }

    await this.prisma.$transaction([
      this.prisma.rentalBooking.update({ where: { bookingId }, data: { status } }),
      ...(status === RentalBookingStatus.CONFIRMED
        ? [this.prisma.rentalVehicle.update({ where: { vehicleId: booking.vehicleId }, data: { status: 'ON_RENT' as const } })]
        : []),
      ...(status === RentalBookingStatus.COMPLETED || status === RentalBookingStatus.CANCELLED || status === RentalBookingStatus.DECLINED
        ? [this.prisma.rentalVehicle.update({ where: { vehicleId: booking.vehicleId }, data: { status: 'AVAILABLE' as const } })]
        : []),
    ]);
    return this.activity(providerId, rentalId);
  }

  async reply(providerId: number, rentalId: number, reviewId: number, reply: string) {
    const rental = await this.rentalOf(providerId, rentalId);
    const review = await this.prisma.rentalReview.findFirst({ where: { reviewId, rentalId: rental.rentalId } });
    if (!review) throw new NotFoundException('Review not found');
    await this.prisma.rentalReview.update({ where: { reviewId }, data: { reply: reply.trim(), repliedAt: new Date() } });
    return this.activity(providerId, rentalId);
  }

  // Average rating and review count per rental partner, for public listings.
  async ratings(rentalIds?: number[]) {
    const rows = await this.prisma.rentalReview.groupBy({
      by: ['rentalId'],
      where: rentalIds ? { rentalId: { in: rentalIds } } : undefined,
      _avg: { rating: true },
      _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.rentalId, { rating: Math.round((row._avg.rating ?? 0) * 10) / 10, reviews: row._count._all }]));
  }

  // One of the provider's own rental services; another provider's id is treated as not found.
  private async rentalOf(providerId: number, rentalId: number) {
    const rental = await this.prisma.rentalService.findFirst({ where: { rentalId, providerId } });
    if (!rental) throw new NotFoundException('Rental service not found');
    return rental;
  }

  private earnings(bookings: { startDate: string; totalAmount: number | null; status: RentalBookingStatus }[]) {
    const now = new Date();
    const monthKey = (offset: number) => dateKey(new Date(now.getFullYear(), now.getMonth() + offset, 1)).slice(0, 7);
    const sumFor = (month: string) =>
      bookings
        .filter((booking) => EARNING_STATUSES.includes(booking.status) && booking.startDate.startsWith(month))
        .reduce((sum, booking) => sum + (booking.totalAmount ?? 0), 0);

    const thisMonth = sumFor(monthKey(0));
    const lastMonth = sumFor(monthKey(-1));
    const completed = bookings.filter((booking) => booking.status === RentalBookingStatus.COMPLETED);
    const upcoming = bookings.filter((booking) => booking.status === RentalBookingStatus.CONFIRMED);
    const total = (list: typeof bookings) => list.reduce((sum, booking) => sum + (booking.totalAmount ?? 0), 0);

    return {
      thisMonth,
      lastMonth,
      changePercent: lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : null,
      completedRentals: completed.length,
      paidTotal: total(completed),
      upcomingTotal: total(upcoming),
      monthly: Array.from({ length: 8 }, (_, index) => {
        const month = monthKey(index - 7);
        return { month, total: sumFor(month) };
      }),
    };
  }

  // The company's contact details are shared with the traveller once the booking is accepted.
  private touristView(booking: BookingWithPeople) {
    const shared = booking.status === RentalBookingStatus.CONFIRMED || booking.status === RentalBookingStatus.COMPLETED;
    const rental = booking.rentalService;
    const vehicle = booking.vehicle;
    return {
      id: booking.bookingId,
      reference: booking.reference,
      status: booking.status,
      startDate: booking.startDate,
      endDate: booking.endDate,
      days: booking.days,
      pickupLocation: booking.pickupLocation,
      totalAmount: booking.totalAmount,
      notes: booking.notes,
      createdAt: booking.createdAt,
      provider: {
        id: booking.rentalId,
        name: rental.companyName,
        location: `${rental.city}, ${rental.district}`,
        address: shared ? rental.address : null,
        phone: shared ? rental.mobile : null,
        whatsapp: shared ? rental.whatsapp : null,
        email: shared ? rental.email : null,
      },
      vehicle: {
        id: booking.vehicleId,
        name: vehicle.name,
        category: vehicle.category,
        seats: vehicle.seats,
        transmission: vehicle.transmission,
        fuel: vehicle.fuel,
        dailyRate: vehicle.dailyRate,
        plate: shared ? vehicle.plate : null,
      },
      review: booking.review ? { rating: booking.review.rating, comment: booking.review.comment } : null,
    };
  }

  private providerView(booking: BookingWithPeople) {
    const shared = booking.status === RentalBookingStatus.CONFIRMED || booking.status === RentalBookingStatus.COMPLETED;
    return {
      id: booking.bookingId,
      reference: booking.reference,
      status: booking.status,
      startDate: booking.startDate,
      endDate: booking.endDate,
      days: booking.days,
      pickupLocation: booking.pickupLocation,
      totalAmount: booking.totalAmount,
      notes: booking.notes,
      createdAt: booking.createdAt,
      vehicle: { id: booking.vehicleId, name: booking.vehicle.name, plate: booking.vehicle.plate },
      traveler: {
        name: booking.tourist.name,
        country: booking.tourist.country,
        // Contact details are only released once the provider has accepted.
        email: shared ? booking.tourist.email : null,
        phone: shared ? booking.tourist.mobileNumber : null,
      },
      review: booking.review ? { rating: booking.review.rating, comment: booking.review.comment } : null,
    };
  }
}
