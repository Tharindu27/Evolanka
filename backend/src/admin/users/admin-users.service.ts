import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AccountStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AdminView } from '../admin.service';
import { LISTING_CATEGORIES, LISTING_SOURCES, type ProviderListing } from './provider-listings';

export type AccountKind = 'tourist' | 'provider';

const STATUS_LABEL: Record<AccountStatus, string> = { ACTIVE: 'reactivated', RESTRICTED: 'restricted', BANNED: 'banned' };

const summarySelect = {
  email: true,
  name: true,
  mobileNumber: true,
  country: true,
  profilePicture: true,
  createdAt: true,
  accountStatus: true,
  accountStatusReason: true,
  accountStatusAt: true,
  socialSuspendedUntil: true,
  _count: { select: { locations: true, posts: true } },
} as const;

type SummaryRow = {
  email: string;
  name: string;
  mobileNumber: string;
  country: string | null;
  profilePicture: string | null;
  createdAt: Date;
  accountStatus: AccountStatus;
  accountStatusReason: string | null;
  accountStatusAt: Date | null;
  socialSuspendedUntil: Date | null;
  _count: { locations: number; posts: number };
};

const toSummary = (id: number, row: SummaryRow) => ({
  id,
  name: row.name,
  email: row.email,
  mobileNumber: row.mobileNumber || null,
  country: row.country || null,
  profilePicture: row.profilePicture,
  joinedAt: row.createdAt.toISOString(),
  status: row.accountStatus,
  statusReason: row.accountStatusReason,
  statusChangedAt: row.accountStatusAt?.toISOString() ?? null,
  socialSuspendedUntil: row.socialSuspendedUntil && row.socialSuspendedUntil > new Date() ? row.socialSuspendedUntil.toISOString() : null,
  locationCount: row._count.locations,
  postCount: row._count.posts,
});

const dateOnly = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(kind: AccountKind) {
    if (kind === 'tourist') {
      const rows = await this.prisma.tourist.findMany({ select: { touristId: true, ...summarySelect }, orderBy: { createdAt: 'desc' } });
      return rows.map((row) => toSummary(row.touristId, row));
    }
    const rows = await this.prisma.provider.findMany({ select: { providerId: true, ...summarySelect }, orderBy: { createdAt: 'desc' } });
    return rows.map((row) => toSummary(row.providerId, row));
  }

  async detail(kind: AccountKind, id: number) {
    const details = {
      ...summarySelect,
      gender: true,
      bio: true,
      dateOfBirth: true,
      nativeLanguage: true,
      locations: {
        select: { locationId: true, name: true, status: true, submittedAt: true, district: true },
        orderBy: { submittedAt: 'desc' },
        take: 20,
      },
      posts: { select: { postId: true, caption: true, status: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 10 },
    } as const;

    const account =
      kind === 'tourist'
        ? await this.prisma.tourist.findUnique({ where: { touristId: id }, select: { ...details, nic: true, passportNumber: true } })
        : await this.prisma.provider.findUnique({ where: { providerId: id }, select: details });
    if (!account) throw new NotFoundException(`This ${kind} account no longer exists`);

    return {
      ...toSummary(id, account),
      gender: account.gender || null,
      bio: account.bio,
      dateOfBirth: dateOnly(account.dateOfBirth),
      nativeLanguage: account.nativeLanguage,
      ...('nic' in account && 'passportNumber' in account ? { nic: account.nic, passportNumber: account.passportNumber } : {}),
      locations: account.locations.map((location) => ({
        id: location.locationId,
        name: location.name,
        district: location.district,
        status: location.status,
        submittedAt: location.submittedAt.toISOString(),
      })),
      posts: account.posts.map((post) => ({
        id: post.postId,
        caption: post.caption,
        status: post.status,
        createdAt: post.createdAt.toISOString(),
      })),
    };
  }

  // Every category is reported, so the admin can tell "no listings" apart from "not connected yet".
  async providerListings(id: number) {
    const provider = await this.summary('provider', id);
    const results = await Promise.all(LISTING_CATEGORIES.map((category) => LISTING_SOURCES[category](this.prisma, id)));
    const categories = LISTING_CATEGORIES.map((category, index) => ({
      category,
      connected: results[index] !== null,
      count: results[index]?.length ?? 0,
    }));
    const listings: ProviderListing[] = results
      .flatMap((items) => items ?? [])
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { provider, categories, listings };
  }

  async setStatus(admin: AdminView, kind: AccountKind, id: number, status: AccountStatus, reason?: string) {
    const cleanReason = reason?.trim() || null;
    if (status !== AccountStatus.ACTIVE && !cleanReason) {
      throw new BadRequestException('Give a reason when restricting or banning an account');
    }
    const data = {
      accountStatus: status,
      accountStatusReason: status === AccountStatus.ACTIVE ? null : cleanReason,
      accountStatusAt: new Date(),
    };
    const { count } =
      kind === 'tourist'
        ? await this.prisma.tourist.updateMany({ where: { touristId: id }, data })
        : await this.prisma.provider.updateMany({ where: { providerId: id }, data });
    if (count === 0) throw new NotFoundException(`This ${kind} account no longer exists`);

    return { message: `Account ${STATUS_LABEL[status]} by ${admin.name}`, account: await this.summary(kind, id) };
  }

  private async summary(kind: AccountKind, id: number) {
    const row =
      kind === 'tourist'
        ? await this.prisma.tourist.findUnique({ where: { touristId: id }, select: summarySelect })
        : await this.prisma.provider.findUnique({ where: { providerId: id }, select: summarySelect });
    if (!row) throw new NotFoundException(`This ${kind} account no longer exists`);
    return toSummary(id, row);
  }
}
