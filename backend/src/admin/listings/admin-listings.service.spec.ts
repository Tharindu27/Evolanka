import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MailService } from '../../mail/mail.service';
import { ProviderDocumentsService } from '../../media/provider-documents.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminListingsService } from './admin-listings.service';

const rental = (status: string) => ({
  rentalId: 3,
  reference: 'EVO-RT-2026-00003',
  companyName: 'Lanka Wheels',
  city: 'Galle',
  district: 'Galle',
  province: 'Southern',
  address: '12 Beach Rd',
  status,
  rejectionReason: null,
  submittedAt: new Date('2026-04-01'),
  reviewedAt: null,
  email: 'rent@example.com',
  fullName: 'Kamal Silva',
  mobile: '0771234567',
  documents: [],
  provider: { providerId: 9, name: 'Kamal', email: 'kamal@example.com' },
});

async function setup(status: string) {
  const prisma = {
    rentalService: { findUnique: jest.fn().mockResolvedValue(rental(status)), update: jest.fn() },
  };
  const mail = { sendListingDecision: jest.fn().mockResolvedValue(true) };
  const module = await Test.createTestingModule({
    providers: [
      AdminListingsService,
      { provide: PrismaService, useValue: prisma },
      { provide: MailService, useValue: mail },
      { provide: ProviderDocumentsService, useValue: {} },
    ],
  }).compile();
  return { service: module.get(AdminListingsService), prisma, mail };
}

describe('AdminListingsService.decide', () => {
  it('approves a pending rental, clears any reason and emails the provider', async () => {
    const { service, prisma, mail } = await setup('PENDING');

    const result = await service.decide('RENTAL', 3, 'approve');

    expect(prisma.rentalService.update).toHaveBeenCalledWith({
      where: { rentalId: 3 },
      data: expect.objectContaining({ status: 'ACTIVE', rejectionReason: null }),
    });
    expect(mail.sendListingDecision).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'kamal@example.com', decision: 'approved', listingKind: 'rental service', listingName: 'Lanka Wheels' }),
    );
    expect(result.emailSent).toBe(true);
  });

  it('needs a reason to reject', async () => {
    const { service, prisma } = await setup('PENDING');
    await expect(service.decide('RENTAL', 3, 'reject', '  ')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.rentalService.update).not.toHaveBeenCalled();
  });

  it('refuses an action that does not fit the current status', async () => {
    const { service, prisma } = await setup('ACTIVE');
    await expect(service.decide('RENTAL', 3, 'reject', 'Missing documents')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.rentalService.update).not.toHaveBeenCalled();
  });

  it('suspends an active listing with the reason saved', async () => {
    const { service, prisma } = await setup('ACTIVE');
    await service.decide('RENTAL', 3, 'suspend', 'Customer complaints');
    expect(prisma.rentalService.update).toHaveBeenCalledWith({
      where: { rentalId: 3 },
      data: expect.objectContaining({ status: 'SUSPENDED', rejectionReason: 'Customer complaints' }),
    });
  });

  it('404s for a listing that does not exist', async () => {
    const { service, prisma } = await setup('PENDING');
    prisma.rentalService.findUnique.mockResolvedValue(null);
    await expect(service.decide('RENTAL', 99, 'approve')).rejects.toBeInstanceOf(NotFoundException);
  });
});
