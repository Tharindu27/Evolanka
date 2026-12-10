import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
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

export const HOTEL_CATEGORIES = ['hotel', 'home', 'apartment', 'unique-stay'] as const;

export class HotelBedDto {
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  type: string;

  @IsInt()
  @Min(1)
  @Max(20)
  count: number;
}

export class HotelPaxRateDto {
  @IsInt()
  @Min(1)
  @Max(20)
  adults: number;

  @IsObject()
  prices: Record<string, string | number>;
}

export class HotelRoomInputDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  roomType: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HotelBedDto)
  beds?: HotelBedDto[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5000)
  sizeSqm?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  bathrooms?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  quantity?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxGuests?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  floor?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  amenities?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HotelPaxRateDto)
  rates?: HotelPaxRateDto[];
}

export class HotelInputDto {
  // Property basics
  @IsIn(HOTEL_CATEGORIES)
  category: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  propertyType?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name: string;

  @IsOptional()
  @IsBoolean()
  isChain?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5)
  starRating?: number;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  highlights?: string[];

  // Location
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  province: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  district: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  city: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  addressLine1: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  addressLine2?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string;

  @IsOptional()
  @IsNumber()
  latitude?: number;

  @IsOptional()
  @IsNumber()
  longitude?: number;

  // Schedule, policies & amenities
  @IsOptional()
  @IsString()
  @MaxLength(10)
  checkInTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  checkOutTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  refundPolicyId?: string;

  @IsOptional()
  @IsObject()
  availableAmenities?: Record<string, string[]>;

  // Owner / Host contact
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  ownerFirstName: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  ownerLastName: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  ownerNationality?: string;

  @IsString()
  @Matches(/^[+\d][\d\s-]{6,19}$/, { message: 'Enter a valid phone number' })
  ownerPhone: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(160)
  ownerEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  ownerLanguage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  ownerAddress1?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  ownerAddress2?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  ownerProvince?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  ownerCity?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  ownerPostalCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  ownerCountry?: string;

  // Bank details
  @IsOptional()
  @IsBoolean()
  bankTransfer?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  accountHolder?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  branchName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  accountNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  swiftCode?: string;

  // Optional photo tags matching uploaded files order
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoTags?: string[];

  // Rooms submitted during hotel registration
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HotelRoomInputDto)
  rooms?: HotelRoomInputDto[];
}

export class SubmitHotelDto {
  @IsString()
  data: string;
}

export const HOTEL_PAYMENT_STATUSES = ['PAID', 'PARTIAL', 'PAY_AT_PROPERTY'] as const;
export type HotelPaymentStatusType = (typeof HOTEL_PAYMENT_STATUSES)[number];

export class UpdateHotelBookingStatusDto {
  @IsOptional()
  @IsIn(['CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'DECLINED', 'CANCELLED'])
  status?: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'DECLINED' | 'CANCELLED';

  @IsOptional()
  @IsIn(HOTEL_PAYMENT_STATUSES)
  paymentStatus?: HotelPaymentStatusType;
}

export class CreateHotelBookingDto {
  @IsInt()
  @Min(1)
  hotelId: number;

  @IsInt()
  @Min(1)
  roomId: number;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'checkIn must be YYYY-MM-DD' })
  checkIn: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'checkOut must be YYYY-MM-DD' })
  checkOut: string;

  @IsInt()
  @Min(1)
  @Max(20)
  adults: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  children?: number;

  @IsString()
  @MinLength(1)
  @MaxLength(40)
  mealPlan: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  guestName: string;

  @IsEmail()
  @MaxLength(160)
  guestEmail: string;

  @IsString()
  @Matches(/^[+\d][\d\s-]{6,19}$/, { message: 'Enter a valid guest phone number' })
  guestPhone: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  specialRequests?: string;

  @IsOptional()
  @IsIn(HOTEL_PAYMENT_STATUSES)
  paymentStatus?: HotelPaymentStatusType;
}

