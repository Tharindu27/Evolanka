import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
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
export const MAX_ROUTE_TOWNS = 12;
export const COUNT_MODES = ['travel', 'destination'] as const;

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

  // Where the trip ends, e.g. back at the airport. Left out when it ends at the last place.
  @IsOptional()
  @ValidateNested()
  @Type(() => StartPointDto)
  end?: StartPointDto;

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

  // travel: the days include travel to, between and back from the places;
  // destination: long drives get travel days of their own that are not counted.
  @IsOptional()
  @IsIn(COUNT_MODES)
  countMode?: (typeof COUNT_MODES)[number];

  // Hotels to stay at (chosen, or kept while previewing): each is used by the area nearest to it.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_TRIP_DAYS)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  stayIds?: string[];

  // With a start date, places closed on some weekdays are not scheduled on those days.
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startDate must be YYYY-MM-DD' })
  startDate?: string;
}

export class SaveItineraryDto extends OptimizeTripDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  // Cluster index -> chosen stay id.
  @IsOptional()
  @IsObject()
  hotelChoices?: Record<string, string>;
}

// Towns picked on the map: the road through them and the places along it.
export class TownRouteDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ROUTE_TOWNS)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  townIds!: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => StartPointDto)
  start?: StartPointDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => StartPointDto)
  end?: StartPointDto;
}
