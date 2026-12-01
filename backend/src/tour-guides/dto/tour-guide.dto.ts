import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const CANCELLATION_POLICIES = ['Flexible', 'Moderate', 'Strict'] as const;
export const ACCOUNT_TYPES = ['Savings', 'Current'] as const;

const list = (max: number, itemMax = 80) => [IsArray(), ArrayMaxSize(max), IsString({ each: true }), MaxLength(itemMax, { each: true })];
const apply = (decorators: PropertyDecorator[]) => (target: object, key: string | symbol) => decorators.forEach((d) => d(target, key));

// The multipart "data" field of a tour guide application: one property per wizard answer.
export class TourGuideInputDto {
  // Guide type
  @apply(list(5))
  @ArrayMinSize(1)
  guideTypes: string[];

  @apply(list(5))
  @ArrayMinSize(1)
  accountTypes: string[];

  @apply(list(20))
  expertise: string[];

  // Profile
  @IsString() @MinLength(2) @MaxLength(120)
  fullName: string;

  @IsString() @MinLength(5) @MaxLength(30)
  idNumber: string;

  @IsOptional() @IsString() @MaxLength(20)
  dateOfBirth?: string;

  @IsOptional() @IsString() @MaxLength(80)
  nationality?: string;

  @IsOptional() @IsString() @MaxLength(300)
  address?: string;

  // Contact
  @IsString() @Matches(/^[+\d][\d\s-]{6,19}$/, { message: 'Enter a valid mobile number' })
  mobile: string;

  @IsEmail() @MaxLength(160)
  email: string;

  @IsString() @MinLength(2) @MaxLength(80)
  district: string;

  // Registration
  @IsBoolean()
  sltdaRegistered: boolean;

  @IsOptional() @IsString() @MaxLength(60)
  licenseNumber?: string;

  @IsOptional() @IsString() @MaxLength(60)
  guideNo?: string;

  @IsOptional() @IsString() @MaxLength(120)
  issuingAuthority?: string;

  // Qualifications
  @IsOptional() @IsString() @MaxLength(60)
  tbRegNo?: string;

  @Type(() => Number) @IsInt() @Min(0) @Max(80)
  yearsExperience: number;

  @apply(list(10))
  guideLevels: string[];

  @apply(list(30))
  @ArrayMinSize(1)
  languages: string[];

  @apply(list(30))
  skills: string[];

  // Services
  @apply(list(30))
  @ArrayMinSize(1)
  tourTypes: string[];

  @apply(list(30))
  @ArrayMinSize(1)
  regions: string[];

  @IsBoolean()
  customToursAvailable: boolean;

  // Pricing and availability
  @apply(list(5))
  @ArrayMinSize(1)
  availability: string[];

  @Type(() => Number) @IsInt() @Min(0) @Max(365)
  advanceBookingDays: number;

  @IsIn(CANCELLATION_POLICIES)
  cancellationPolicy: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10_000_000)
  pricePerDay?: number;

  // Vehicle
  @IsBoolean()
  providesVehicle: boolean;

  @IsOptional() @IsString() @MaxLength(40)
  vehicleType?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  vehicleCapacity?: number;

  @IsBoolean()
  driverIncluded: boolean;

  @IsBoolean()
  fuelIncluded: boolean;

  // Emergency contact
  @IsString() @MinLength(2) @MaxLength(120)
  emergencyName: string;

  @IsString() @Matches(/^[+\d][\d\s-]{6,19}$/, { message: 'Enter a valid emergency contact number' })
  emergencyPhone: string;

  @IsOptional() @IsString() @MaxLength(60)
  emergencyRelationship?: string;

  // Bank details
  @IsString() @MinLength(2) @MaxLength(120)
  bankName: string;

  @IsString() @MinLength(2) @MaxLength(120)
  bankBranch: string;

  @IsString() @MinLength(2) @MaxLength(120)
  accountHolder: string;

  @IsString() @Matches(/^\d{6,20}$/, { message: 'Account number must be 6 to 20 digits' })
  accountNumber: string;

  @IsIn(ACCOUNT_TYPES)
  accountType: string;

  // Agreements: the wizard only submits once all four are accepted.
  @IsBoolean()
  agreementsAccepted: boolean;
}

// Dashboard edits: only the public-facing parts of the profile.
export class UpdateTourGuideDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120)
  fullName?: string;

  @IsOptional() @IsString() @MaxLength(120)
  headline?: string;

  @IsOptional() @IsString() @MaxLength(1500)
  bio?: string;

  @IsOptional() @IsString() @MaxLength(80)
  primaryRegion?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(5) @IsString({ each: true }) @MaxLength(40, { each: true })
  expertise?: string[];

  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(40, { each: true })
  languages?: string[];

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10_000_000)
  pricePerDay?: number;

  @IsOptional() @IsBoolean()
  vehicleAvailable?: boolean;

  @IsOptional() @IsString() @MaxLength(80)
  vehicleModel?: string;

  @IsOptional() @IsString() @MaxLength(500)
  vehicleDetails?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  vehicleCapacity?: number;
}

export class RejectTourGuideDto {
  @IsString() @MinLength(3) @MaxLength(500)
  reason: string;
}

export class SubmitTourGuideDto {
  @IsString()
  data: string;
}
