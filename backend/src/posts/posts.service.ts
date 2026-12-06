import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AccountType, MediaType, PostStatus, PostVisibility, Prisma } from '@prisma/client';
import { CloudinaryService } from '../media/cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { PostInputDto } from './dto/post-input.dto';
import { isVideoFile, MAX_POST_MEDIA } from './post-media';
import { assertCanContribute } from '../common/account-status';
import { accountTypeOf, authorKey, isSuspended, postInclude, toPostView, type Viewer } from './post-views';

const STORY_LIFETIME_MS = 24 * 60 * 60 * 1000;
const FEED_LIMIT = 200;

type UploadedMedia = { type: MediaType; url: string; publicId: string };

@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: CloudinaryService,
  ) {}

  // ---------- feed ----------

  async feed(viewer?: Viewer) {
    const posts = await this.prisma.post.findMany({
      where: this.livePostWhere(viewer),
      include: postInclude(viewer),
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      take: FEED_LIMIT,
    });
    return posts.map(toPostView);
  }

  async mine(viewer: Viewer) {
    const posts = await this.prisma.post.findMany({
      where: this.ownerWhere(viewer),
      include: postInclude(viewer),
      orderBy: { createdAt: 'desc' },
    });
    return posts.map(toPostView);
  }

  async notices(viewer: Viewer) {
    const notices = await this.prisma.moderationNotice.findMany({
      where: this.ownerWhere(viewer),
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    return notices.map((notice) => ({
      id: notice.noticeId,
      kind: notice.kind,
      message: notice.message,
      postId: notice.postId,
      createdAt: notice.createdAt,
    }));
  }

  // ---------- create / edit / delete ----------

  async create(viewer: Viewer, raw: string, files: Express.Multer.File[]) {
    const input = await this.parseInput(raw);
    await this.assertCanPost(viewer);
    this.assertFiles(files, 0);

    const caption = (input.caption ?? '').trim();
    if (!caption && files.length === 0) throw new BadRequestException('Add a caption or at least one photo or video');

    const uploaded = await this.uploadAll(files);
    try {
      const post = await this.prisma.post.create({
        data: {
          authorType: accountTypeOf(viewer.role),
          ...(viewer.role === 'tourist' ? { touristId: viewer.id } : { providerId: viewer.id }),
          caption,
          location: (input.location ?? '').trim(),
          tags: this.cleanTags(input.tags),
          serviceType: input.serviceType?.trim() || null,
          serviceName: input.serviceName?.trim() || null,
          visibility: input.visibility ?? PostVisibility.PUBLIC,
          media: { create: uploaded.map((item, position) => ({ ...item, position })) },
        },
        include: postInclude(viewer),
      });
      return toPostView(post);
    } catch (error) {
      await this.media.deleteMedia(uploaded);
      throw error;
    }
  }

  async update(viewer: Viewer, id: number, raw: string, files: Express.Multer.File[]) {
    const input = await this.parseInput(raw);
    const post = await this.findOwned(viewer, id);
    if (post.status !== PostStatus.ACTIVE) throw new ConflictException('Only live posts can be edited');
    await this.assertCanPost(viewer);

    const removeIds = new Set(input.removeMediaIds ?? []);
    const removed = post.media.filter((item) => removeIds.has(item.mediaId));
    const kept = post.media.filter((item) => !removeIds.has(item.mediaId));
    if (kept.length + files.length > MAX_POST_MEDIA) {
      throw new BadRequestException(`A post can have at most ${MAX_POST_MEDIA} photos or videos`);
    }
    this.assertFiles(files, kept.filter((item) => item.type === MediaType.VIDEO).length);

    const caption = (input.caption ?? post.caption).trim();
    if (!caption && kept.length + files.length === 0) {
      throw new BadRequestException('Add a caption or at least one photo or video');
    }

    const uploaded = await this.uploadAll(files);
    const nextPosition = kept.reduce((max, item) => Math.max(max, item.position + 1), 0);
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        if (removed.length) await tx.postMedia.deleteMany({ where: { postId: id, mediaId: { in: removed.map((item) => item.mediaId) } } });
        return tx.post.update({
          where: { postId: id },
          data: {
            caption,
            ...(input.location !== undefined && { location: input.location.trim() }),
            ...(input.tags !== undefined && { tags: this.cleanTags(input.tags) }),
            ...(input.serviceType !== undefined && { serviceType: input.serviceType.trim() || null }),
            ...(input.serviceName !== undefined && { serviceName: input.serviceName.trim() || null }),
            ...(input.visibility !== undefined && { visibility: input.visibility }),
            media: { create: uploaded.map((item, index) => ({ ...item, position: nextPosition + index })) },
          },
          include: postInclude(viewer),
        });
      });
      await this.media.deleteMedia(removed.map((item) => ({ publicId: item.publicId, type: item.type })));
      return toPostView(updated);
    } catch (error) {
      await this.media.deleteMedia(uploaded);
      throw error;
    }
  }

  async remove(viewer: Viewer, id: number) {
    const post = await this.findOwned(viewer, id);
    await this.prisma.post.delete({ where: { postId: id } });
    await this.media.deleteMedia(post.media.map((item) => ({ publicId: item.publicId, type: item.type })));
    return { message: 'Post deleted' };
  }

  // ---------- likes, bookmarks, comments, reports ----------

  async toggleLike(viewer: Viewer, id: number) {
    const post = await this.findViewable(id, viewer);
    const key = { postId_actorType_actorId: { postId: post.postId, actorType: accountTypeOf(viewer.role), actorId: viewer.id } };
    const existing = await this.prisma.postLike.findUnique({ where: key });
    if (existing) await this.prisma.postLike.delete({ where: key });
    else await this.ignoreDuplicate(() => this.prisma.postLike.create({ data: { ...key.postId_actorType_actorId } }));
    const likes = await this.prisma.postLike.count({ where: { postId: post.postId } });
    return { liked: !existing, likes };
  }

  async toggleSave(viewer: Viewer, id: number) {
    const post = await this.findViewable(id, viewer);
    const key = { postId_actorType_actorId: { postId: post.postId, actorType: accountTypeOf(viewer.role), actorId: viewer.id } };
    const existing = await this.prisma.postSave.findUnique({ where: key });
    if (existing) await this.prisma.postSave.delete({ where: key });
    else await this.ignoreDuplicate(() => this.prisma.postSave.create({ data: { ...key.postId_actorType_actorId } }));
    return { saved: !existing };
  }

  async comments(id: number, viewer?: Viewer) {
    const post = await this.findViewable(id, viewer);
    const comments = await this.prisma.postComment.findMany({
      where: { postId: post.postId },
      orderBy: { createdAt: 'asc' },
      take: 300,
    });
    return comments.map((comment) => ({
      id: comment.commentId,
      authorId: authorKey(comment.actorType, comment.actorId),
      authorName: comment.authorName,
      text: comment.text,
      createdAt: comment.createdAt,
      mine: !!viewer && comment.actorType === accountTypeOf(viewer.role) && comment.actorId === viewer.id,
    }));
  }

  async addComment(viewer: Viewer, id: number, text: string) {
    const post = await this.findViewable(id, viewer);
    const account = await this.assertCanPost(viewer);
    const trimmed = text.trim();
    if (!trimmed) throw new BadRequestException('Write something before posting a comment');

    const comment = await this.prisma.postComment.create({
      data: {
        postId: post.postId,
        actorType: accountTypeOf(viewer.role),
        actorId: viewer.id,
        authorName: account.name,
        text: trimmed,
      },
    });
    const total = await this.prisma.postComment.count({ where: { postId: post.postId } });
    return {
      comment: {
        id: comment.commentId,
        authorId: authorKey(comment.actorType, comment.actorId),
        authorName: comment.authorName,
        text: comment.text,
        createdAt: comment.createdAt,
        mine: true,
      },
      comments: total,
    };
  }

  async removeComment(viewer: Viewer, commentId: number) {
    const comment = await this.prisma.postComment.findFirst({
      where: { commentId, actorType: accountTypeOf(viewer.role), actorId: viewer.id },
    });
    if (!comment) throw new NotFoundException('Comment not found');
    await this.prisma.postComment.delete({ where: { commentId } });
    const total = await this.prisma.postComment.count({ where: { postId: comment.postId } });
    return { postId: comment.postId, comments: total };
  }

  async report(viewer: Viewer, id: number, reason: string, note?: string) {
    const post = await this.findViewable(id, viewer);
    const type = accountTypeOf(viewer.role);
    if (post.authorType === type && (post.touristId ?? post.providerId) === viewer.id) {
      throw new BadRequestException('You cannot report your own post');
    }
    const account = await this.account(viewer);
    await this.prisma.postReport.upsert({
      where: { postId_reporterType_reporterId: { postId: post.postId, reporterType: type, reporterId: viewer.id } },
      create: {
        postId: post.postId,
        reporterType: type,
        reporterId: viewer.id,
        reporterName: account.name,
        reason: reason.trim(),
        note: note?.trim() || null,
      },
      // A repeat report re-opens a dismissed one.
      update: { reason: reason.trim(), note: note?.trim() || null, dismissed: false },
    });
    return { message: 'Thanks. Our moderators will review this post.' };
  }

  // ---------- stories ----------

  async stories() {
    const now = new Date();
    const stories = await this.prisma.story.findMany({
      where: {
        expiresAt: { gt: now },
        AND: [this.notSuspended('tourist', now), this.notSuspended('provider', now)],
      },
      include: {
        tourist: { select: { name: true, country: true, profilePicture: true } },
        provider: { select: { name: true, profilePicture: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const groups = new Map<string, { id: string; author: { id: string; role: 'tourist' | 'provider'; name: string; avatar: string | null; country: string | null }; frames: { id: number; image: string; caption: string; createdAt: Date; mine?: boolean }[] }>();
    for (const story of stories) {
      const accountId = (story.touristId ?? story.providerId) as number;
      const key = authorKey(story.authorType, accountId);
      const account = story.tourist ?? story.provider;
      const group = groups.get(key) ?? {
        id: key,
        author: {
          id: key,
          role: story.authorType === AccountType.TOURIST ? 'tourist' : 'provider',
          name: account?.name ?? 'Deleted account',
          avatar: account?.profilePicture ?? null,
          country: story.tourist?.country ?? null,
        },
        frames: [],
      };
      group.frames.push({ id: story.storyId, image: story.imageUrl, caption: story.caption, createdAt: story.createdAt });
      groups.set(key, group);
    }
    // Most recently updated stories first.
    return [...groups.values()].sort(
      (a, b) => b.frames[b.frames.length - 1].createdAt.getTime() - a.frames[a.frames.length - 1].createdAt.getTime(),
    );
  }

  async createStory(viewer: Viewer, file: Express.Multer.File | undefined, caption?: string) {
    if (!file) throw new BadRequestException('Choose a photo for your story');
    await this.assertCanPost(viewer);
    const uploaded = await this.media.uploadPostMedia(file.buffer, 'IMAGE');
    try {
      const story = await this.prisma.story.create({
        data: {
          authorType: accountTypeOf(viewer.role),
          ...(viewer.role === 'tourist' ? { touristId: viewer.id } : { providerId: viewer.id }),
          imageUrl: uploaded.url,
          publicId: uploaded.publicId,
          caption: caption?.trim() ?? '',
          expiresAt: new Date(Date.now() + STORY_LIFETIME_MS),
        },
      });
      return { id: story.storyId, image: story.imageUrl, caption: story.caption, createdAt: story.createdAt };
    } catch (error) {
      await this.media.deleteMedia([{ ...uploaded, type: MediaType.IMAGE }]);
      throw error;
    }
  }

  async removeStory(viewer: Viewer, id: number) {
    const story = await this.prisma.story.findFirst({ where: { storyId: id, ...this.ownerWhere(viewer) } });
    if (!story) throw new NotFoundException('Story not found');
    await this.prisma.story.delete({ where: { storyId: id } });
    await this.media.deleteMedia([{ publicId: story.publicId, type: MediaType.IMAGE }]);
    return { message: 'Story deleted' };
  }

  // ---------- helpers ----------

  private ownerWhere(viewer: Viewer) {
    return viewer.role === 'tourist' ? { touristId: viewer.id } : { providerId: viewer.id };
  }

  private notSuspended(relation: 'tourist' | 'provider', now: Date) {
    const idField = relation === 'tourist' ? 'touristId' : 'providerId';
    return {
      OR: [
        { [idField]: null },
        { [relation]: { is: { OR: [{ socialSuspendedUntil: null }, { socialSuspendedUntil: { lte: now } }] } } },
      ],
    } as Prisma.PostWhereInput & Prisma.StoryWhereInput;
  }

  // What any viewer may see in the public feed.
  private livePostWhere(viewer?: Viewer): Prisma.PostWhereInput {
    const now = new Date();
    return {
      status: PostStatus.ACTIVE,
      visibility: viewer ? { in: [PostVisibility.PUBLIC, PostVisibility.MEMBERS] } : PostVisibility.PUBLIC,
      AND: [this.notSuspended('tourist', now), this.notSuspended('provider', now)],
    };
  }

  private async findViewable(id: number, viewer?: Viewer) {
    const post = await this.prisma.post.findFirst({ where: { postId: id, ...this.livePostWhere(viewer) } });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  private async findOwned(viewer: Viewer, id: number) {
    const post = await this.prisma.post.findFirst({
      where: { postId: id, ...this.ownerWhere(viewer) },
      include: { media: { orderBy: { position: 'asc' } } },
    });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  private async account(viewer: Viewer) {
    const select = { name: true, socialSuspendedUntil: true, socialSuspendReason: true, accountStatus: true, accountStatusReason: true } as const;
    const account =
      viewer.role === 'tourist'
        ? await this.prisma.tourist.findUnique({ where: { touristId: viewer.id }, select })
        : await this.prisma.provider.findUnique({ where: { providerId: viewer.id }, select });
    if (!account) throw new ForbiddenException('This account no longer exists');
    return account;
  }

  private async assertCanPost(viewer: Viewer) {
    const account = await this.account(viewer);
    assertCanContribute(account);
    if (isSuspended(account.socialSuspendedUntil)) {
      const until = (account.socialSuspendedUntil as Date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      throw new ForbiddenException(
        `Your social access is suspended until ${until}${account.socialSuspendReason ? `: ${account.socialSuspendReason}` : '.'}`,
      );
    }
    return account;
  }

  private assertFiles(files: Express.Multer.File[], existingVideos: number) {
    if (files.length > MAX_POST_MEDIA) throw new BadRequestException(`A post can have at most ${MAX_POST_MEDIA} photos or videos`);
    if (files.filter(isVideoFile).length + existingVideos > 1) {
      throw new BadRequestException('A post can include only one video');
    }
  }

  private cleanTags(tags?: string[]) {
    return [...new Set((tags ?? []).map((tag) => tag.trim().replace(/^#/, '')).filter(Boolean))];
  }

  private async uploadAll(files: Express.Multer.File[]): Promise<UploadedMedia[]> {
    const results = await Promise.allSettled(
      files.map(async (file) => {
        const type = isVideoFile(file) ? MediaType.VIDEO : MediaType.IMAGE;
        const { url, publicId } = await this.media.uploadPostMedia(file.buffer, type);
        return { type, url, publicId };
      }),
    );
    const uploaded = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
    const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
    if (failed) {
      await this.media.deleteMedia(uploaded);
      throw failed.reason;
    }
    return uploaded;
  }

  private async ignoreDuplicate(action: () => Promise<unknown>) {
    try {
      await action();
    } catch (error) {
      // A double tap can race the unique index; the end state is the same.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
    }
  }

  private async parseInput(raw: string): Promise<PostInputDto> {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      throw new BadRequestException('Post details must be valid JSON');
    }
    if (typeof json !== 'object' || json === null || Array.isArray(json)) {
      throw new BadRequestException('Post details must be an object');
    }
    const input = plainToInstance(PostInputDto, json);
    const errors = await validate(input, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length) {
      throw new BadRequestException(errors.flatMap((error) => Object.values(error.constraints ?? {})));
    }
    return input;
  }
}
