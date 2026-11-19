import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';

// Every listing kind is reviewed the same way, so all of them share these four statuses.
export type ListingStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
export type ReviewableCategory = 'TOUR_GUIDE' | 'RENTAL' | 'HOTEL';

export type ListingField = { label: string; value: string };
export type ListingDocumentView = { type: string; label: string; name: string; mimeType: string; size: number; uploadedAt: Date };
export type StoredDocument = { url: string; mimeType: string; originalName: string };

// One row in the admin listings table.
export type AdminListingRow = {
  category: ReviewableCategory;
  id: number;
  reference: string;
  title: string;
  location: string;
  status: ListingStatus;
  reason: string | null;
  submittedAt: Date;
  reviewedAt: Date | null;
  provider: { id: number; name: string; email: string };
  contactEmail: string;
};

export type AdminListingDetail = AdminListingRow & {
  sections: { title: string; fields: ListingField[] }[];
  documents: ListingDocumentView[];
};

export type StatusChange = { status: ListingStatus; rejectionReason: string | null; reviewedAt: Date };

// What the admin listings service needs from one kind of listing. Hotels and taxis get one each once their tables exist.
export type ListingSource = {
  kind: string;
  list(prisma: PrismaService): Promise<AdminListingRow[]>;
  detail(prisma: PrismaService, id: number): Promise<AdminListingDetail | null>;
  document(prisma: PrismaService, id: number, type: string): Promise<StoredDocument | null>;
  setStatus(prisma: PrismaService, id: number, change: StatusChange): Promise<void>;
};

const providerSelect = { select: { providerId: true, name: true, email: true } } as const;
const yesNo = (value: boolean) => (value ? 'Yes' : 'No');
const list = (values: string[]) => values.join(', ');

// Drops empty values so the details view only shows what the provider filled in.
const fields = (entries: [string, string | number | null | undefined][]): ListingField[] =>
  entries.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => ({ label, value: String(value) }));

const documentViews = (labels: Record<string, string>, documents: { type: string; originalName: string; mimeType: string; size: number; uploadedAt: Date }[]) =>
  documents.map((document) => ({
    type: document.type,
    label: labels[document.type] ?? document.type,
    name: document.originalName,
    mimeType: document.mimeType,
    size: document.size,
    uploadedAt: document.uploadedAt,
  }));

type WithProvider = { provider: { providerId: number; name: string; email: string } };
const providerOf = ({ provider }: WithProvider) => ({ id: provider.providerId, name: provider.name, email: provider.email });

const guideRow = (guide: Prisma.TourGuideGetPayload<{ include: { provider: typeof providerSelect } }>): AdminListingRow => ({
  category: 'TOUR_GUIDE',
  id: guide.tourGuideId,
  reference: guide.reference,
  title: guide.fullName,
  location: guide.primaryRegion ?? guide.district,
  status: guide.status,
  reason: guide.rejectionReason,
  submittedAt: guide.submittedAt,
  reviewedAt: guide.reviewedAt,
  provider: providerOf(guide),
  contactEmail: guide.email,
});

const rentalRow = (rental: Prisma.RentalServiceGetPayload<{ include: { provider: typeof providerSelect } }>): AdminListingRow => ({
  category: 'RENTAL',
  id: rental.rentalId,
  reference: rental.reference,
  title: rental.companyName,
  location: `${rental.city}, ${rental.district}`,
  status: rental.status,
  reason: rental.rejectionReason,
  submittedAt: rental.submittedAt,
  reviewedAt: rental.reviewedAt,
  provider: providerOf(rental),
  contactEmail: rental.email,
});

const GUIDE_DOCUMENTS: Record<string, string> = { photo: 'Profile photo', id: 'Identity document', license: 'Guide licence' };
const RENTAL_DOCUMENTS: Record<string, string> = { logo: 'Company logo', registration: 'SLTDA registration' };

