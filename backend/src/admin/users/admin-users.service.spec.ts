import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminUsersService } from './admin-users.service';

describe('AdminUsersService.setStatus', () => {
  const admin = { id: 1, name: 'Nimal', email: 'n@e.com', role: 'SUPER_ADMIN' as const, isDefaultAccount: false };
  const row = {
    email: 'a@e.com',
    name: 'Amaya',
    mobileNumber: '',
    country: 'Sri Lanka',
    profilePicture: null,
    createdAt: new Date('2026-01-01'),
    accountStatus: 'BANNED',
    accountStatusReason: 'Fraud',
    accountStatusAt: new Date(),
    socialSuspendedUntil: null,
    _count: { locations: 2, posts: 5 },
  };
  const prisma = {
    tourist: { updateMany: jest.fn(), findUnique: jest.fn() },
    provider: { updateMany: jest.fn(), findUnique: jest.fn() },
  };
  let service: AdminUsersService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({ providers: [AdminUsersService, { provide: PrismaService, useValue: prisma }] }).compile();
    service = module.get(AdminUsersService);
  });

  it('bans a tourist with a reason and returns the updated summary', async () => {
    prisma.tourist.updateMany.mockResolvedValue({ count: 1 });
    prisma.tourist.findUnique.mockResolvedValue(row);

    const result = await service.setStatus(admin, 'tourist', 7, 'BANNED', '  Fraud  ');

    expect(prisma.tourist.updateMany).toHaveBeenCalledWith({
      where: { touristId: 7 },
      data: expect.objectContaining({ accountStatus: 'BANNED', accountStatusReason: 'Fraud' }),
    });
    expect(result.account).toMatchObject({ id: 7, status: 'BANNED', locationCount: 2, postCount: 5, mobileNumber: null });
  });

  it('requires a reason to restrict or ban', async () => {
    await expect(service.setStatus(admin, 'provider', 3, 'RESTRICTED', '   ')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.provider.updateMany).not.toHaveBeenCalled();
  });

  it('clears the reason when reactivating', async () => {
    prisma.provider.updateMany.mockResolvedValue({ count: 1 });
    prisma.provider.findUnique.mockResolvedValue({ ...row, accountStatus: 'ACTIVE', accountStatusReason: null });

    await service.setStatus(admin, 'provider', 3, 'ACTIVE');

    expect(prisma.provider.updateMany).toHaveBeenCalledWith({
      where: { providerId: 3 },
      data: expect.objectContaining({ accountStatus: 'ACTIVE', accountStatusReason: null }),
    });
  });

  it('reports a missing account', async () => {
    prisma.tourist.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.setStatus(admin, 'tourist', 99, 'ACTIVE')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('AdminUsersService.providerListings', () => {
  it('reports every category, with hotels and taxis marked as not connected yet', async () => {
    const prisma = {
      provider: {
        findUnique: jest.fn().mockResolvedValue({
          email: 'p@e.com',
          name: 'Lanka Wheels',
          mobileNumber: '0771234567',
          country: null,
          profilePicture: null,
          createdAt: new Date('2026-02-01'),
          accountStatus: 'ACTIVE',
          accountStatusReason: null,
          accountStatusAt: null,
          socialSuspendedUntil: null,
          _count: { locations: 0, posts: 0 },
        }),
      },
      tourGuide: {
        findMany: jest.fn().mockResolvedValue([
          {
            tourGuideId: 7,
            reference: 'EVO-TG-2026-00007',
            fullName: 'Nimal Perera',
            primaryRegion: 'Kandy',
            district: 'Kandy',
            pricePerDay: 12000,
            status: 'PENDING',
            submittedAt: new Date('2026-03-01'),
            languages: ['English', 'Sinhala'],
            yearsExperience: 5,
            sltdaRegistered: true,
            documents: [{ url: 'https://res.cloudinary.com/demo/image/upload/v1/photo.jpg' }],
          },
        ]),
      },
      rentalService: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const module = await Test.createTestingModule({ providers: [AdminUsersService, { provide: PrismaService, useValue: prisma }] }).compile();

    const result = await module.get(AdminUsersService).providerListings(4);

    expect(result.provider).toMatchObject({ id: 4, name: 'Lanka Wheels' });
    expect(result.categories.map((item) => item.category)).toEqual(['HOTEL', 'TOUR_GUIDE', 'RENTAL', 'TAXI']);
    expect(result.categories).toEqual([
      { category: 'HOTEL', connected: false, count: 0 },
      { category: 'TOUR_GUIDE', connected: true, count: 1 },
      { category: 'RENTAL', connected: true, count: 0 },
      { category: 'TAXI', connected: false, count: 0 },
    ]);
    expect(prisma.tourGuide.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { providerId: 4 } }));
    expect(result.listings).toEqual([
      expect.objectContaining({ id: 'TOUR_GUIDE-7', title: 'Nimal Perera', status: 'Pending', price: 'LKR 12,000 / day' }),
    ]);
  });

  it('404s for a provider that does not exist', async () => {
    const prisma = { provider: { findUnique: jest.fn().mockResolvedValue(null) } };
    const module = await Test.createTestingModule({ providers: [AdminUsersService, { provide: PrismaService, useValue: prisma }] }).compile();

    await expect(module.get(AdminUsersService).providerListings(99)).rejects.toBeInstanceOf(NotFoundException);
  });
});
