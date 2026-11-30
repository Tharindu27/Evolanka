import { AccountType, Prisma } from '@prisma/client';
import type { AuthRole } from '../auth/auth.service';

export type Viewer = { id: number; role: AuthRole };

export const accountTypeOf = (role: AuthRole) => (role === 'tourist' ? AccountType.TOURIST : AccountType.PROVIDER);

// Ids the frontend uses for authors: t-<touristId> or p-<providerId>.
export const authorKey = (type: AccountType, id: number) => `${type === AccountType.TOURIST ? 't' : 'p'}-${id}`;

export const postInclude = (viewer?: Viewer) =>
  ({
    media: { orderBy: { position: 'asc' } },
    tourist: { select: { touristId: true, name: true, country: true, profilePicture: true, socialSuspendedUntil: true, socialSuspendReason: true } },
    provider: { select: { providerId: true, name: true, profilePicture: true, socialSuspendedUntil: true, socialSuspendReason: true } },
    _count: { select: { likes: true, comments: true } },
    // Only the viewer's own like and bookmark rows are loaded; -1 matches nobody.
    likes: { where: { actorType: viewer ? accountTypeOf(viewer.role) : AccountType.TOURIST, actorId: viewer?.id ?? -1 }, select: { likeId: true } },
    saves: { where: { actorType: viewer ? accountTypeOf(viewer.role) : AccountType.TOURIST, actorId: viewer?.id ?? -1 }, select: { saveId: true } },
  }) satisfies Prisma.PostInclude;

export type PostRecord = Prisma.PostGetPayload<{ include: ReturnType<typeof postInclude> }>;

export const isSuspended = (until?: Date | null) => !!until && until.getTime() > Date.now();

export const toAuthor = (post: PostRecord) => {
  const account = post.tourist ?? post.provider;
  return {
    id: authorKey(post.authorType, (post.touristId ?? post.providerId) as number),
    accountId: (post.touristId ?? post.providerId) as number,
    role: post.authorType === AccountType.TOURIST ? ('tourist' as const) : ('provider' as const),
    name: account?.name ?? 'Deleted account',
    avatar: account?.profilePicture ?? null,
    country: post.tourist?.country ?? null,
    suspendedUntil: isSuspended(account?.socialSuspendedUntil) ? (account?.socialSuspendedUntil ?? null) : null,
    suspendReason: isSuspended(account?.socialSuspendedUntil) ? (account?.socialSuspendReason ?? null) : null,
  };
};

export const toPostView = (post: PostRecord) => {
  const { id, accountId, role, name, avatar, country } = toAuthor(post);
  return {
    id: post.postId,
    author: { id, accountId, role, name, avatar, country },
    caption: post.caption,
    location: post.location,
    tags: post.tags,
    serviceType: post.serviceType,
    serviceName: post.serviceName,
    visibility: post.visibility,
    status: post.status,
    moderationReason: post.moderationReason,
    pinned: post.isPinned,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    media: post.media.map((item) => ({ id: item.mediaId, type: item.type, url: item.url })),
    likes: post._count.likes,
    comments: post._count.comments,
    liked: post.likes.length > 0,
    saved: post.saves.length > 0,
  };
};

export type PostView = ReturnType<typeof toPostView>;
