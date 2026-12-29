import type { PrismaService } from '../prisma/prisma.service';
import { FeedbackService } from './feedback.service';

const setup = () => {
  const prisma = {
    siteFeedback: {
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({
        feedbackId: 7,
        createdAt: new Date('2026-12-28T10:00:00Z'),
      }),
    },
    itinerary: { findFirst: jest.fn() },
  };
  const service = new FeedbackService(prisma as unknown as PrismaService);
  const savedData = () =>
    (prisma.siteFeedback.create.mock.calls as [{ data: unknown }][])[0][0].data;
  return { prisma, service, savedData };
};

describe('FeedbackService', () => {
  it('asks a traveler who has not answered recently', async () => {
    const { prisma, service } = setup();
    prisma.siteFeedback.findFirst.mockResolvedValue(null);
    await expect(service.shouldAsk(3)).resolves.toEqual({ ask: true });
    const [[query]] = prisma.siteFeedback.findFirst.mock.calls as [
      { where: { createdAt: { gte: Date } } },
    ][];
    const since = query.where.createdAt.gte;
    expect(Date.now() - since.getTime()).toBeGreaterThan(179 * 86_400_000);
  });

  it('does not ask again after a recent answer', async () => {
    const { prisma, service } = setup();
    prisma.siteFeedback.findFirst.mockResolvedValue({ feedbackId: 1 });
    await expect(service.shouldAsk(3)).resolves.toEqual({ ask: false });
  });

  it('saves the score, trimmed comment and consent with the traveler’s own trip', async () => {
    const { prisma, service, savedData } = setup();
    prisma.itinerary.findFirst.mockResolvedValue({ itineraryId: 12 });
    await expect(
      service.create(3, {
        score: 9,
        comment: '  Loved the planner  ',
        allowPublic: true,
        source: 'trip-saved',
        itineraryId: 12,
      }),
    ).resolves.toMatchObject({ id: 7 });
    expect(prisma.itinerary.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { itineraryId: 12, touristId: 3 } }),
    );
    expect(savedData()).toEqual({
      touristId: 3,
      score: 9,
      comment: 'Loved the planner',
      allowPublic: true,
      source: 'trip-saved',
      itineraryId: 12,
    });
  });

  it('drops a trip that belongs to someone else and consent without a comment', async () => {
    const { prisma, service, savedData } = setup();
    prisma.itinerary.findFirst.mockResolvedValue(null);
    await service.create(3, {
      score: 4,
      comment: '   ',
      allowPublic: true,
      source: 'trip-saved',
      itineraryId: 99,
    });
    expect(savedData()).toMatchObject({
      comment: null,
      allowPublic: false,
      itineraryId: null,
    });
  });
});
