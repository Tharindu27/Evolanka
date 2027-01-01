import { ArrayMaxSize, IsArray, IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

// Digits with an optional leading +, and spaces, brackets or dashes between them.
const PHONE = /^\+?[0-9][0-9 ()-]{5,18}[0-9]$/;
const LICENSE = /^[A-Za-z0-9][A-Za-z0-9 /-]{1,38}[A-Za-z0-9]$/;

export const AGENCY_GUIDE_STATUSES = ['ACTIVE', 'INACTIVE'] as const;

export class CreateAgencyGuideDto {
  @IsString() @MinLength(2) @MaxLength(120)
  fullName!: string;

  @IsString() @Matches(PHONE, { message: 'phone must be a valid phone number' })
  phone!: string;

  @IsOptional() @IsEmail() @MaxLength(160)
  email?: string;

  @IsOptional() @IsString() @Matches(LICENSE, { message: 'licenseNumber may only contain letters, numbers, spaces, / and -' })
  licenseNumber?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MinLength(2, { each: true }) @MaxLength(40, { each: true })
  languages?: string[];

  @IsOptional() @IsInt() @Min(0) @Max(60)
  yearsExperience?: number;
}

export class UpdateAgencyGuideDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120)
  fullName?: string;

  @IsOptional() @IsString() @Matches(PHONE, { message: 'phone must be a valid phone number' })
  phone?: string;

  // An empty string clears it.
  @IsOptional() @IsString() @MaxLength(160)
  email?: string;

  @IsOptional() @IsString() @MaxLength(40)
  licenseNumber?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MinLength(2, { each: true }) @MaxLength(40, { each: true })
  languages?: string[];

  @IsOptional() @IsInt() @Min(0) @Max(60)
  yearsExperience?: number;

  @IsOptional() @IsIn(AGENCY_GUIDE_STATUSES)
  status?: (typeof AGENCY_GUIDE_STATUSES)[number];
}

export class AssignGuideDto {
  // null removes the assignment.
  @IsOptional() @IsInt() @Min(1)
  agencyGuideId?: number | null;
}
