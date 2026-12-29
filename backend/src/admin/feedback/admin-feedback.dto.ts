import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export const FEEDBACK_GROUPS = [
  'all',
  'promoters',
  'passives',
  'detractors',
  'comments',
  'public',
] as const;
export type FeedbackGroup = (typeof FEEDBACK_GROUPS)[number];

export class FeedbackQueryDto {
  @IsOptional()
  @IsIn(FEEDBACK_GROUPS)
  group?: FeedbackGroup;

  // Only answers from the last this-many days; left out means all time.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  days?: number;
}
