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
});

