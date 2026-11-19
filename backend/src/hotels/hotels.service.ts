import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CloudinaryService } from '../media/cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { PUBLIC_FOLDER, StorageService } from '../storage/storage.service';
import { HotelInputDto } from './dto/hotel.dto';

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
    return {
      hotelId: hotel.hotelId,
      reference: hotel.reference,
      name: hotel.name,
      category: hotel.category,
      propertyType: hotel.propertyType,
      starRating: hotel.starRating,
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

