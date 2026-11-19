import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MailService } from '../../mail/mail.service';
import { ProviderDocumentsService } from '../../media/provider-documents.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { ListingAction } from './listing-decision.dto';
import { REVIEWABLE_SOURCES, type ListingStatus, type ReviewableCategory } from './listing-sources';

// Which statuses each action may be taken from, and the status it leads to.
const TRANSITIONS: Record<ListingAction, { from: ListingStatus[]; to: ListingStatus }> = {
  approve: { from: ['PENDING', 'REJECTED'], to: 'ACTIVE' },
  reject: { from: ['PENDING'], to: 'REJECTED' },
  suspend: { from: ['ACTIVE'], to: 'SUSPENDED' },
  reinstate: { from: ['SUSPENDED'], to: 'ACTIVE' },
};

const DECISION_MAIL = { approve: 'approved', reject: 'rejected', suspend: 'suspended', reinstate: 'reinstated' } as const;

const LISTINGS_PAGE: Record<ReviewableCategory, string> = {
  TOUR_GUIDE: '/provider/profile/listings/tour-guide-listings',
  RENTAL: '/provider/profile/listings/rental-listings',
  HOTEL: '/provider/profile/listings/hotel-listings',
};

// Admin review of provider listings. Tour guides and rentals are reviewable today; hotels and taxis join by adding a source.
@Injectable()
export class AdminListingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: ProviderDocumentsService,
    private readonly mail: MailService,
  ) {}

  async list() {
    const groups = await Promise.all(Object.values(REVIEWABLE_SOURCES).map((source) => source.list(this.prisma)));
    return groups.flat().sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
  }

  async detail(category: ReviewableCategory, id: number) {
    const listing = await REVIEWABLE_SOURCES[category].detail(this.prisma, id);
    if (!listing) throw new NotFoundException('Listing not found');
    return listing;
  }

  async document(category: ReviewableCategory, id: number, type: string) {
    const document = await REVIEWABLE_SOURCES[category].document(this.prisma, id, type);
    if (!document) throw new NotFoundException('Document not found');
    return { buffer: await this.documents.read(document.url), mimeType: document.mimeType, name: document.originalName };
  }

  async decide(category: ReviewableCategory, id: number, action: ListingAction, reason?: string) {
    const source = REVIEWABLE_SOURCES[category];
    const listing = await this.detail(category, id);
    const transition = TRANSITIONS[action];
    if (!transition.from.includes(listing.status)) {
      throw new BadRequestException(`A ${listing.status.toLowerCase()} listing cannot be ${DECISION_MAIL[action]}`);
    }

    const cleanReason = reason?.trim() || null;
    if ((action === 'reject' || action === 'suspend') && !cleanReason) {
      throw new BadRequestException('Give a reason when rejecting or suspending a listing');
    }

    await source.setStatus(this.prisma, id, {
      status: transition.to,
      rejectionReason: transition.to === 'ACTIVE' ? null : cleanReason,
      reviewedAt: new Date(),
    });

    const frontend = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/$/, '');
    const emailSent = await this.mail.sendListingDecision({
      to: listing.provider.email,
      recipientName: listing.provider.name,
      listingKind: source.kind,
      listingName: listing.title,
      decision: DECISION_MAIL[action],
      reason: transition.to === 'ACTIVE' ? null : cleanReason,
      listingsUrl: `${frontend}${LISTINGS_PAGE[category]}`,
    });

    return { listing: await this.detail(category, id), emailSent };
  }
}
