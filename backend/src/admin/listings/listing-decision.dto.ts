import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

export const LISTING_ACTIONS = ['approve', 'reject', 'suspend', 'reinstate'] as const;
export type ListingAction = (typeof LISTING_ACTIONS)[number];

export class ListingDecisionDto {
  @IsIn(LISTING_ACTIONS)
  action: ListingAction;

  // Required when rejecting or suspending; it is emailed to the provider and shown on their listing.
  @ValidateIf((dto: ListingDecisionDto) => dto.action === 'reject' || dto.action === 'suspend')
  @IsString()
  @IsNotEmpty({ message: 'Give a reason when rejecting or suspending a listing' })
  @MaxLength(500)
  @IsOptional()
  reason?: string;
}
