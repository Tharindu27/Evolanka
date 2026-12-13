import { Type } from 'class-transformer';
import { IsIn, IsInt, Min } from 'class-validator';

export const WISHLIST_KINDS = ['location', 'tour-guide', 'rental'] as const;
export type WishlistKindParam = (typeof WISHLIST_KINDS)[number];

export class AddWishlistItemDto {
  @IsIn(WISHLIST_KINDS)
  kind!: WishlistKindParam;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  id!: number;
}