const tourGuides: ListingSource = {
  kind: 'tour guide profile',

  async list(prisma) {
    const guides = await prisma.tourGuide.findMany({ include: { provider: providerSelect }, orderBy: { submittedAt: 'desc' } });
    return guides.map(guideRow);
  },

  async detail(prisma, id) {
    const guide = await prisma.tourGuide.findUnique({ where: { tourGuideId: id }, include: { provider: providerSelect, documents: true } });
    if (!guide) return null;
    return {
      ...guideRow(guide),
      sections: [
        {
          title: 'Personal details',
          fields: fields([
            ['Full name', guide.fullName],
            ['NIC / passport', guide.idNumber],
            ['Date of birth', guide.dateOfBirth?.toISOString().slice(0, 10)],
            ['Nationality', guide.nationality],
            ['Mobile', guide.mobile],
            ['Email', guide.email],
            ['Address', guide.address],
            ['District', guide.district],
          ]),
        },
        {
          title: 'Guide licence & experience',
          fields: fields([
            ['Guide types', list(guide.guideTypes)],
            ['SLTDA registered', yesNo(guide.sltdaRegistered)],
            ['Licence number', guide.licenseNumber],
            ['Guide number', guide.guideNo],
            ['Issuing authority', guide.issuingAuthority],
            ['Tourist board reg. no.', guide.tbRegNo],
            ['Years of experience', guide.yearsExperience],
            ['Guide levels', list(guide.guideLevels)],
            ['Languages', list(guide.languages)],
            ['Expertise', list(guide.expertise)],
          ]),
        },
        {
          title: 'Tours & availability',
          fields: fields([
            ['Tour types', list(guide.tourTypes)],
            ['Regions', list(guide.regions)],
            ['Availability', list(guide.availability)],
            ['Price per day (LKR)', guide.pricePerDay?.toLocaleString()],
            ['Custom tours', yesNo(guide.customToursAvailable)],
            ['Provides a vehicle', yesNo(guide.providesVehicle)],
            ['Vehicle', guide.providesVehicle ? [guide.vehicleType, guide.vehicleCapacity && `${guide.vehicleCapacity} seats`].filter(Boolean).join(' · ') : null],
          ]),
        },
        {
          title: 'Emergency contact & bank',
          fields: fields([
            ['Emergency contact', `${guide.emergencyName} · ${guide.emergencyPhone}${guide.emergencyRelationship ? ` (${guide.emergencyRelationship})` : ''}`],
            ['Bank', `${guide.bankName}, ${guide.bankBranch}`],
            ['Account holder', guide.accountHolder],
            ['Account number', guide.accountNumber],
          ]),
        },
      ],
      documents: documentViews(GUIDE_DOCUMENTS, guide.documents),
    };
  },

  document(prisma, id, type) {
    return prisma.tourGuideDocument.findUnique({ where: { tourGuideId_type: { tourGuideId: id, type } } });
  },

  async setStatus(prisma, id, change) {
    await prisma.tourGuide.update({ where: { tourGuideId: id }, data: change });
  },
};

const rentals: ListingSource = {
  kind: 'rental service',

  async list(prisma) {
    const services = await prisma.rentalService.findMany({ include: { provider: providerSelect }, orderBy: { submittedAt: 'desc' } });
    return services.map(rentalRow);
  },

  async detail(prisma, id) {
    const rental = await prisma.rentalService.findUnique({ where: { rentalId: id }, include: { provider: providerSelect, documents: true } });
    if (!rental) return null;
    return {
      ...rentalRow(rental),
      sections: [
        {
          title: 'Owner details',
          fields: fields([
            ['Full name', rental.fullName],
            ['NIC / BR number', rental.nicOrBr],
            ['Email', rental.email],
            ['Mobile', rental.mobile],
            ['WhatsApp', rental.whatsapp],
          ]),
        },
        {
          title: 'Company',
          fields: fields([
            ['Company name', rental.companyName],
            ['Directors', rental.directorDetails],
            ['Company address', rental.companyAddress],
            ['SLTDA registration no.', rental.sltdaRegNumber],
          ]),
        },
        {
          title: 'Location',
          fields: fields([
            ['Address', rental.address],
            ['City', rental.city],
            ['District', rental.district],
            ['Province', rental.province],
          ]),
        },
        {
          title: 'Emergency contact & bank',
          fields: fields([
            ['Emergency contact', [rental.emergencyName, rental.emergencyPhone].filter(Boolean).join(' · ')],
            ['Bank', [rental.bankName, rental.bankBranch].filter(Boolean).join(', ')],
            ['Account holder', rental.accountHolder],
            ['Account number', rental.accountNumber],
          ]),
        },
      ],
      documents: documentViews(RENTAL_DOCUMENTS, rental.documents),
    };
  },

  document(prisma, id, type) {
    return prisma.rentalServiceDocument.findUnique({ where: { rentalId_type: { rentalId: id, type } } });
  },

  async setStatus(prisma, id, change) {
    await prisma.rentalService.update({ where: { rentalId: id }, data: change });
  },
};

