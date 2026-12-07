import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TourGuideStatus, type TourGuide, type TourGuideDocument } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDocumentsService } from '../media/provider-documents.service';
import { GuideBookingsService } from './guide-bookings.service';
import { TourGuideInputDto, UpdateTourGuideDto } from './dto/tour-guide.dto';

export const DOCUMENT_TYPES = ['photo', 'id', 'license'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export type TourGuideFiles = Partial<Record<DocumentType, Express.Multer.File[]>>;

const FOLDER = 'tour-guide-documents';
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
type GuideWithDocuments = TourGuide & { documents: TourGuideDocument[] };

const clean = (value?: string | null) => value?.trim() || null;
const cleanList = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))];
const maskAccount = (accountNumber: string) => `${'*'.repeat(Math.max(accountNumber.length - 4, 0))}${accountNumber.slice(-4)}`;

@Injectable()
export class TourGuidesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: ProviderDocumentsService,
    private readonly bookings: GuideBookingsService,
  ) {}

  // Registers a new tour guide profile, or resubmits one of the provider's own when tourGuideId is given.
  async submit(providerId: number, raw: string, files: TourGuideFiles, tourGuideId?: number) {
    const input = await this.parseInput(raw);
    if (!input.agreementsAccepted) throw new BadRequestException('Accept all of the agreements to continue');
    this.assertFiles(files);

    const provider = await this.prisma.provider.findUnique({ where: { providerId }, select: { providerId: true } });
    if (!provider) throw new ForbiddenException('This account no longer exists');

    const dateOfBirth = this.parseDate(input.dateOfBirth);
    const fields = {
      guideTypes: cleanList(input.guideTypes),
      accountTypes: cleanList(input.accountTypes),
      expertise: cleanList(input.expertise),
      fullName: input.fullName.trim(),
      idNumber: input.idNumber.trim(),
      dateOfBirth,
      nationality: clean(input.nationality),
      address: clean(input.address),
      mobile: input.mobile.trim(),
      email: input.email.trim().toLowerCase(),
      district: input.district.trim(),
      sltdaRegistered: input.sltdaRegistered,
      licenseNumber: clean(input.licenseNumber),
      guideNo: clean(input.guideNo),
      issuingAuthority: clean(input.issuingAuthority),
      tbRegNo: clean(input.tbRegNo),
      yearsExperience: input.yearsExperience,
      guideLevels: cleanList(input.guideLevels),
      languages: cleanList(input.languages),
      skills: cleanList(input.skills),
      tourTypes: cleanList(input.tourTypes),
      regions: cleanList(input.regions),
      customToursAvailable: input.customToursAvailable,
      availability: cleanList(input.availability),
      advanceBookingDays: input.advanceBookingDays,
      cancellationPolicy: input.cancellationPolicy,
      providesVehicle: input.providesVehicle,
      vehicleType: input.providesVehicle ? clean(input.vehicleType) : null,
      vehicleCapacity: input.providesVehicle ? (input.vehicleCapacity ?? null) : null,
      driverIncluded: input.providesVehicle && input.driverIncluded,
      fuelIncluded: input.providesVehicle && input.fuelIncluded,
      vehicleAvailable: input.providesVehicle,
      emergencyName: input.emergencyName.trim(),
      emergencyPhone: input.emergencyPhone.trim(),
      emergencyRelationship: clean(input.emergencyRelationship),
      bankName: input.bankName.trim(),
      bankBranch: input.bankBranch.trim(),
      accountHolder: input.accountHolder.trim(),
      accountNumber: input.accountNumber.trim(),
      accountType: input.accountType,
      agreementsAcceptedAt: new Date(),
    };

    const initialStatus = process.env.TOUR_GUIDE_AUTO_APPROVE === 'true' ? TourGuideStatus.ACTIVE : TourGuideStatus.PENDING;
    const existing = tourGuideId
      ? await this.prisma.tourGuide.findFirst({ where: { tourGuideId, providerId }, select: { tourGuideId: true, status: true } })
      : null;
    if (tourGuideId && !existing) throw new NotFoundException('Tour guide not found');
    if (existing?.status === TourGuideStatus.SUSPENDED) throw new ForbiddenException('This tour guide profile is suspended');

    let guide: TourGuide;
    if (existing) {
      // Editing an already live or pending profile keeps its status; a rejected one goes back for review.
      const status = existing.status === TourGuideStatus.REJECTED ? initialStatus : existing.status;
      guide = await this.prisma.tourGuide.update({
        where: { tourGuideId: existing.tourGuideId },
        data: { ...fields, status, rejectionReason: null },
      });
    } else {
      guide = await this.prisma.$transaction(async (tx) => {
        const created = await tx.tourGuide.create({
          data: {
            ...fields,
            providerId,
            reference: `pending-${randomUUID()}`,
            status: initialStatus,
            pricePerDay: input.pricePerDay ?? null,
            primaryRegion: fields.regions[0] ?? fields.district,
          },
        });
        const reference = `EVO-TG-${new Date().getFullYear()}-${String(created.tourGuideId).padStart(5, '0')}`;
        return tx.tourGuide.update({ where: { tourGuideId: created.tourGuideId }, data: { reference } });
      });
    }

    await this.saveDocuments(guide.tourGuideId, files);
    return this.ownerView(await this.load(providerId, guide.tourGuideId));
  }

  async listMine(providerId: number) {
    const guides = await this.prisma.tourGuide.findMany({
      where: { providerId },
      include: { documents: true },
      orderBy: { submittedAt: 'asc' },
    });
    return guides.map((guide) => this.ownerView(guide));
  }

  async getMine(providerId: number, tourGuideId: number) {
    return this.ownerView(await this.load(providerId, tourGuideId));
  }

  async updateMine(providerId: number, tourGuideId: number, dto: UpdateTourGuideDto) {
    await this.load(providerId, tourGuideId);

    const data: Prisma.TourGuideUpdateInput = {};
    if (dto.fullName !== undefined) data.fullName = dto.fullName.trim();
    if (dto.headline !== undefined) data.headline = clean(dto.headline);
    if (dto.bio !== undefined) data.bio = clean(dto.bio);
    if (dto.primaryRegion !== undefined) data.primaryRegion = clean(dto.primaryRegion);
    if (dto.expertise !== undefined) data.expertise = cleanList(dto.expertise);
    if (dto.languages !== undefined) {
      const languages = cleanList(dto.languages);
      if (languages.length === 0) throw new BadRequestException('Select at least one language');
      data.languages = languages;
    }
    if (dto.pricePerDay !== undefined) data.pricePerDay = dto.pricePerDay;
    if (dto.vehicleAvailable !== undefined) data.vehicleAvailable = dto.vehicleAvailable;
    if (dto.vehicleModel !== undefined) data.vehicleModel = clean(dto.vehicleModel);
    if (dto.vehicleDetails !== undefined) data.vehicleDetails = clean(dto.vehicleDetails);
    if (dto.vehicleCapacity !== undefined) data.vehicleCapacity = dto.vehicleCapacity;

    await this.prisma.tourGuide.update({ where: { tourGuideId }, data });
    return this.ownerView(await this.load(providerId, tourGuideId));
  }

  async uploadDocument(providerId: number, tourGuideId: number, type: DocumentType, file: Express.Multer.File | undefined) {
    if (!file) throw new BadRequestException('Choose a file to upload');
    await this.load(providerId, tourGuideId);

    const files: TourGuideFiles = { [type]: [file] };
    this.assertFiles(files);
    await this.saveDocuments(tourGuideId, files);
    return this.ownerView(await this.load(providerId, tourGuideId));
  }

  async readOwnDocument(providerId: number, tourGuideId: number, type: DocumentType) {
    const document = await this.prisma.tourGuideDocument.findFirst({ where: { type, tourGuide: { tourGuideId, providerId } } });
    return this.readDocument(document);
  }

  async readDocumentForAdmin(tourGuideId: number, type: DocumentType) {
    const document = await this.prisma.tourGuideDocument.findUnique({ where: { tourGuideId_type: { tourGuideId, type } } });
    return this.readDocument(document);
  }

  async listPublic() {
    const guides = await this.prisma.tourGuide.findMany({
      where: { status: TourGuideStatus.ACTIVE },
      include: { documents: { where: { type: 'photo' } } },
      orderBy: { submittedAt: 'desc' },
    });
    const ratings = await this.bookings.ratings(guides.map((guide) => guide.tourGuideId));
    return guides.map((guide) => this.publicView(guide, ratings.get(guide.tourGuideId)));
  }

  async getPublic(id: number) {
    const guide = await this.prisma.tourGuide.findFirst({
      where: { tourGuideId: id, status: TourGuideStatus.ACTIVE },
      include: { documents: { where: { type: 'photo' } } },
    });
    if (!guide) throw new NotFoundException('Tour guide not found');
    const ratings = await this.bookings.ratings([id]);
    return this.publicView(guide, ratings.get(id));
  }

  async listForAdmin() {
    const guides = await this.prisma.tourGuide.findMany({ include: { documents: true }, orderBy: { submittedAt: 'desc' } });
    return guides.map((guide) => ({
      ...this.ownerView(guide),
      idNumber: guide.idNumber,
      accountNumber: guide.accountNumber,
    }));
  }

  async approve(id: number) {
    await this.setStatus(id, { status: TourGuideStatus.ACTIVE, rejectionReason: null, reviewedAt: new Date() });
    return this.adminDetail(id);
  }

  async reject(id: number, reason: string) {
    await this.setStatus(id, { status: TourGuideStatus.REJECTED, rejectionReason: reason.trim(), reviewedAt: new Date() });
    return this.adminDetail(id);
  }

  async suspend(id: number) {
    await this.setStatus(id, { status: TourGuideStatus.SUSPENDED, reviewedAt: new Date() });
    return this.adminDetail(id);
  }

  private async adminDetail(id: number) {
    const guide = await this.prisma.tourGuide.findUnique({ where: { tourGuideId: id }, include: { documents: true } });
    if (!guide) throw new NotFoundException('Tour guide not found');
    return this.ownerView(guide);
  }

  private async setStatus(id: number, data: Prisma.TourGuideUpdateInput) {
    const guide = await this.prisma.tourGuide.findUnique({ where: { tourGuideId: id }, select: { tourGuideId: true } });
    if (!guide) throw new NotFoundException('Tour guide not found');
    await this.prisma.tourGuide.update({ where: { tourGuideId: id }, data });
  }

  // One of the provider's own tour guide profiles; another provider's id is treated as not found.
  private async load(providerId: number, tourGuideId: number): Promise<GuideWithDocuments> {
    const guide = await this.prisma.tourGuide.findFirst({ where: { tourGuideId, providerId }, include: { documents: true } });
    if (!guide) throw new NotFoundException('Tour guide not found');
    return guide;
  }

  private async readDocument(document: TourGuideDocument | null) {
    if (!document) throw new NotFoundException('Document not found');
    try {
      return { buffer: await this.documents.read(document.url), mimeType: document.mimeType, name: document.originalName };
    } catch {
      throw new NotFoundException('Document file is missing');
    }
  }

  private async saveDocuments(tourGuideId: number, files: TourGuideFiles) {
    for (const type of DOCUMENT_TYPES) {
      const file = files[type]?.[0];
      if (!file) continue;

      const url = await this.documents.save(file, FOLDER, type === 'photo');
      const previous = await this.prisma.tourGuideDocument.findUnique({ where: { tourGuideId_type: { tourGuideId, type } } });
      const details = { originalName: file.originalname.slice(0, 200), mimeType: file.mimetype, size: file.size, url, uploadedAt: new Date() };
      await this.prisma.tourGuideDocument.upsert({
        where: { tourGuideId_type: { tourGuideId, type } },
        create: { tourGuideId, type, ...details },
        update: details,
      });
      if (previous) await this.documents.remove(previous.url);
    }
  }

  private assertFiles(files: TourGuideFiles) {
    const photo = files.photo?.[0];
    if (photo && (!photo.mimetype.startsWith('image/') || photo.size > PHOTO_MAX_BYTES)) {
      throw new BadRequestException('The profile photo must be a JPG, PNG or WebP image under 5MB');
    }
  }

  private parseDate(value?: string) {
    if (!clean(value)) return null;
    const date = new Date(value as string);
    if (Number.isNaN(date.getTime()) || date > new Date()) throw new BadRequestException('Enter a valid date of birth');
    return date;
  }

  private async parseInput(raw: string): Promise<TourGuideInputDto> {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      throw new BadRequestException('Tour guide details must be valid JSON');
    }
    if (typeof json !== 'object' || json === null || Array.isArray(json)) {
      throw new BadRequestException('Tour guide details must be an object');
    }

    const input = plainToInstance(TourGuideInputDto, json);
    const errors = await validate(input, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length > 0) {
      throw new BadRequestException(errors.flatMap((error) => Object.values(error.constraints ?? {})));
    }
    return input;
  }

  private documentViews(documents: TourGuideDocument[]) {
    return documents.map((document) => ({
      type: document.type,
      name: document.originalName,
      mimeType: document.mimeType,
      size: document.size,
      uploadedAt: document.uploadedAt,
      url: this.documents.publicUrl(document.url),
    }));
  }

  // Everything the guide submitted, with the bank account number masked.
  private ownerView(guide: GuideWithDocuments) {
    const { accountNumber, idNumber, documents, ...rest } = guide;
    return {
      ...rest,
      idNumber: `${'*'.repeat(Math.max(idNumber.length - 3, 0))}${idNumber.slice(-3)}`,
      accountNumber: maskAccount(accountNumber),
      location: guide.primaryRegion ?? guide.district,
      photoUrl: this.documents.publicUrl(documents.find((document) => document.type === 'photo')?.url),
      documents: this.documentViews(documents),
    };
  }

  // What visitors may see: no ID, bank, emergency contact or address details.
  private publicView(guide: GuideWithDocuments, summary = { rating: 0, reviews: 0 }) {
    return {
      id: guide.tourGuideId,
      name: guide.fullName,
      headline: guide.headline,
      bio: guide.bio,
      location: guide.primaryRegion ?? guide.district,
      district: guide.district,
      photoUrl: this.documents.publicUrl(guide.documents.find((document) => document.type === 'photo')?.url),
      expertise: guide.expertise,
      languages: guide.languages,
      skills: guide.skills,
      tourTypes: guide.tourTypes,
      regions: guide.regions,
      yearsExperience: guide.yearsExperience,
      guideLevels: guide.guideLevels,
      customToursAvailable: guide.customToursAvailable,
      availability: guide.availability,
      advanceBookingDays: guide.advanceBookingDays,
      cancellationPolicy: guide.cancellationPolicy,
      pricePerDay: guide.pricePerDay,
      vehicle: guide.providesVehicle
        ? {
            available: guide.vehicleAvailable,
            type: guide.vehicleType,
            model: guide.vehicleModel,
            details: guide.vehicleDetails,
            capacity: guide.vehicleCapacity,
            driverIncluded: guide.driverIncluded,
            fuelIncluded: guide.fuelIncluded,
          }
        : null,
      rating: summary.rating,
      reviews: summary.reviews,
    };
  }
}
