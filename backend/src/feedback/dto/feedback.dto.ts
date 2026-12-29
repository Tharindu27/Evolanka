import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const FEEDBACK_SOURCES = ['trip-saved'] as const;
export type FeedbackSource = (typeof FEEDBACK_SOURCES)[number];

export class CreateFeedbackDto {
  // How likely the traveler is to recommend Evolanka, from 0 (not at all) to 10 (extremely).
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10)
  score!: number;

  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @MaxLength(1000)
  comment?: string;

  // The traveler agrees that the comment may be shown on the site with their first name.
  @IsOptional()
  @IsBoolean()
  allowPublic?: boolean;

  @IsIn(FEEDBACK_SOURCES)
  source!: FeedbackSource;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  itineraryId?: number;
}
