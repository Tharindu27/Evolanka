import { BadRequestException, NotFoundException } from '@nestjs/common';
import { HotelsService } from './hotels.service';

describe('HotelsService', () => {
  const prisma = {
    provider: { findUnique: jest.fn() },
    hotel: {
      findUnique: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    hotelRoom: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    hotelFacility: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    hotelPackage: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    hotelBooking: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    hotelReview: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const storage = {
    save: jest.fn(),
    publicUrl: jest.fn(),
  };

  const cloudinary = {
    uploadLocationImage: jest.fn(),
  };

  let service: HotelsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new HotelsService(prisma as any, storage as any, cloudinary as any);
  });

  const validPayload = {
    category: 'hotel',
    propertyType: 'Luxury Resort',
    name: 'Ceylon Sunset Resort',
    isChain: false,
    starRating: 5,
    province: 'Southern',
    district: 'Galle',
    city: 'Galle',
    addressLine1: '120 Fort Rampart Road',
    checkInTime: '14:00',
    checkOutTime: '12:00',
    refundPolicyId: 'refund-2-days',
    availableAmenities: { room: ['Free Wi-Fi', 'Air Conditioning'] },
    ownerFirstName: 'Anuja',
    ownerLastName: 'Isuranga',
    ownerPhone: '+94 77 123 4567',
    bankTransfer: true,
    accountHolder: 'Anuja Isuranga',
    bankName: 'Sampath Bank',
    branchName: 'Colombo Main',
    accountNumber: '1234567890',
    rooms: [
      {
        roomType: 'Deluxe Room',
        name: 'Ocean View Deluxe',
        beds: [{ type: 'King bed', count: 1 }],
        sizeSqm: 42,
        bathrooms: 1,
        quantity: 4,
        rates: [{ adults: 2, prices: { roomOnly: '45000', bedBreakfast: '52000' } }],
      },
    ],
  };

  it('rejects invalid JSON payload', async () => {
    await expect(service.submit(1, '{bad-json', [])).rejects.toThrow(BadRequestException);
  });

  it('rejects missing required fields', async () => {
    await expect(service.submit(1, JSON.stringify({ category: 'hotel' }), [])).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when provider does not exist', async () => {
    prisma.provider.findUnique.mockResolvedValue(null);
    await expect(service.submit(999, JSON.stringify(validPayload), [])).rejects.toThrow(NotFoundException);
  });

  it('creates a hotel with local storage fallback and masks bank account number', async () => {
    prisma.provider.findUnique.mockResolvedValue({ providerId: 1, email: 'anuja@gmail.com' });
    prisma.hotel.findUnique.mockResolvedValue(null);
    storage.save.mockResolvedValue('public/hotels/photo-1.jpg');
    storage.publicUrl.mockReturnValue('http://localhost:4000/uploads/hotels/photo-1.jpg');
    prisma.hotel.create.mockImplementation(({ data }) =>
      Promise.resolve({
        hotelId: 10,
        ...data,
        photos: [{ photoId: 1, url: 'http://localhost:4000/uploads/hotels/photo-1.jpg', isCover: true }],
        rooms: [{ roomId: 1, name: 'Ocean View Deluxe' }],
      }),
    );

    const mockFile = {
      originalname: 'exterior.jpg',
      mimetype: 'image/jpeg',
      size: 12345,
      buffer: Buffer.from('fake-img'),
    } as Express.Multer.File;

    const result = await service.submit(1, JSON.stringify(validPayload), [mockFile]);

    expect(storage.save).toHaveBeenCalledTimes(1);
    expect(prisma.hotel.create).toHaveBeenCalledTimes(1);
    expect(result.hotelId).toBe(10);
    expect(result.reference).toMatch(/^EVO-HTL-\d{4}-\d{5}$/);
    expect(result.accountNumber).toBe('******7890');
  });

  it('computes overview KPIs, room occupancy, and masked payout details', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    prisma.hotel.findFirst.mockResolvedValue({
      hotelId: 10,
      reference: 'EVO-HTL-2026-12345',
      name: 'Ceylon Sunset Resort',
      status: 'PENDING',
      category: 'hotel',
      propertyType: 'Luxury Resort',
      city: 'Galle',
      province: 'Southern',
      district: 'Galle',
      ownerFirstName: 'Anuja',
      ownerLastName: 'Isuranga',
      bankName: 'BOC',
      accountNumber: '123456',
      rooms: [
        { roomId: 1, name: 'Deluxe Room', roomType: 'Deluxe Room', quantity: 4, status: 'AVAILABLE' },
      ],
      bookings: [
        {
          bookingId: 100,
          reference: 'EVO-HTL-BK-1',
          roomId: 1,
          guestName: 'Kavinda',
          guestEmail: 'k@example.com',
          room: { roomId: 1, name: 'Deluxe Room', roomType: 'Deluxe Room' },
          checkIn: today,
          checkOut: tomorrow,
          nights: 1,
          status: 'CONFIRMED',
          totalAmount: 50000,
          paymentStatus: 'PAID',
          createdAt: new Date(),
        },
      ],
      reviews: [],
    });

    const overview = await service.getOverview(1, 10);

    expect(overview.hotel.name).toBe('Ceylon Sunset Resort');
    expect(overview.kpis.totalUnits).toBe(4);
    expect(overview.kpis.occupiedUnits).toBe(1);
    expect(overview.kpis.occupancyPercent).toBe(25);
    expect(overview.kpis.activeBookings).toBe(1);
    expect(overview.kpis.monthlyNetRevenueLkr).toBe(44000);
    expect(overview.payout.bankName).toBe('BOC');
    expect(overview.payout.accountNumberMasked).toBe('**3456');
    expect(overview.roomOccupancy[0].percentage).toBe(25);
  });

  it('creates a room and blocks deleting a room with active bookings', async () => {
    prisma.hotel.findFirst.mockResolvedValue({ hotelId: 10 });
    prisma.hotelRoom.create.mockResolvedValue({ roomId: 55, hotelId: 10, name: 'Sea Suite', status: 'AVAILABLE' });

    const created = await service.createRoom(1, 10, {
      roomType: 'Suite',
      name: 'Sea Suite',
      quantity: 2,
      bathrooms: 1,
    });
    expect(created.roomId).toBe(55);

    prisma.hotelRoom.findFirst.mockResolvedValue({ roomId: 55, hotelId: 10 });
    prisma.hotelBooking.count.mockResolvedValue(1);
    await expect(service.deleteRoom(1, 10, 55)).rejects.toThrow(BadRequestException);

    prisma.hotelBooking.count.mockResolvedValue(0);
    prisma.hotelRoom.delete.mockResolvedValue({ roomId: 55 });
    const deleted = await service.deleteRoom(1, 10, 55);
    expect(deleted).toEqual({ deleted: true, roomId: 55 });
  });

  it('creates, updates, deletes a facility and updates amenities/policy', async () => {
    prisma.hotel.findFirst.mockResolvedValue({ hotelId: 10 });
    prisma.hotelFacility.create.mockResolvedValue({
      facilityId: 7,
      hotelId: 10,
      name: 'Infinity Pool',
      category: 'Pool',
      status: 'ACTIVE',
    });

    const fac = await service.createFacility(1, 10, { name: 'Infinity Pool', category: 'Pool' });
    expect(fac.facilityId).toBe(7);

    prisma.hotelFacility.findFirst.mockResolvedValue({ facilityId: 7, hotelId: 10 });
    prisma.hotelFacility.update.mockResolvedValue({
      facilityId: 7,
      status: 'MAINTENANCE',
      maintenanceNotice: 'Cleaning',
    });
    const updated = await service.updateFacility(1, 10, 7, {
      status: 'MAINTENANCE',
      maintenanceNotice: 'Cleaning',
    });
    expect(updated.status).toBe('MAINTENANCE');

    prisma.hotelFacility.delete.mockResolvedValue({ facilityId: 7 });
    const removed = await service.deleteFacility(1, 10, 7);
    expect(removed).toEqual({ deleted: true, facilityId: 7 });

    prisma.hotel.update.mockResolvedValue({
      hotelId: 10,
      checkInTime: '15:00',
      checkOutTime: '11:00',
      refundPolicyId: 'refund-1-day',
      availableAmenities: { room: ['Free Wi-Fi'] },
    });
    const policy = await service.updateAmenitiesPolicy(1, 10, {
      checkInTime: '15:00',
      checkOutTime: '11:00',
      refundPolicyId: 'refund-1-day',
      availableAmenities: { room: ['Free Wi-Fi'] },
    });
    expect(policy.checkInTime).toBe('15:00');
  });

  it('creates, updates, and deletes a hotel package', async () => {
    prisma.hotel.findFirst.mockResolvedValue({ hotelId: 10 });
    prisma.hotelPackage.create.mockResolvedValue({
      packageId: 3,
      hotelId: 10,
      name: 'Honeymoon Escape',
      duration: '3 Nights',
      priceLkr: 250000,
      status: 'ACTIVE',
    });

    const created = await service.createPackage(1, 10, {
      name: 'Honeymoon Escape',
      duration: '3 Nights',
      priceLkr: 250000,
    });
    expect(created.packageId).toBe(3);

    prisma.hotelPackage.findFirst.mockResolvedValue({ packageId: 3, hotelId: 10 });
    prisma.hotelPackage.update.mockResolvedValue({ packageId: 3, status: 'SEASONAL' });
    const updated = await service.updatePackage(1, 10, 3, { status: 'SEASONAL' });
    expect(updated.status).toBe('SEASONAL');

    prisma.hotelPackage.delete.mockResolvedValue({ packageId: 3 });
    const removed = await service.deletePackage(1, 10, 3);
    expect(removed).toEqual({ deleted: true, packageId: 3 });
  });

  it('creates a tourist hotel booking with LKR breakdown and updates booking status', async () => {
    prisma.hotel.findFirst.mockResolvedValue({ hotelId: 10 });
    prisma.hotelRoom.findFirst.mockResolvedValue({
      roomId: 1,
      hotelId: 10,
      name: 'Deluxe Suite',
      maxGuests: 3,
      rates: [{ adults: 2, prices: { bedBreakfast: '50000' } }],
    });
    prisma.hotelBooking.create.mockImplementation(({ data }) =>
      Promise.resolve({ bookingId: 42, ...data }),
    );

    const created = await service.createTouristBooking(5, {
      hotelId: 10,
      roomId: 1,
      checkIn: '2026-12-20',
      checkOut: '2026-12-22',
      adults: 2,
      mealPlan: 'bedBreakfast',
      guestName: 'Kavinda Fernando',
      guestEmail: 'kavinda@example.com',
      guestPhone: '+94 77 456 7890',
    });

    expect(created.nights).toBe(2);
    expect(created.baseTotal).toBe(100000);
    expect(created.serviceCharge).toBe(10000);
    expect(created.tax).toBe(2500);
    expect(created.totalAmount).toBe(112500);

    prisma.hotelBooking.findFirst.mockResolvedValue({ bookingId: 42, hotelId: 10 });
    prisma.hotelBooking.update.mockResolvedValue({
      bookingId: 42,
      status: 'CHECKED_IN',
      paymentStatus: 'PAID',
    });
    const updated = await service.updateBookingStatus(1, 10, 42, {
      status: 'CHECKED_IN',
      paymentStatus: 'PAID',
    });
    expect(updated.status).toBe('CHECKED_IN');
    expect(updated.paymentStatus).toBe('PAID');
  });

  it('allows tourist review only for completed stays and lets provider reply', async () => {
    prisma.hotelBooking.findFirst.mockResolvedValue({
      bookingId: 42,
      hotelId: 10,
      touristId: 5,
      status: 'CONFIRMED',
      review: null,
    });
    await expect(
      service.createTouristReview(5, 42, { rating: 5, comment: 'Great stay!' }),
    ).rejects.toThrow(BadRequestException);

    prisma.hotelBooking.findFirst.mockResolvedValue({
      bookingId: 42,
      hotelId: 10,
      touristId: 5,
      status: 'COMPLETED',
      review: null,
    });
    prisma.hotelReview.create.mockResolvedValue({ reviewId: 9, bookingId: 42, rating: 5 });
    const rev = await service.createTouristReview(5, 42, { rating: 5, comment: 'Great stay!' });
    expect(rev.reviewId).toBe(9);

    prisma.hotel.findFirst.mockResolvedValue({ hotelId: 10 });
    prisma.hotelReview.findFirst.mockResolvedValue({ reviewId: 9, hotelId: 10 });
    prisma.hotelReview.update.mockResolvedValue({ reviewId: 9, reply: 'Thank you!' });
    const replied = await service.replyToReview(1, 10, 9, 'Thank you!');
    expect(replied.reply).toBe('Thank you!');
  });
});

