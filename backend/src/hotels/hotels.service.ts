import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CloudinaryService } from '../media/cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { PUBLIC_FOLDER, StorageService } from '../storage/storage.service';
import {
  CreateHotelBookingDto,
  CreateHotelFacilityDto,
  CreateHotelPackageDto,
  CreateHotelReviewDto,
  CreateHotelRoomDto,
  HotelInputDto,
  UpdateHotelAmenitiesPolicyDto,
  UpdateHotelBookingStatusDto,
  UpdateHotelFacilityDto,
  UpdateHotelPackageDto,
  UpdateHotelRoomDto,
  UpdateHotelSettingsDto,
  type HotelRoomStatusType,
} from './dto/hotel.dto';

const clean = (value?: string | null) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const maskAccount = (account?: string | null) => {
  if (!account) return null;
  if (account.length <= 4) return '****';
  return `${'*'.repeat(account.length - 4)}${account.slice(-4)}`;
};

const hasCloudinaryConfig = () =>
  Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

const estimateMaxGuests = (beds?: { type: string; count: number }[]) => {
  if (!beds?.length) return 2;
  const total = beds.reduce((sum, bed) => {
    const perBed = /king|queen|double/i.test(bed.type) ? 2 : 1;
    return sum + perBed * Math.max(1, bed.count);
  }, 0);
  return Math.max(1, total);
};

@Injectable()
export class HotelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async submit(providerId: number, rawData: string, files: Express.Multer.File[]) {
    const input = await this.parseAndValidate(rawData);

    const provider = await this.prisma.provider.findUnique({ where: { providerId } });
    if (!provider) throw new NotFoundException('Provider account not found');

    const uploadedPhotos = await this.uploadHotelPhotos(files, input.photoTags ?? []);
    const reference = await this.generateReference();

    const hotel = await this.prisma.hotel.create({
      data: {
        providerId,
        reference,
        status: 'PENDING',
        category: input.category,
        propertyType: clean(input.propertyType),
        name: input.name.trim(),
        isChain: Boolean(input.isChain),
        starRating: input.starRating && input.starRating > 0 ? input.starRating : null,
        description: clean(input.description),
        highlights: input.highlights ?? [],
        province: input.province.trim(),
        district: input.district.trim(),
        city: input.city.trim(),
        addressLine1: input.addressLine1.trim(),
        addressLine2: clean(input.addressLine2),
        postalCode: clean(input.postalCode),
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        checkInTime: clean(input.checkInTime) ?? '14:00',
        checkOutTime: clean(input.checkOutTime) ?? '12:00',
        refundPolicyId: clean(input.refundPolicyId) ?? 'refund-2-days',
        availableAmenities: (input.availableAmenities ?? {}) as Prisma.InputJsonValue,
        ownerFirstName: input.ownerFirstName.trim(),
        ownerLastName: input.ownerLastName.trim(),
        ownerNationality: clean(input.ownerNationality),
        ownerPhone: input.ownerPhone.trim(),
        ownerEmail: clean(input.ownerEmail) ?? provider.email,
        ownerLanguage: clean(input.ownerLanguage),
        ownerAddress1: clean(input.ownerAddress1),
        ownerAddress2: clean(input.ownerAddress2),
        ownerProvince: clean(input.ownerProvince),
        ownerCity: clean(input.ownerCity),
        ownerPostalCode: clean(input.ownerPostalCode),
        ownerCountry: clean(input.ownerCountry),
        bankTransfer: Boolean(input.bankTransfer),
        accountHolder: clean(input.accountHolder),
        bankName: clean(input.bankName),
        branchName: clean(input.branchName),
        accountNumber: clean(input.accountNumber),
        swiftCode: clean(input.swiftCode),
        agreementsAcceptedAt: new Date(),
        photos: {
          create: uploadedPhotos,
        },
        rooms: {
          create: (input.rooms ?? []).map((room) => ({
            roomType: room.roomType.trim(),
            name: room.name.trim(),
            beds: (room.beds ?? []) as unknown as Prisma.InputJsonValue,
            sizeSqm: room.sizeSqm ?? null,
            bathrooms: room.bathrooms ?? 1,
            quantity: room.quantity ?? 1,
            maxGuests: room.maxGuests ?? estimateMaxGuests(room.beds),
            floor: room.floor ?? null,
            amenities: room.amenities ?? [],
            rates: (room.rates ?? []) as unknown as Prisma.InputJsonValue,
            photos: [] as Prisma.InputJsonValue,
          })),
        },
      },
      include: {
        photos: { orderBy: { position: 'asc' } },
        rooms: { orderBy: { roomId: 'asc' } },
      },
    });

