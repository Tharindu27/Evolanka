import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const MAX_TRIP_DAYS = 30;
export const MAX_TRIP_PLACES = 40;

export class StartPointDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  // Sri Lanka and its waters.
  @Type(() => Number)
  @IsNumber()
  @Min(5.5)
  @Max(10.2)
  lat!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(79.3)
  @Max(82.2)
  lng!: number;
}

export class OptimizeTripDto {
  @ValidateNested()
  @Type(() => StartPointDto)
  start!: StartPointDto;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_TRIP_PLACES)
  @ArrayUnique()
  @IsInt({ each: true })
  locationIds!: number[];

  // Left out for flexible trips, which get the number of days their places need.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_TRIP_DAYS)
  days?: number;
}

export class SaveItineraryDto extends OptimizeTripDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startDate must be YYYY-MM-DD' })
  startDate?: string;

  // Cluster index -> chosen stay id.
  @IsOptional()
  @IsObject()
  hotelChoices?: Record<string, string>;
}
