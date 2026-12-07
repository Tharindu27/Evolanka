import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { RentalServiceStatus, type RentalService, type RentalServiceDocument } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDocumentsService } from '../media/provider-documents.service';
import { RentalInputDto } from './dto/rental.dto';
import { RentalBookingsService } from './rental-bookings.service';

export const DOCUMENT_TYPES = ['logo', 'registration'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export type RentalFiles = Partial<Record<DocumentType, Express.Multer.File[]>>;

const FOLDER = 'rental-documents';
const LOGO_MAX_BYTES = 5 * 1024 * 1024;
type RentalWithDocuments = RentalService & { documents: RentalServiceDocument[] };

const clean = (value?: string | null) => value?.trim() || null;
const maskAccount = (accountNumber: string) => `${'*'.repeat(Math.max(accountNumber.length - 4, 0))}${accountNumber.slice(-4)}`;

@Injectable()
export class RentalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: ProviderDocumentsService,
    private readonly bookings: RentalBookingsService,
  ) {}

  // Registers a new rental service, or resubmits one of the provider's own when rentalId is given.
  async submit(providerId: number, raw: string, files: RentalFiles, rentalId?: number) {
    const input = await this.parseInput(raw);
    this.assertFiles(files);

    const provider = await this.prisma.provider.findUnique({ where: { providerId }, select: { providerId: true } });
    if (!provider) throw new ForbiddenException('This account no longer exists');

    const fields = {
      fullName: input.fullName.trim(),
      nicOrBr: clean(input.nicOrBr),
      email: input.email.trim().toLowerCase(),
      mobile: input.mobile.trim(),
      whatsapp: clean(input.whatsapp),
      companyName: input.companyName.trim(),
      directorDetails: clean(input.directorDetails),
      companyAddress: clean(input.companyAddress),
      address: input.address.trim(),
      province: input.province.trim(),
      district: input.district.trim(),
      city: input.city.trim(),
      emergencyName: clean(input.emergencyName),
      emergencyPhone: clean(input.emergencyPhone),
      bankName: clean(input.bankName),
      bankBranch: clean(input.bankBranch),
      accountHolder: clean(input.accountHolder),
      accountNumber: clean(input.accountNumber),
      sltdaRegNumber: clean(input.sltdaRegNumber),
    };

    const initialStatus =
      process.env.TOUR_GUIDE_AUTO_APPROVE === 'true' ? RentalServiceStatus.ACTIVE : RentalServiceStatus.PENDING;
    const existing = rentalId
      ? await this.prisma.rentalService.findFirst({ where: { rentalId, providerId }, select: { rentalId: true, status: true } })
      : null;
    if (rentalId && !existing) throw new NotFoundException('Rental service not found');
    if (existing?.status === RentalServiceStatus.SUSPENDED) throw new ForbiddenException('This rental listing is suspended');

    let rental: RentalService;
    if (existing) {
      // Editing an already live or pending profile keeps its status; a rejected one goes back for review.
      const status = existing.status === RentalServiceStatus.REJECTED ? initialStatus : existing.status;
      rental = await this.prisma.rentalService.update({
        where: { rentalId: existing.rentalId },
        data: { ...fields, status, rejectionReason: null },
      });
    } else {
      rental = await this.prisma.$transaction(async (tx) => {
        const created = await tx.rentalService.create({
          data: { ...fields, providerId, reference: `pending-${randomUUID()}`, status: initialStatus },
        });
        const reference = `EVO-RT-${new Date().getFullYear()}-${String(created.rentalId).padStart(5, '0')}`;
        return tx.rentalService.update({ where: { rentalId: created.rentalId }, data: { reference } });
      });
    }

    await this.saveDocuments(rental.rentalId, files);
    return this.ownerView(await this.load(providerId, rental.rentalId));
  }

  async listMine(providerId: number) {
    const rentals = await this.prisma.rentalService.findMany({
      where: { providerId },
      include: { documents: true },
      orderBy: { submittedAt: 'asc' },
    });
    return rentals.map((rental) => this.ownerView(rental));
  }

  async getMine(providerId: number, rentalId: number) {
    return this.ownerView(await this.load(providerId, rentalId));
  }

  async listPublic() {
    const rentals = await this.prisma.rentalService.findMany({
      where: { status: RentalServiceStatus.ACTIVE },
      include: { documents: { where: { type: 'logo' } } },
      orderBy: { submittedAt: 'desc' },
    });
    const ratings = await this.bookings.ratings(rentals.map((rental) => rental.rentalId));
    return rentals.map((rental) => this.publicView(rental, ratings.get(rental.rentalId)));
  }

  async getPublic(id: number) {
    const rental = await this.prisma.rentalService.findFirst({
      where: { rentalId: id, status: RentalServiceStatus.ACTIVE },
      include: { documents: { where: { type: 'logo' } } },
    });
    if (!rental) throw new NotFoundException('Rental service not found');
    const ratings = await this.bookings.ratings([id]);
    return this.publicView(rental, ratings.get(id));
  }

  private async load(providerId: number, rentalId: number): Promise<RentalWithDocuments> {
    const rental = await this.prisma.rentalService.findFirst({ where: { rentalId, providerId }, include: { documents: true } });
    if (!rental) throw new NotFoundException('Rental service not found');
    return rental;
  }

  private async saveDocuments(rentalId: number, files: RentalFiles) {
    for (const type of DOCUMENT_TYPES) {
      const file = files[type]?.[0];
      if (!file) continue;

      const url = await this.documents.save(file, FOLDER, type === 'logo');
      const previous = await this.prisma.rentalServiceDocument.findUnique({ where: { rentalId_type: { rentalId, type } } });
      const details = { originalName: file.originalname.slice(0, 200), mimeType: file.mimetype, size: file.size, url, uploadedAt: new Date() };
      await this.prisma.rentalServiceDocument.upsert({
        where: { rentalId_type: { rentalId, type } },
        create: { rentalId, type, ...details },
        update: details,
      });
      if (previous) await this.documents.remove(previous.url);
    }
  }

  private assertFiles(files: RentalFiles) {
    const logo = files.logo?.[0];
    if (logo && (!logo.mimetype.startsWith('image/') || logo.size > LOGO_MAX_BYTES)) {
      throw new BadRequestException('The company logo must be a JPG, PNG or WebP image under 5MB');
    }
  }

  private async parseInput(raw: string): Promise<RentalInputDto> {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      throw new BadRequestException('Rental service details must be valid JSON');
    }
    if (typeof json !== 'object' || json === null || Array.isArray(json)) {
      throw new BadRequestException('Rental service details must be an object');
    }

    const input = plainToInstance(RentalInputDto, json);
    const errors = await validate(input, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length > 0) {
      throw new BadRequestException(errors.flatMap((error) => Object.values(error.constraints ?? {})));
    }
    return input;
  }

  private documentViews(documents: RentalServiceDocument[]) {
    return documents.map((document) => ({
      type: document.type,
      name: document.originalName,
      mimeType: document.mimeType,
      size: document.size,
      uploadedAt: document.uploadedAt,
      url: this.documents.publicUrl(document.url),
    }));
  }

  // Everything the owner submitted, with the bank account number and NIC/BR masked.
  private ownerView(rental: RentalWithDocuments) {
    const { accountNumber, nicOrBr, documents, ...rest } = rental;
    return {
      ...rest,
      nicOrBr: nicOrBr ? `${'*'.repeat(Math.max(nicOrBr.length - 3, 0))}${nicOrBr.slice(-3)}` : null,
      accountNumber: accountNumber ? maskAccount(accountNumber) : null,
      logoUrl: this.documents.publicUrl(documents.find((document) => document.type === 'logo')?.url),
      documents: this.documentViews(documents),
    };
  }

  // What visitors may see: no personal, bank, or emergency contact details.
  private publicView(rental: RentalWithDocuments, summary = { rating: 0, reviews: 0 }) {
    return {
      id: rental.rentalId,
      companyName: rental.companyName,
      description: rental.companyAddress ?? rental.address,
      location: `${rental.city}, ${rental.district}`,
      province: rental.province,
      district: rental.district,
      city: rental.city,
      logoUrl: this.documents.publicUrl(rental.documents.find((document) => document.type === 'logo')?.url),
      sltdaRegistered: Boolean(rental.sltdaRegNumber),
      submittedAt: rental.submittedAt,
      rating: summary.rating,
      reviews: summary.reviews,
    };
  }
}
