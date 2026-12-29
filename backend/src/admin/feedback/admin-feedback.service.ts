import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { FeedbackGroup } from './admin-feedback.dto';

// The newest answers shown in the list; the summary always counts every answer in the period.
const LIST_LIMIT = 200;

// NPS bands: 9-10 promoters, 7-8 passives, 0-6 detractors.
const groupWhere: Record<FeedbackGroup, Prisma.SiteFeedbackWhereInput> = {
  all: {},
  promoters: { score: { gte: 9 } },
  passives: { score: { gte: 7, lte: 8 } },
  detractors: { score: { lte: 6 } },
  comments: { comment: { not: null } },
  public: { allowPublic: true },
};

@Injectable()
export class AdminFeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  async list(group: FeedbackGroup = 'all', days?: number) {
    const period: Prisma.SiteFeedbackWhereInput = days
      ? { createdAt: { gte: new Date(Date.now() - days * 86_400_000) } }
      : {};

    const [byScore, withComment, publicOk, rows] = await Promise.all([
      this.prisma.siteFeedback.groupBy({
        by: ['score'],
        where: period,
        _count: { _all: true },
      }),
      this.prisma.siteFeedback.count({
        where: { ...period, comment: { not: null } },
      }),
      this.prisma.siteFeedback.count({
        where: { ...period, allowPublic: true },
      }),
      this.prisma.siteFeedback.findMany({
        where: { ...period, ...groupWhere[group] },
        orderBy: { createdAt: 'desc' },
        take: LIST_LIMIT,
        include: {
          tourist: {
            select: { touristId: true, name: true, email: true, country: true },
          },
          itinerary: { select: { itineraryId: true, name: true, days: true } },
        },
      }),
    ]);

    const scores = Array.from(
      { length: 11 },
      (_, score) =>
        byScore.find((row) => row.score === score)?._count._all ?? 0,
    );
    const total = scores.reduce((sum, count) => sum + count, 0);
    const promoters = scores.slice(9).reduce((sum, count) => sum + count, 0);
    const detractors = scores
      .slice(0, 7)
      .reduce((sum, count) => sum + count, 0);
    const average = total
      ? scores.reduce((sum, count, score) => sum + count * score, 0) / total
      : null;

    return {
      summary: {
        total,
        // -100 to 100: percent promoters minus percent detractors.
        nps: total
          ? Math.round(((promoters - detractors) / total) * 100)
          : null,
        promoters,
        passives: total - promoters - detractors,
        detractors,
        average: average === null ? null : Math.round(average * 10) / 10,
        withComment,
        publicOk,
        scores,
      },
      items: rows.map((row) => ({
        id: row.feedbackId,
        score: row.score,
        comment: row.comment,
        allowPublic: row.allowPublic,
        source: row.source,
        createdAt: row.createdAt.toISOString(),
        tourist: {
          id: row.tourist.touristId,
          name: row.tourist.name,
          email: row.tourist.email,
          country: row.tourist.country || null,
        },
        itinerary: row.itinerary
          ? {
              id: row.itinerary.itineraryId,
              name: row.itinerary.name,
              days: row.itinerary.days,
            }
          : null,
      })),
      limited: rows.length === LIST_LIMIT,
    };
  }

  // Admins can take a comment off the website, but cannot publish one the traveler did not agree to.
  async withdrawPublic(id: number) {
    const found = await this.prisma.siteFeedback.findUnique({
      where: { feedbackId: id },
      select: { feedbackId: true },
    });
    if (!found) throw new NotFoundException('Feedback not found');
    await this.prisma.siteFeedback.update({
      where: { feedbackId: id },
      data: { allowPublic: false },
    });
    return { id, allowPublic: false };
  }
}