export class CreateHotelReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  comment: string;

  @IsOptional()
  @IsObject()
  categoryScores?: Record<string, number>;
}

export class ReplyHotelReviewDto {
  @IsString()
  @MinLength(2)
  @MaxLength(1500)
  reply: string;
}

export class UpdateHotelSettingsDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  propertyType?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5)
  starRating?: number;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  highlights?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  addressLine1?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  addressLine2?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  district?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  province?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[+\d][\d\s-]{6,19}$/, { message: 'Enter a valid phone number' })
  ownerPhone?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(160)
  ownerEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  checkInTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  checkOutTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  refundPolicyId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  accountHolder?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  branchName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  accountNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  swiftCode?: string;
}

export const HOTEL_ROOM_STATUSES = ['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'] as const;
export type HotelRoomStatusType = (typeof HOTEL_ROOM_STATUSES)[number];

export class CreateHotelRoomDto extends HotelRoomInputDto {
  @IsOptional()
  @IsIn(HOTEL_ROOM_STATUSES)
  status?: HotelRoomStatusType;
}

export class UpdateHotelRoomDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  roomType?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HotelBedDto)
  beds?: HotelBedDto[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5000)
  sizeSqm?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  bathrooms?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  quantity?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxGuests?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  floor?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  amenities?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HotelPaxRateDto)
  rates?: HotelPaxRateDto[];

  @IsOptional()
  @IsIn(HOTEL_ROOM_STATUSES)
  status?: HotelRoomStatusType;
}

export class UpdateHotelRoomStatusDto {
  @IsIn(HOTEL_ROOM_STATUSES)
  status: HotelRoomStatusType;
}

export const HOTEL_FACILITY_STATUSES = ['ACTIVE', 'MAINTENANCE'] as const;
export type HotelFacilityStatusType = (typeof HOTEL_FACILITY_STATUSES)[number];

export class CreateHotelFacilityDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @IsString()
  @MinLength(1)
  @MaxLength(60)
  category: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @IsOptional()
  @IsIn(HOTEL_FACILITY_STATUSES)
  status?: HotelFacilityStatusType;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  hours?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  metricLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  metricValue?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  occupancyPercent?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  maintenanceNotice?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;
}

export class UpdateHotelFacilityDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @IsOptional()
  @IsIn(HOTEL_FACILITY_STATUSES)
  status?: HotelFacilityStatusType;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  hours?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  metricLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  metricValue?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  occupancyPercent?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  maintenanceNotice?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;
}

export class UpdateHotelAmenitiesPolicyDto {
  @IsOptional()
  @IsString()
  @MaxLength(10)
  checkInTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  checkOutTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  refundPolicyId?: string;

  @IsOptional()
  @IsObject()
  availableAmenities?: Record<string, string[]>;
}

export const HOTEL_PACKAGE_STATUSES = ['ACTIVE', 'SEASONAL', 'DRAFT'] as const;
export type HotelPackageStatusType = (typeof HOTEL_PACKAGE_STATUSES)[number];

export class CreateHotelPackageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(140)
  name: string;

  @IsString()
  @MinLength(1)
  @MaxLength(60)
  duration: string;

  @IsInt()
  @Min(0)
  priceLkr: number;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  priceUnit?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  demandBadge?: string;

  @IsOptional()
  @IsBoolean()
  isBestSeller?: boolean;

  @IsOptional()
  @IsIn(HOTEL_PACKAGE_STATUSES)
  status?: HotelPackageStatusType;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  availableCount?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;
}

export class UpdateHotelPackageDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(140)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  duration?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceLkr?: number;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  priceUnit?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  demandBadge?: string;

  @IsOptional()
  @IsBoolean()
  isBestSeller?: boolean;

  @IsOptional()
  @IsIn(HOTEL_PACKAGE_STATUSES)
  status?: HotelPackageStatusType;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  availableCount?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;
}

