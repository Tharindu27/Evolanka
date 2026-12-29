import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { AdminFeedbackService } from './admin-feedback.service';

const row = (feedbackId: number, score: number) => ({
  feedbackId,
  score,
  comment: score > 8 ? 'Great planner' : null,
  allowPublic: score > 8,
  source: 'trip-saved',
  createdAt: new Date('2026-12-20T10:00:00Z'),
  tourist: {
    touristId: 3,
    name: 'Asha',
    email: 'asha@example.com',
    country: '',
  },
  itinerary: null,
});

describe('AdminFeedbackService', () => {
  const siteFeedback = {
    groupBy: jest.fn(),
    count: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  };
  const service = new AdminFeedbackService({
    siteFeedback,
  } as unknown as PrismaService);

  beforeEach(() => jest.resetAllMocks());

  it('works out NPS, average and score spread', async () => {
    // 2 promoters (10, 9), 1 passive (8), 1 detractor (3) -> NPS (2-1)/4 = 25
    siteFeedback.groupBy.mockResolvedValue([
      { score: 10, _count: { _all: 1 } },
      { score: 9, _count: { _all: 1 } },
      { score: 8, _count: { _all: 1 } },
      { score: 3, _count: { _all: 1 } },
    ]);
    siteFeedback.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1);
    siteFeedback.findMany.mockResolvedValue([row(1, 10)]);

    const result = await service.list('promoters', 30);

    expect(result.summary).toMatchObject({
      total: 4,
      nps: 25,
      promoters: 2,
      passives: 1,
      detractors: 1,
      average: 7.5,
      withComment: 2,
      publicOk: 1,
    });
    expect(result.summary.scores[10]).toBe(1);
    expect(result.items[0]).toMatchObject({
      id: 1,
      tourist: { name: 'Asha', country: null },
      itinerary: null,
    });
    const findArgs = siteFeedback.findMany.mock.calls[0] as [
      { where: { score: unknown; createdAt: { gte: Date } } },
    ];
    expect(findArgs[0].where.score).toEqual({ gte: 9 });
    expect(findArgs[0].where.createdAt.gte).toBeInstanceOf(Date);
  });

  it('returns empty numbers when nobody has answered', async () => {
    siteFeedback.groupBy.mockResolvedValue([]);
    siteFeedback.count.mockResolvedValue(0);
    siteFeedback.findMany.mockResolvedValue([]);

    const result = await service.list();

    expect(result.summary).toMatchObject({
      total: 0,
      nps: null,
      average: null,
    });
    expect(result.items).toEqual([]);
  });

  it('takes a comment off the website and rejects unknown ids', async () => {
    siteFeedback.findUnique
      .mockResolvedValueOnce({ feedbackId: 5 })
      .mockResolvedValueOnce(null);
    siteFeedback.update.mockResolvedValue({});

    await expect(service.withdrawPublic(5)).resolves.toEqual({
      id: 5,
      allowPublic: false,
    });
    expect(siteFeedback.update).toHaveBeenCalledWith({
      where: { feedbackId: 5 },
      data: { allowPublic: false },
    });
    await expect(service.withdrawPublic(6)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