const hotelRow = (hotel: Prisma.HotelGetPayload<{ include: { provider: typeof providerSelect } }>): AdminListingRow => ({
  category: 'HOTEL',
  id: hotel.hotelId,
  reference: hotel.reference,
  title: hotel.name,
  location: `${hotel.city}, ${hotel.district}`,
  status: hotel.status,
  reason: hotel.rejectionReason,
  submittedAt: hotel.submittedAt,
  reviewedAt: hotel.reviewedAt,
  provider: providerOf(hotel),
  contactEmail: hotel.ownerEmail ?? hotel.provider.email,
});

const hotels: ListingSource = {
  kind: 'hotel property',

  async list(prisma) {
    const items = await prisma.hotel.findMany({ include: { provider: providerSelect }, orderBy: { submittedAt: 'desc' } });
    return items.map(hotelRow);
  },

  async detail(prisma, id) {
    const hotel = await prisma.hotel.findUnique({
      where: { hotelId: id },
      include: { provider: providerSelect, photos: { orderBy: { position: 'asc' } }, rooms: true },
    });
    if (!hotel) return null;
    return {
      ...hotelRow(hotel),
      sections: [
        {
          title: 'Property details',
          fields: fields([
            ['Name', hotel.name],
            ['Category', hotel.category],
            ['Property type', hotel.propertyType],
            ['Part of chain', yesNo(hotel.isChain)],
            ['Star rating', hotel.starRating ? `${hotel.starRating} stars` : null],
            ['Rooms configured', hotel.rooms.length],
            ['Check-in / Check-out', `${hotel.checkInTime} / ${hotel.checkOutTime}`],
            ['Refund policy', hotel.refundPolicyId],
          ]),
        },
        {
          title: 'Location',
          fields: fields([
            ['Address', [hotel.addressLine1, hotel.addressLine2].filter(Boolean).join(', ')],
            ['City', hotel.city],
            ['District', hotel.district],
            ['Province', hotel.province],
            ['Postal code', hotel.postalCode],
          ]),
        },
        {
          title: 'Owner & bank details',
          fields: fields([
            ['Owner name', `${hotel.ownerFirstName} ${hotel.ownerLastName}`],
            ['Phone', hotel.ownerPhone],
            ['Email', hotel.ownerEmail],
            ['Nationality', hotel.ownerNationality],
            ['Bank transfer', yesNo(hotel.bankTransfer)],
            ['Bank', [hotel.bankName, hotel.branchName].filter(Boolean).join(', ')],
            ['Account holder', hotel.accountHolder],
            ['Account number', hotel.accountNumber],
          ]),
        },
      ],
      documents: hotel.photos.map((photo, index) => ({
        type: `photo-${photo.photoId}`,
        label: photo.tag || (photo.isCover ? 'Cover photo' : `Photo ${index + 1}`),
        name: photo.originalName || `photo-${photo.photoId}.jpg`,
        mimeType: photo.mimeType || 'image/jpeg',
        size: photo.size ?? 0,
        uploadedAt: photo.createdAt,
      })),
    };
  },

  async document(prisma, id, type) {
    const photoId = Number(type.replace(/^photo-/, ''));
    if (!Number.isInteger(photoId)) return null;
    const photo = await prisma.hotelPhoto.findFirst({ where: { hotelId: id, photoId } });
    if (!photo) return null;
    return {
      url: photo.url,
      mimeType: photo.mimeType || 'image/jpeg',
      originalName: photo.originalName || `photo-${photo.photoId}.jpg`,
    };
  },

  async setStatus(prisma, id, change) {
    await prisma.hotel.update({ where: { hotelId: id }, data: change });
  },
};

export const REVIEWABLE_SOURCES: Record<ReviewableCategory, ListingSource> = {
  TOUR_GUIDE: tourGuides,
  RENTAL: rentals,
  HOTEL: hotels,
};
