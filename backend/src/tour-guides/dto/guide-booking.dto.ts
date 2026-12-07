import { IsArray, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const GUIDE_STATUS_ACTIONS = ['CONFIRMED', 'DECLINED', 'COMPLETED', 'CANCELLED'] as const;

export class CreateGuideBookingDto {
  @IsInt()
  @Min(1)
  guideId!: number;

  @Matches(DATE, { message: 'startDate must be YYYY-MM-DD' })
  startDate!: string;

  @IsInt()
  @Min(1)
  @Max(14)
  days!: number;

  @IsInt()
  @Min(1)
  @Max(20)
  guests!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class GuideBookingStatusDto {
  @IsIn(GUIDE_STATUS_ACTIONS)
  status!: (typeof GUIDE_STATUS_ACTIONS)[number];
}

export class BlockedDatesDto {
  @IsOptional()
  @IsArray()
  @Matches(DATE, { each: true, message: 'dates must be YYYY-MM-DD' })
  block?: string[];

  @IsOptional()
  @IsArray()
  @Matches(DATE, { each: true, message: 'dates must be YYYY-MM-DD' })
  unblock?: string[];
}

export class CreateGuideReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  comment!: string;
}

export class ReplyGuideReviewDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  reply!: string;
}
