import { Injectable, NotFoundException } from '@nestjs/common';
import { AccountType, ModerationKind, PostStatus } from '@prisma/client';
import type { AdminView } from '../admin/admin.service';
import { PrismaService } from '../prisma/prisma.service';
import { authorKey, postInclude, toAuthor, toPostView } from './post-views';

const withNote = (reason: string, note?: string) => (note?.trim() ? `${reason}: ${note.trim()}` : reason);

type Account = { accountType: AccountType; accountId: number };

@Injectable()
export class SocialAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const [posts, warnings, activeStories] = await Promise.all([
      this.prisma.post.findMany({
        include: {
          ...postInclude(),
          reports: { where: { dismissed: false }, orderBy: { createdAt: 'desc' } },
        },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      this.prisma.moderationNotice.findMany({
        where: { kind: ModerationKind.WARNING },
        select: { accountType: true, touristId: true, providerId: true },
      }),
      this.prisma.story.count({ where: { expiresAt: { gt: new Date() } } }),
    ]);

    const warningCount = new Map<string, number>();
    for (const notice of warnings) {
      const key = authorKey(notice.accountType, (notice.touristId ?? notice.providerId) as number);
      warningCount.set(key, (warningCount.get(key) ?? 0) + 1);
    }

    return {
      activeStories,
      posts: posts.map((post) => {
        const author = toAuthor(post);
        return {
          ...toPostView(post),
          author: {
            ...author,
            warnings: warningCount.get(author.id) ?? 0,
          },
          reports: post.reports.map((report) => ({
            id: report.reportId,
            reporterName: report.reporterName,
            reason: report.reason,
            note: report.note,
            createdAt: report.createdAt,
          })),
        };
      }),
    };
  }

  async comments(postId: number) {
    await this.findPost(postId);
    const comments = await this.prisma.postComment.findMany({ where: { postId }, orderBy: { createdAt: 'asc' } });
    return comments.map((comment) => ({
      id: comment.commentId,
      authorId: authorKey(comment.actorType, comment.actorId),
      authorName: comment.authorName,
      text: comment.text,
      createdAt: comment.createdAt,
    }));
  }

  async deleteComment(commentId: number) {
    const comment = await this.prisma.postComment.findUnique({ where: { commentId } });
    if (!comment) throw new NotFoundException('Comment not found');
    await this.prisma.postComment.delete({ where: { commentId } });
    return { message: 'Comment deleted' };
  }

  async hide(admin: AdminView, postId: number, reason: string, note?: string) {
    const post = await this.findPost(postId);
    await this.prisma.post.update({
      where: { postId },
      data: { status: PostStatus.HIDDEN, moderationReason: reason, moderatedAt: new Date(), moderatedByName: admin.name, isPinned: false },
    });
    await this.notify(admin, post, ModerationKind.HIDDEN, `Your post was unpublished. Reason: ${withNote(reason, note)}`);
    return { message: 'Post hidden' };
  }

  async unhide(postId: number) {
    await this.setStatus(postId, PostStatus.ACTIVE, [PostStatus.HIDDEN]);
    return { message: 'Post is visible again' };
  }

  async remove(admin: AdminView, postId: number, reason: string, note?: string) {
    const post = await this.findPost(postId);
    await this.prisma.post.update({
      where: { postId },
      data: { status: PostStatus.REMOVED, moderationReason: reason, moderatedAt: new Date(), moderatedByName: admin.name, isPinned: false },
    });
    await this.notify(admin, post, ModerationKind.DELETED, `Your post was removed. Reason: ${withNote(reason, note)}`);
    return { message: 'Post removed' };
  }

  async restore(postId: number) {
    await this.setStatus(postId, PostStatus.ACTIVE, [PostStatus.REMOVED, PostStatus.HIDDEN]);
    return { message: 'Post restored' };
  }

  async dismissReports(postId: number) {
    await this.findPost(postId);
    await this.prisma.postReport.updateMany({ where: { postId, dismissed: false }, data: { dismissed: true } });
    return { message: 'Reports dismissed' };
  }

  async togglePin(postId: number) {
    const post = await this.findPost(postId);
    const pinned = !post.isPinned;
    await this.prisma.post.update({ where: { postId }, data: { isPinned: pinned && post.status === PostStatus.ACTIVE } });
    return { pinned: pinned && post.status === PostStatus.ACTIVE };
  }

  async warn(admin: AdminView, account: Account, reason: string, note?: string, postId?: number) {
    await this.assertAccount(account);
    await this.createNotice(admin, account, ModerationKind.WARNING, `Warning from EVOLANKA moderation. Reason: ${withNote(reason, note)}`, postId);
    return { message: 'Warning sent' };
  }

  async suspend(admin: AdminView, account: Account, days: number, reason: string, note?: string, postId?: number) {
    await this.assertAccount(account);
    const data = {
      socialSuspendedUntil: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
      socialSuspendReason: withNote(reason, note),
    };
    if (account.accountType === AccountType.TOURIST) {
      await this.prisma.tourist.update({ where: { touristId: account.accountId }, data });
    } else {
      await this.prisma.provider.update({ where: { providerId: account.accountId }, data });
    }
    await this.createNotice(
      admin,
      account,
      ModerationKind.SUSPENDED,
      `Your account is suspended for ${days} days. Reason: ${withNote(reason, note)}`,
      postId,
    );
    return { message: `Account suspended for ${days} days` };
  }

  async liftSuspension(account: Account) {
    await this.assertAccount(account);
    const data = { socialSuspendedUntil: null, socialSuspendReason: null };
    if (account.accountType === AccountType.TOURIST) {
      await this.prisma.tourist.update({ where: { touristId: account.accountId }, data });
    } else {
      await this.prisma.provider.update({ where: { providerId: account.accountId }, data });
    }
    return { message: 'Suspension lifted' };
  }

  // ---------- helpers ----------

  private async findPost(postId: number) {
    const post = await this.prisma.post.findUnique({ where: { postId } });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  private async setStatus(postId: number, status: PostStatus, allowedFrom: PostStatus[]) {
    const post = await this.findPost(postId);
    if (!allowedFrom.includes(post.status)) throw new NotFoundException('This post cannot be changed from its current state');
    await this.prisma.post.update({
      where: { postId },
      data: { status, moderationReason: null, moderatedAt: null, moderatedByName: null },
    });
  }

  private async assertAccount(account: Account) {
    const found =
      account.accountType === AccountType.TOURIST
        ? await this.prisma.tourist.findUnique({ where: { touristId: account.accountId }, select: { touristId: true } })
        : await this.prisma.provider.findUnique({ where: { providerId: account.accountId }, select: { providerId: true } });
    if (!found) throw new NotFoundException('Account not found');
  }

  private notify(admin: AdminView, post: { authorType: AccountType; touristId: number | null; providerId: number | null; postId: number }, kind: ModerationKind, message: string) {
    return this.createNotice(
      admin,
      { accountType: post.authorType, accountId: (post.touristId ?? post.providerId) as number },
      kind,
      message,
      post.postId,
    );
  }

  private createNotice(admin: AdminView, account: Account, kind: ModerationKind, message: string, postId?: number) {
    return this.prisma.moderationNotice.create({
      data: {
        accountType: account.accountType,
        ...(account.accountType === AccountType.TOURIST ? { touristId: account.accountId } : { providerId: account.accountId }),
        postId: postId ?? null,
        kind,
        message,
        adminName: admin.name,
      },
    });
  }
}
