import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export const VEHICLE_CATEGORIES = ['car', 'motorbike', 'suv', 'van'] as const;
export const VEHICLE_TRANSMISSIONS = ['Automatic', 'Manual'] as const;
export const VEHICLE_STATUSES = ['AVAILABLE', 'ON_RENT', 'MAINTENANCE'] as const;

export class CreateRentalVehicleDto {
  @IsString() @MinLength(2) @MaxLength(80)
  name!: string;

  @IsIn(VEHICLE_CATEGORIES)
  category!: string;

  @Type(() => Number) @IsInt() @Min(0) @Max(1_000_000)
  dailyRate!: number;

  @Type(() => Number) @IsInt() @Min(1) @Max(60)
  seats!: number;

  @IsIn(VEHICLE_TRANSMISSIONS)
  transmission!: string;

  @IsString() @MinLength(2) @MaxLength(40)
  fuel!: string;

  @IsString() @MinLength(2) @MaxLength(20)
  plate!: string;

  @IsOptional() @IsString() @MaxLength(120)
  location?: string;
}

export class UpdateRentalVehicleDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80)
  name?: string;

  @IsOptional() @IsIn(VEHICLE_CATEGORIES)
  category?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(1_000_000)
  dailyRate?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(60)
  seats?: number;

  @IsOptional() @IsIn(VEHICLE_TRANSMISSIONS)
  transmission?: string;

  @IsOptional() @IsString() @MinLength(2) @MaxLength(40)
  fuel?: string;

  @IsOptional() @IsString() @MinLength(2) @MaxLength(20)
  plate?: string;

  @IsOptional() @IsString() @MaxLength(120)
  location?: string;

  @IsOptional() @IsIn(VEHICLE_STATUSES)
  status?: string;
}