    return this.toOwnerView(hotel);
  }

  async listMine(providerId: number) {
    const hotels = await this.prisma.hotel.findMany({
      where: { providerId },
      include: {
        photos: { orderBy: { position: 'asc' } },
        rooms: { select: { roomId: true, quantity: true } },
        reviews: { select: { rating: true } },
      },
      orderBy: { submittedAt: 'desc' },
    });

    return hotels.map((hotel) => {
      const reviewCount = hotel.reviews.length;
      const rating = reviewCount
        ? Number((hotel.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
        : 0;
      const cover = hotel.photos.find((p) => p.isCover) ?? hotel.photos[0];
      return {
        hotelId: hotel.hotelId,
        reference: hotel.reference,
        name: hotel.name,
        category: hotel.category,
        propertyType: hotel.propertyType,
        starRating: hotel.starRating,
        status: hotel.status,
        rejectionReason: hotel.rejectionReason,
        location: `${hotel.city}, ${hotel.province}`,
        district: hotel.district,
        coverImage: cover?.url ?? null,
        roomCount: hotel.rooms.length,
        totalUnits: hotel.rooms.reduce((sum, r) => sum + r.quantity, 0),
        rating,
        reviewCount,
        submittedAt: hotel.submittedAt,
      };
    });
  }

  async getMine(providerId: number, hotelId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      include: {
        photos: { orderBy: { position: 'asc' } },
        rooms: { orderBy: { roomId: 'asc' } },
        facilities: { orderBy: { facilityId: 'asc' } },
        packages: { orderBy: { packageId: 'asc' } },
      },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');
    return this.toOwnerView(hotel);
  }

  async getOverview(providerId: number, hotelId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      include: {
        rooms: { orderBy: { roomId: 'asc' } },
        bookings: {
          include: { room: { select: { roomId: true, name: true, roomType: true } } },
          orderBy: { createdAt: 'desc' },
        },
        reviews: {
          include: {
            tourist: { select: { name: true, country: true } },
            booking: { include: { room: { select: { name: true } } } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const today = new Date().toISOString().slice(0, 10);
    const monthPrefix = today.slice(0, 7); // YYYY-MM

    const totalUnits = hotel.rooms.reduce((sum, room) => sum + Math.max(1, room.quantity), 0);

    const activeStatuses = new Set(['PENDING', 'CONFIRMED', 'CHECKED_IN']);
    const activeBookings = hotel.bookings.filter((b) => activeStatuses.has(b.status));
    const inHouseToday = hotel.bookings.filter(
      (b) =>
        (b.status === 'CHECKED_IN' || b.status === 'CONFIRMED') &&
        b.checkIn <= today &&
        b.checkOut > today,
    );
    const todayCheckIns = hotel.bookings.filter(
      (b) => (b.status === 'CONFIRMED' || b.status === 'PENDING') && b.checkIn === today,
    ).length;

    const occupiedRoomCount =
      inHouseToday.length > 0
        ? Math.min(totalUnits, inHouseToday.length)
        : hotel.rooms.filter((r) => r.status === 'OCCUPIED').reduce((sum, r) => sum + Math.max(1, r.quantity), 0);

    const occupancyPercent = totalUnits > 0 ? Math.min(100, Math.round((occupiedRoomCount / totalUnits) * 100)) : 0;

    const billableStatuses = new Set(['CONFIRMED', 'CHECKED_IN', 'COMPLETED']);
    const monthlyGrossLkr = hotel.bookings
      .filter((b) => billableStatuses.has(b.status) && b.createdAt.toISOString().slice(0, 7) === monthPrefix)
      .reduce((sum, b) => sum + b.totalAmount, 0);

    const commissionRatePercent = 12;
    const monthlyNetRevenueLkr = Math.round(monthlyGrossLkr * (1 - commissionRatePercent / 100));

    const totalBillableLkr = hotel.bookings
      .filter((b) => billableStatuses.has(b.status))
      .reduce((sum, b) => sum + b.totalAmount, 0);
    const estimatedNetPayoutLkr = Math.round(totalBillableLkr * (1 - commissionRatePercent / 100));

    const reviewCount = hotel.reviews.length;
    const averageRating = reviewCount
      ? Number((hotel.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
      : 0;

    const roomOccupancy = hotel.rooms.map((room) => {
      const total = Math.max(1, room.quantity);
      const bookedToday = inHouseToday.filter((b) => b.roomId === room.roomId).length;
      const occupied = room.status === 'OCCUPIED' ? total : Math.min(total, bookedToday);
      const percentage = Math.round((occupied / total) * 100);
      return {
        roomId: room.roomId,
        name: room.name,
        roomType: room.roomType,
        total,
        occupied,
        percentage,
        status: room.status,
      };
    });

    const recentBookings = hotel.bookings.slice(0, 8).map((b) => ({
      bookingId: b.bookingId,
      reference: b.reference,
      guestName: b.guestName,
      guestEmail: b.guestEmail,
      roomName: b.room.name,
      roomType: b.room.roomType,
      checkIn: b.checkIn,
      checkOut: b.checkOut,
      nights: b.nights,
      status: b.status,
      totalAmount: b.totalAmount,
      paymentStatus: b.paymentStatus,
    }));

    const latest = hotel.reviews[0] ?? null;
    const latestReview = latest
      ? {
          reviewId: latest.reviewId,
          rating: latest.rating,
          title: latest.title,
          comment: latest.comment,
          guestName: latest.tourist.name,
          guestCountry: latest.tourist.country,
          roomName: latest.booking.room.name,
          createdAt: latest.createdAt,
          replied: Boolean(latest.reply),
        }
      : null;

    // Next payout is rolling every 3 days per partner agreement
    const nextPayout = new Date();
    nextPayout.setDate(nextPayout.getDate() + 3);

    return {
      hotel: {
        hotelId: hotel.hotelId,
        reference: hotel.reference,
        name: hotel.name,
        status: hotel.status,
        category: hotel.category,
        propertyType: hotel.propertyType,
        location: `${hotel.city}, ${hotel.province}`,
        district: hotel.district,
        ownerName: `${hotel.ownerFirstName} ${hotel.ownerLastName}`.trim(),
        roomTypesCount: hotel.rooms.length,
        totalUnits,
      },
      kpis: {
        occupancyPercent,
        occupiedUnits: occupiedRoomCount,
        totalUnits,
        activeBookings: activeBookings.length,
        todayCheckIns,
        monthlyNetRevenueLkr,
        averageRating,
        reviewCount,
      },
      recentBookings,
      roomOccupancy,
      latestReview,
      payout: {
        estimatedNetPayoutLkr,
        commissionRatePercent,
        bankName: hotel.bankName,
        accountNumberMasked: maskAccount(hotel.accountNumber),
        nextDisbursementDate: nextPayout.toISOString(),
      },
    };
  }

  async listBookings(providerId: number, hotelId: number, filters?: { status?: string; search?: string }) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true, name: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const where: Prisma.HotelBookingWhereInput = { hotelId };
    if (filters?.status && filters.status !== 'ALL') {
      where.status = filters.status as Prisma.EnumHotelBookingStatusFilter['equals'];
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { reference: { contains: q, mode: 'insensitive' } },
        { guestName: { contains: q, mode: 'insensitive' } },
        { guestEmail: { contains: q, mode: 'insensitive' } },
      ];
    }

    const bookings = await this.prisma.hotelBooking.findMany({
      where,
      include: {
        room: { select: { roomId: true, name: true, roomType: true } },
        tourist: { select: { country: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      hotelId: hotel.hotelId,
      hotelName: hotel.name,
      bookings: bookings.map((b) => ({
        bookingId: b.bookingId,
        reference: b.reference,
        guestName: b.guestName,
        guestEmail: b.guestEmail,
        guestPhone: b.guestPhone,
        guestCountry: b.tourist?.country ?? 'Sri Lanka',
        roomId: b.room.roomId,
        roomName: b.room.name,
        roomType: b.room.roomType,
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        nights: b.nights,
        adults: b.adults,
        children: b.children,
        mealPlan: b.mealPlan,
        nightlyRate: b.nightlyRate,
        baseTotal: b.baseTotal,
        serviceCharge: b.serviceCharge,
        tax: b.tax,
        totalAmount: b.totalAmount,
        status: b.status,
        paymentStatus: b.paymentStatus,
        specialRequests: b.specialRequests,
        createdAt: b.createdAt,
      })),
    };
  }

  async updateBookingStatus(
    providerId: number,
    hotelId: number,
    bookingId: number,
    dto: UpdateHotelBookingStatusDto,
  ) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const booking = await this.prisma.hotelBooking.findFirst({
      where: { bookingId, hotelId },
    });
    if (!booking) throw new NotFoundException('Booking not found');

    if (!dto.status && !dto.paymentStatus) {
      throw new BadRequestException('Provide status or paymentStatus to update');
    }

    return this.prisma.hotelBooking.update({
      where: { bookingId },
      data: {
        ...(dto.status ? { status: dto.status } : {}),
        ...(dto.paymentStatus ? { paymentStatus: dto.paymentStatus } : {}),
      },
    });
  }

  async createTouristBooking(touristId: number, dto: CreateHotelBookingDto) {
    const start = new Date(`${dto.checkIn}T00:00:00Z`);
    const end = new Date(`${dto.checkOut}T00:00:00Z`);
    const nights = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    if (!Number.isFinite(nights) || nights <= 0) {
      throw new BadRequestException('Check-out date must be after check-in date');
    }

    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId: dto.hotelId, status: 'ACTIVE' },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel is not available for booking');

    const room = await this.prisma.hotelRoom.findFirst({
      where: { roomId: dto.roomId, hotelId: dto.hotelId },
    });
    if (!room) throw new NotFoundException('Room not found for this hotel');

    const totalGuests = dto.adults + (dto.children ?? 0);
    if (totalGuests > room.maxGuests) {
      throw new BadRequestException(`Maximum ${room.maxGuests} guests allowed for ${room.name}`);
    }

    const rates = (Array.isArray(room.rates) ? room.rates : []) as {
      adults?: number;
      prices?: Record<string, string | number>;
    }[];
    const matchedRate = rates.find((r) => r.adults === dto.adults) ?? rates[0];
    const rawNightly = Number(matchedRate?.prices?.[dto.mealPlan] ?? matchedRate?.prices?.roomOnly ?? 0);
    const nightlyRate = Number.isFinite(rawNightly) && rawNightly > 0 ? Math.round(rawNightly) : 25000;
    const baseTotal = nightlyRate * nights;
    const serviceCharge = Math.round(baseTotal * 0.1);
    const tax = Math.round(baseTotal * 0.025);
    const totalAmount = baseTotal + serviceCharge + tax;

    const year = new Date().getFullYear();
    const reference = `EVO-HTL-BK-${year}-${Math.floor(10000 + Math.random() * 90000)}`;

    return this.prisma.hotelBooking.create({
      data: {
        reference,
        hotelId: dto.hotelId,
        roomId: dto.roomId,
        touristId,
        checkIn: dto.checkIn,
        checkOut: dto.checkOut,
        nights,
        adults: dto.adults,
        children: dto.children ?? 0,
        mealPlan: dto.mealPlan,
        guestName: dto.guestName.trim(),
        guestEmail: dto.guestEmail.trim(),
        guestPhone: dto.guestPhone.trim(),
        specialRequests: clean(dto.specialRequests),
        nightlyRate,
        baseTotal,
        serviceCharge,
        tax,
        totalAmount,
        paymentStatus: dto.paymentStatus ?? 'PAY_AT_PROPERTY',
        status: 'PENDING',
      },
      include: {
        hotel: { select: { name: true, city: true, district: true } },
        room: { select: { name: true, roomType: true } },
      },
    });
  }

  async listTouristBookings(touristId: number) {
    return this.prisma.hotelBooking.findMany({
      where: { touristId },
      include: {
        hotel: { select: { hotelId: true, name: true, city: true, district: true, photos: { take: 1 } } },
        room: { select: { roomId: true, name: true, roomType: true } },
        review: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async cancelTouristBooking(touristId: number, bookingId: number) {
    const booking = await this.prisma.hotelBooking.findFirst({ where: { bookingId, touristId } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status !== 'PENDING' && booking.status !== 'CONFIRMED') {
      throw new BadRequestException('Only pending or confirmed bookings can be cancelled');
    }
    return this.prisma.hotelBooking.update({
      where: { bookingId },
      data: { status: 'CANCELLED' },
    });
  }

  async listRooms(providerId: number, hotelId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      include: {
        photos: { orderBy: { position: 'asc' }, take: 1 },
        rooms: { orderBy: { roomId: 'asc' } },
      },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const fallbackImage = hotel.photos[0]?.url ?? null;
    return {
      hotelId: hotel.hotelId,
      hotelName: hotel.name,
      fallbackImage,
      rooms: hotel.rooms,
    };
  }

  async createRoom(providerId: number, hotelId: number, dto: CreateHotelRoomDto) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    return this.prisma.hotelRoom.create({
      data: {
        hotelId,
        roomType: dto.roomType.trim(),
        name: dto.name.trim(),
        beds: (dto.beds ?? []) as unknown as Prisma.InputJsonValue,
        sizeSqm: dto.sizeSqm ?? null,
        bathrooms: dto.bathrooms ?? 1,
        quantity: dto.quantity ?? 1,
        maxGuests: dto.maxGuests ?? estimateMaxGuests(dto.beds),
        floor: dto.floor ?? null,
        amenities: dto.amenities ?? [],
        rates: (dto.rates ?? []) as unknown as Prisma.InputJsonValue,
        photos: [] as Prisma.InputJsonValue,
        status: dto.status ?? 'AVAILABLE',
      },
    });
  }

  async updateRoom(providerId: number, hotelId: number, roomId: number, dto: UpdateHotelRoomDto) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const existing = await this.prisma.hotelRoom.findFirst({ where: { roomId, hotelId } });
    if (!existing) throw new NotFoundException('Room not found');

    return this.prisma.hotelRoom.update({
      where: { roomId },
      data: {
        ...(dto.roomType !== undefined ? { roomType: dto.roomType.trim() } : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.beds !== undefined ? { beds: dto.beds as unknown as Prisma.InputJsonValue } : {}),
        ...(dto.sizeSqm !== undefined ? { sizeSqm: dto.sizeSqm } : {}),
        ...(dto.bathrooms !== undefined ? { bathrooms: dto.bathrooms } : {}),
        ...(dto.quantity !== undefined ? { quantity: dto.quantity } : {}),
        ...(dto.maxGuests !== undefined ? { maxGuests: dto.maxGuests } : {}),
        ...(dto.floor !== undefined ? { floor: dto.floor } : {}),
        ...(dto.amenities !== undefined ? { amenities: dto.amenities } : {}),
        ...(dto.rates !== undefined ? { rates: dto.rates as unknown as Prisma.InputJsonValue } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }

  async updateRoomStatus(providerId: number, hotelId: number, roomId: number, status: HotelRoomStatusType) {
    return this.updateRoom(providerId, hotelId, roomId, { status });
  }

  async deleteRoom(providerId: number, hotelId: number, roomId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const existing = await this.prisma.hotelRoom.findFirst({ where: { roomId, hotelId } });
    if (!existing) throw new NotFoundException('Room not found');

    const activeBookingCount = await this.prisma.hotelBooking.count({
      where: { roomId, status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] } },
    });
    if (activeBookingCount > 0) {
      throw new BadRequestException('Cannot delete a room that has active bookings');
    }

    await this.prisma.hotelRoom.delete({ where: { roomId } });
    return { deleted: true, roomId };
  }

  async getFacilitiesAndAmenities(providerId: number, hotelId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      include: {
        photos: { orderBy: { position: 'asc' }, take: 1 },
        facilities: { orderBy: { facilityId: 'asc' } },
      },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    return {
      hotelId: hotel.hotelId,
      hotelName: hotel.name,
      fallbackImage: hotel.photos[0]?.url ?? null,
      checkInTime: hotel.checkInTime,
      checkOutTime: hotel.checkOutTime,
      refundPolicyId: hotel.refundPolicyId,
      availableAmenities: (hotel.availableAmenities ?? {}) as Record<string, string[]>,
      facilities: hotel.facilities,
    };
  }

  async createFacility(providerId: number, hotelId: number, dto: CreateHotelFacilityDto) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    return this.prisma.hotelFacility.create({
      data: {
        hotelId,
        name: dto.name.trim(),
        category: dto.category.trim(),
        location: clean(dto.location),
        status: dto.status ?? 'ACTIVE',
        description: clean(dto.description),
        hours: clean(dto.hours) ?? '08:00 - 20:00',
        metricLabel: clean(dto.metricLabel) ?? 'Status',
        metricValue: clean(dto.metricValue) ?? 'Open to guests',
        occupancyPercent: dto.occupancyPercent ?? 0,
        maintenanceNotice: dto.status === 'MAINTENANCE' ? clean(dto.maintenanceNotice) : null,
        imageUrl: clean(dto.imageUrl),
      },
    });
  }

  async updateFacility(providerId: number, hotelId: number, facilityId: number, dto: UpdateHotelFacilityDto) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const existing = await this.prisma.hotelFacility.findFirst({ where: { facilityId, hotelId } });
    if (!existing) throw new NotFoundException('Facility not found');

    return this.prisma.hotelFacility.update({
      where: { facilityId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.category !== undefined ? { category: dto.category.trim() } : {}),
        ...(dto.location !== undefined ? { location: clean(dto.location) } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.description !== undefined ? { description: clean(dto.description) } : {}),
        ...(dto.hours !== undefined ? { hours: clean(dto.hours) } : {}),
        ...(dto.metricLabel !== undefined ? { metricLabel: clean(dto.metricLabel) } : {}),
        ...(dto.metricValue !== undefined ? { metricValue: clean(dto.metricValue) } : {}),
        ...(dto.occupancyPercent !== undefined ? { occupancyPercent: dto.occupancyPercent } : {}),
        ...(dto.maintenanceNotice !== undefined
          ? { maintenanceNotice: clean(dto.maintenanceNotice) }
          : dto.status === 'ACTIVE'
            ? { maintenanceNotice: null }
            : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: clean(dto.imageUrl) } : {}),
      },
    });
  }

  async deleteFacility(providerId: number, hotelId: number, facilityId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const existing = await this.prisma.hotelFacility.findFirst({ where: { facilityId, hotelId } });
    if (!existing) throw new NotFoundException('Facility not found');

    await this.prisma.hotelFacility.delete({ where: { facilityId } });
    return { deleted: true, facilityId };
  }

  async updateAmenitiesPolicy(providerId: number, hotelId: number, dto: UpdateHotelAmenitiesPolicyDto) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const updated = await this.prisma.hotel.update({
      where: { hotelId },
      data: {
        ...(dto.checkInTime !== undefined ? { checkInTime: dto.checkInTime.trim() } : {}),
        ...(dto.checkOutTime !== undefined ? { checkOutTime: dto.checkOutTime.trim() } : {}),
        ...(dto.refundPolicyId !== undefined ? { refundPolicyId: dto.refundPolicyId.trim() } : {}),
        ...(dto.availableAmenities !== undefined
          ? { availableAmenities: dto.availableAmenities as Prisma.InputJsonValue }
          : {}),
      },
      select: {
        hotelId: true,
        checkInTime: true,
        checkOutTime: true,
        refundPolicyId: true,
        availableAmenities: true,
      },
    });

    return updated;
  }

  async listPackages(providerId: number, hotelId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      include: {
        photos: { orderBy: { position: 'asc' }, take: 1 },
        packages: { orderBy: { packageId: 'asc' } },
      },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    return {
      hotelId: hotel.hotelId,
      hotelName: hotel.name,
      fallbackImage: hotel.photos[0]?.url ?? null,
      packages: hotel.packages,
    };
  }

  async createPackage(providerId: number, hotelId: number, dto: CreateHotelPackageDto) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    return this.prisma.hotelPackage.create({
      data: {
        hotelId,
        name: dto.name.trim(),
        duration: dto.duration.trim(),
        priceLkr: dto.priceLkr,
        priceUnit: clean(dto.priceUnit) ?? 'net / package',
        description: clean(dto.description),
        demandBadge: clean(dto.demandBadge),
        isBestSeller: Boolean(dto.isBestSeller),
        status: dto.status ?? 'ACTIVE',
        availableCount: clean(dto.availableCount),
        tags: dto.tags ?? [],
        imageUrl: clean(dto.imageUrl),
      },
    });
  }

  async updatePackage(providerId: number, hotelId: number, packageId: number, dto: UpdateHotelPackageDto) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const existing = await this.prisma.hotelPackage.findFirst({ where: { packageId, hotelId } });
    if (!existing) throw new NotFoundException('Package not found');

    return this.prisma.hotelPackage.update({
      where: { packageId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.duration !== undefined ? { duration: dto.duration.trim() } : {}),
        ...(dto.priceLkr !== undefined ? { priceLkr: dto.priceLkr } : {}),
        ...(dto.priceUnit !== undefined ? { priceUnit: clean(dto.priceUnit) ?? 'net / package' } : {}),
        ...(dto.description !== undefined ? { description: clean(dto.description) } : {}),
        ...(dto.demandBadge !== undefined ? { demandBadge: clean(dto.demandBadge) } : {}),
        ...(dto.isBestSeller !== undefined ? { isBestSeller: dto.isBestSeller } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.availableCount !== undefined ? { availableCount: clean(dto.availableCount) } : {}),
        ...(dto.tags !== undefined ? { tags: dto.tags } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: clean(dto.imageUrl) } : {}),
      },
    });
  }

  async deletePackage(providerId: number, hotelId: number, packageId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const existing = await this.prisma.hotelPackage.findFirst({ where: { packageId, hotelId } });
    if (!existing) throw new NotFoundException('Package not found');

    await this.prisma.hotelPackage.delete({ where: { packageId } });
    return { deleted: true, packageId };
  }

  async listReviews(providerId: number, hotelId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true, name: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const reviews = await this.prisma.hotelReview.findMany({
      where: { hotelId },
      include: {
        tourist: { select: { name: true, country: true } },
        booking: {
          select: {
            checkIn: true,
            checkOut: true,
            room: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const totalReviews = reviews.length;
    const averageRating = totalReviews
      ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1))
      : 0;
    const repliedCount = reviews.filter((r) => Boolean(r.reply)).length;
    const needsReplyCount = totalReviews - repliedCount;

    const starDistribution = [5, 4, 3, 2, 1].map((star) => {
      const count = reviews.filter((r) => r.rating === star).length;
      const percentage = totalReviews ? Math.round((count / totalReviews) * 100) : 0;
      return { star, count, percentage };
    });

    const categoryKeys = ['cleanliness', 'service', 'location', 'value'] as const;
    const categoryAverages: Record<string, number> = {};
    for (const key of categoryKeys) {
      const values = reviews
        .map((r) => (r.categoryScores as Record<string, unknown> | null)?.[key])
        .map((v) => Number(v))
        .filter((v) => Number.isFinite(v) && v > 0);
      categoryAverages[key] = values.length
        ? Number((values.reduce((s, v) => s + v, 0) / values.length).toFixed(1))
        : averageRating;
    }

    return {
      hotelId: hotel.hotelId,
      hotelName: hotel.name,
      summary: {
        averageRating,
        totalReviews,
        repliedCount,
        needsReplyCount,
        starDistribution,
        categoryAverages,
      },
      reviews: reviews.map((r) => ({
        reviewId: r.reviewId,
        bookingId: r.bookingId,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        categoryScores: (r.categoryScores ?? null) as Record<string, number> | null,
        guestName: r.tourist.name,
        guestCountry: r.tourist.country,
        roomName: r.booking.room.name,
        stayDate: `${r.booking.checkIn} – ${r.booking.checkOut}`,
        reply: r.reply,
        repliedAt: r.repliedAt,
        createdAt: r.createdAt,
      })),
    };
  }

  async replyToReview(providerId: number, hotelId: number, reviewId: number, reply: string) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const review = await this.prisma.hotelReview.findFirst({ where: { reviewId, hotelId } });
    if (!review) throw new NotFoundException('Review not found');

    return this.prisma.hotelReview.update({
      where: { reviewId },
      data: { reply: reply.trim(), repliedAt: new Date() },
    });
  }

  async createTouristReview(touristId: number, bookingId: number, dto: CreateHotelReviewDto) {
    const booking = await this.prisma.hotelBooking.findFirst({
      where: { bookingId, touristId },
      include: { review: true },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status !== 'COMPLETED') {
      throw new BadRequestException('You can only review a completed stay');
    }
    if (booking.review) {
      throw new BadRequestException('You have already reviewed this booking');
    }

    return this.prisma.hotelReview.create({
      data: {
        bookingId,
        hotelId: booking.hotelId,
        touristId,
        rating: dto.rating,
        title: clean(dto.title),
        comment: dto.comment.trim(),
        categoryScores: dto.categoryScores ? (dto.categoryScores as Prisma.InputJsonValue) : undefined,
      },
    });
  }

  async publicReviews(hotelId: number) {
    return this.prisma.hotelReview.findMany({
      where: { hotelId },
      include: {
        tourist: { select: { name: true, country: true } },
        booking: { select: { checkIn: true, checkOut: true, room: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getFinancials(providerId: number, hotelId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      include: {
        bookings: {
          include: { room: { select: { name: true, roomType: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const commissionRatePercent = 12;
    const billableStatuses = new Set(['CONFIRMED', 'CHECKED_IN', 'COMPLETED']);
    const billable = hotel.bookings.filter((b) => billableStatuses.has(b.status));

    const grossRevenueLkr = billable.reduce((s, b) => s + b.totalAmount, 0);
    const platformCommissionLkr = Math.round(grossRevenueLkr * (commissionRatePercent / 100));
    const netRevenueLkr = grossRevenueLkr - platformCommissionLkr;

    const paidGross = billable
      .filter((b) => b.paymentStatus === 'PAID')
      .reduce((s, b) => s + b.totalAmount, 0);
    const paidNetLkr = Math.round(paidGross * (1 - commissionRatePercent / 100));
    const pendingNetLkr = Math.max(0, netRevenueLkr - paidNetLkr);

    const monthMap = new Map<string, { month: string; grossLkr: number; netLkr: number; bookings: number }>();
    for (const b of billable) {
      const month = b.createdAt.toISOString().slice(0, 7);
      const entry = monthMap.get(month) ?? { month, grossLkr: 0, netLkr: 0, bookings: 0 };
      entry.grossLkr += b.totalAmount;
      entry.netLkr += Math.round(b.totalAmount * (1 - commissionRatePercent / 100));
      entry.bookings += 1;
      monthMap.set(month, entry);
    }

    return {
      hotelId: hotel.hotelId,
      hotelName: hotel.name,
      summary: {
        grossRevenueLkr,
        commissionRatePercent,
        platformCommissionLkr,
        netRevenueLkr,
        paidNetLkr,
        pendingNetLkr,
        billableBookingsCount: billable.length,
      },
      bankAccount: {
        bankTransfer: hotel.bankTransfer,
        bankName: hotel.bankName,
        branchName: hotel.branchName,
        accountHolder: hotel.accountHolder,
        accountNumberMasked: maskAccount(hotel.accountNumber),
        swiftCode: hotel.swiftCode,
      },
      monthlyBreakdown: Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
      transactions: billable.map((b) => {
        const commission = Math.round(b.totalAmount * (commissionRatePercent / 100));
        return {
          bookingId: b.bookingId,
          reference: b.reference,
          guestName: b.guestName,
          roomName: b.room.name,
          checkIn: b.checkIn,
          checkOut: b.checkOut,
          grossAmountLkr: b.totalAmount,
          commissionLkr: commission,
          netPayoutLkr: b.totalAmount - commission,
          status: b.status,
          paymentStatus: b.paymentStatus,
          createdAt: b.createdAt,
        };
      }),
    };
  }

  async updateSettings(providerId: number, hotelId: number, dto: UpdateHotelSettingsDto) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, providerId },
      select: { hotelId: true },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const updated = await this.prisma.hotel.update({
      where: { hotelId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.propertyType !== undefined ? { propertyType: clean(dto.propertyType) } : {}),
        ...(dto.starRating !== undefined ? { starRating: dto.starRating > 0 ? dto.starRating : null } : {}),
        ...(dto.description !== undefined ? { description: clean(dto.description) } : {}),
        ...(dto.highlights !== undefined ? { highlights: dto.highlights } : {}),
        ...(dto.addressLine1 !== undefined ? { addressLine1: dto.addressLine1.trim() } : {}),
        ...(dto.addressLine2 !== undefined ? { addressLine2: clean(dto.addressLine2) } : {}),
        ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
        ...(dto.district !== undefined ? { district: dto.district.trim() } : {}),
        ...(dto.province !== undefined ? { province: dto.province.trim() } : {}),
        ...(dto.postalCode !== undefined ? { postalCode: clean(dto.postalCode) } : {}),
        ...(dto.ownerPhone !== undefined ? { ownerPhone: dto.ownerPhone.trim() } : {}),
        ...(dto.ownerEmail !== undefined ? { ownerEmail: clean(dto.ownerEmail) } : {}),
        ...(dto.checkInTime !== undefined ? { checkInTime: dto.checkInTime.trim() } : {}),
        ...(dto.checkOutTime !== undefined ? { checkOutTime: dto.checkOutTime.trim() } : {}),
        ...(dto.refundPolicyId !== undefined ? { refundPolicyId: dto.refundPolicyId.trim() } : {}),
        ...(dto.accountHolder !== undefined ? { accountHolder: clean(dto.accountHolder) } : {}),
        ...(dto.bankName !== undefined ? { bankName: clean(dto.bankName) } : {}),
        ...(dto.branchName !== undefined ? { branchName: clean(dto.branchName) } : {}),
        ...(dto.accountNumber !== undefined && !dto.accountNumber.includes('*')
          ? { accountNumber: clean(dto.accountNumber) }
          : {}),
        ...(dto.swiftCode !== undefined ? { swiftCode: clean(dto.swiftCode) } : {}),
      },
    });

    return this.toOwnerView(updated);
  }

  async listPublic(filters?: { district?: string; category?: string; search?: string }) {
    const where: Prisma.HotelWhereInput = { status: 'ACTIVE' };
    if (filters?.district) {
      where.district = { equals: filters.district, mode: 'insensitive' };
    }
    if (filters?.category) {
      where.category = { equals: filters.category, mode: 'insensitive' };
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { city: { contains: q, mode: 'insensitive' } },
        { district: { contains: q, mode: 'insensitive' } },
        { province: { contains: q, mode: 'insensitive' } },
      ];
    }

    const hotels = await this.prisma.hotel.findMany({
      where,
      include: {
        photos: { orderBy: { position: 'asc' } },
        rooms: { orderBy: { roomId: 'asc' } },
        reviews: { select: { rating: true } },
      },
      orderBy: { submittedAt: 'desc' },
    });

    return hotels.map((hotel) => this.toPublicSummary(hotel));
  }

  async getPublic(hotelId: number) {
    const hotel = await this.prisma.hotel.findFirst({
      where: { hotelId, status: 'ACTIVE' },
      include: {
        photos: { orderBy: { position: 'asc' } },
        rooms: { orderBy: { roomId: 'asc' } },
        facilities: { orderBy: { facilityId: 'asc' } },
        packages: { where: { status: { not: 'DRAFT' } }, orderBy: { packageId: 'asc' } },
        reviews: {
          include: { tourist: { select: { name: true, country: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!hotel) throw new NotFoundException('Hotel not found');

    const reviewCount = hotel.reviews.length;
    const rating = reviewCount
      ? Number((hotel.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
      : 0;

    return {
      hotelId: hotel.hotelId,
      reference: hotel.reference,
      name: hotel.name,
      category: hotel.category,
      propertyType: hotel.propertyType,
      starRating: hotel.starRating,
      description: hotel.description,
      highlights: hotel.highlights,
      location: `${hotel.city}, ${hotel.district}`,
      province: hotel.province,
      district: hotel.district,
      city: hotel.city,
      addressLine1: hotel.addressLine1,
      latitude: hotel.latitude,
      longitude: hotel.longitude,
      checkInTime: hotel.checkInTime,
      checkOutTime: hotel.checkOutTime,
      refundPolicyId: hotel.refundPolicyId,
      availableAmenities: hotel.availableAmenities,
      phone: hotel.ownerPhone,
      email: hotel.ownerEmail,
      rating,
      reviewCount,
      photos: hotel.photos,
      rooms: hotel.rooms,
      facilities: hotel.facilities,
      packages: hotel.packages,
      reviews: hotel.reviews,
    };
  }

  private toOwnerView<T extends { accountNumber: string | null }>(hotel: T) {
    return {
      ...hotel,
      accountNumber: maskAccount(hotel.accountNumber),
    };
  }

  private toPublicSummary(
    hotel: Prisma.HotelGetPayload<{
      include: { photos: true; rooms: true; reviews: { select: { rating: true } } };
    }>,
  ) {
    const reviewCount = hotel.reviews.length;
    const rating = reviewCount
      ? Number((hotel.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
      : 0;
    const cover = hotel.photos.find((p) => p.isCover) ?? hotel.photos[0];
    const allPrices: number[] = [];
    for (const room of hotel.rooms) {
      const rates = (Array.isArray(room.rates) ? room.rates : []) as {
        prices?: Record<string, string | number>;
      }[];
      for (const r of rates) {
        for (const v of Object.values(r.prices ?? {})) {
          const n = Number(v);
          if (Number.isFinite(n) && n > 0) allPrices.push(n);
        }
      }
    }
    const minPriceLkr = allPrices.length ? Math.min(...allPrices) : 35000;

    return {
      hotelId: hotel.hotelId,
      reference: hotel.reference,
      name: hotel.name,
      category: hotel.category,
      propertyType: hotel.propertyType,
      starRating: hotel.starRating,
      description: hotel.description,
      location: `${hotel.city}, ${hotel.district}`,
      province: hotel.province,
      district: hotel.district,
      city: hotel.city,
      coverImage: cover?.url ?? null,
      images: hotel.photos.map((p) => p.url),
      availableAmenities: hotel.availableAmenities,
      rating,
      reviewCount,
      roomCount: hotel.rooms.length,
      minPriceLkr,
    };
  }

  private async uploadHotelPhotos(files: Express.Multer.File[], tags: string[]) {
    const uploaded: {
      url: string;
      publicId: string | null;
      tag: string | null;
      originalName: string;
      mimeType: string;
      size: number;
      isCover: boolean;
      position: number;
    }[] = [];

    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      let url: string;
      let publicId: string | null = null;

      if (hasCloudinaryConfig()) {
        const result = await this.cloudinary.uploadLocationImage(file.buffer);
        url = result.url;
        publicId = result.publicId;
      } else {
        const relativePath = await this.storage.save(file, `${PUBLIC_FOLDER}/hotels`);
        url = this.storage.publicUrl(relativePath) ?? relativePath;
      }

      uploaded.push({
        url,
        publicId,
        tag: clean(tags[index]),
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        isCover: index === 0,
        position: index,
      });
    }

    return uploaded;
  }

  private async generateReference(): Promise<string> {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 5; attempt++) {
      const digits = Math.floor(10000 + Math.random() * 90000);
      const ref = `EVO-HTL-${year}-${digits}`;
      const existing = await this.prisma.hotel.findUnique({ where: { reference: ref }, select: { hotelId: true } });
      if (!existing) return ref;
    }
    return `EVO-HTL-${year}-${Date.now().toString().slice(-6)}`;
  }

  private async parseAndValidate(rawData: string): Promise<HotelInputDto> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      throw new BadRequestException('Invalid JSON payload in "data" field');
    }

    const dto = plainToInstance(HotelInputDto, parsed);
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: false });
    if (errors.length > 0) {
      const messages = errors.flatMap((err) => Object.values(err.constraints ?? {}));
      throw new BadRequestException(messages.length ? messages : 'Invalid hotel registration data');
    }
    return dto;
  }
}

