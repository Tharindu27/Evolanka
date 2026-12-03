import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const RENTAL_BOOKING_STATUS_ACTIONS = ['CONFIRMED', 'DECLINED', 'COMPLETED', 'CANCELLED'] as const;

export class CreateRentalBookingDto {
  @Type(() => Number) @IsInt() @Min(1)
  vehicleId!: number;

  @Matches(DATE, { message: 'startDate must be YYYY-MM-DD' })
  startDate!: string;

  @Type(() => Number) @IsInt() @Min(1) @Max(60)
  days!: number;

  @IsOptional() @IsString() @MaxLength(120)
  pickupLocation?: string;

  @IsOptional() @IsString() @MaxLength(500)
  notes?: string;
}

export class RentalBookingStatusDto {
  @IsIn(RENTAL_BOOKING_STATUS_ACTIONS)
  status!: (typeof RENTAL_BOOKING_STATUS_ACTIONS)[number];
}

export class CreateRentalReviewDto {
  @IsInt() @Min(1) @Max(5)
  rating!: number;

  @IsString() @MinLength(3) @MaxLength(1000)
  comment!: string;
}

export class ReplyRentalReviewDto {
  @IsString() @MinLength(1) @MaxLength(1000)
  reply!: string;
}
