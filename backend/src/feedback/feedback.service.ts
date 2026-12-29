import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateFeedbackDto } from './dto/feedback.dto';

// A traveler who answered recently is not asked again for this long.
export const ASK_AGAIN_AFTER_DAYS = 180;

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  // Whether to show the "would you recommend Evolanka?" question to this traveler now.
  async shouldAsk(touristId: number) {
    const since = new Date(Date.now() - ASK_AGAIN_AFTER_DAYS * 86_400_000);
    const recent = await this.prisma.siteFeedback.findFirst({
      where: { touristId, createdAt: { gte: since } },
      select: { feedbackId: true },
    });
    return { ask: !recent };
  }

  async create(touristId: number, dto: CreateFeedbackDto) {
    const comment = dto.comment?.trim() || null;
    // Only link a trip the traveler owns; anything else is dropped rather than refused.
    const itinerary = dto.itineraryId
      ? await this.prisma.itinerary.findFirst({
          where: { itineraryId: dto.itineraryId, touristId },
          select: { itineraryId: true },
        })
      : null;
    const saved = await this.prisma.siteFeedback.create({
      data: {
        touristId,
        score: dto.score,
        comment,
        // Agreeing to show a comment means nothing without one.
        allowPublic: Boolean(comment && dto.allowPublic),
        source: dto.source,
        itineraryId: itinerary?.itineraryId ?? null,
      },
      select: { feedbackId: true, createdAt: true },
    });
    return { id: saved.feedbackId, createdAt: saved.createdAt };
  }
}
