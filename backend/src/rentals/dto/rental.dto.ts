import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export const SRI_LANKA_PROVINCES = [
  'Western',
  'Central',
  'Southern',
  'Northern',
  'Eastern',
  'North Western',
  'North Central',
  'Uva',
  'Sabaragamuwa',
] as const;

// The multipart "data" field of a rental/transport partner application.
export class RentalInputDto {
  // Personal details
  @IsString() @MinLength(2) @MaxLength(120)
  fullName: string;

  @IsOptional() @IsString() @MaxLength(40)
  nicOrBr?: string;

  @IsEmail() @MaxLength(160)
  email: string;

  @IsString() @Matches(/^[+\d][\d\s-]{6,19}$/, { message: 'Enter a valid mobile number' })
  mobile: string;

  @IsOptional() @IsString() @Matches(/^[+\d][\d\s-]{6,19}$/, { message: 'Enter a valid WhatsApp number' })
  whatsapp?: string;

  // Company details
  @IsString() @MinLength(2) @MaxLength(160)
  companyName: string;

  @IsOptional() @IsString() @MaxLength(200)
  directorDetails?: string;

  @IsOptional() @IsString() @MaxLength(300)
  companyAddress?: string;

  // Address & location
  @IsString() @MinLength(2) @MaxLength(300)
  address: string;

  @IsIn(SRI_LANKA_PROVINCES)
  province: string;

  @IsString() @MinLength(2) @MaxLength(80)
  district: string;

  @IsString() @MinLength(1) @MaxLength(80)
  city: string;

  // Emergency contact
  @IsOptional() @IsString() @MaxLength(120)
  emergencyName?: string;

  @IsOptional() @IsString() @Matches(/^[+\d][\d\s-]{6,19}$/, { message: 'Enter a valid emergency contact number' })
  emergencyPhone?: string;

  // Bank details
  @IsOptional() @IsString() @MaxLength(120)
  bankName?: string;

  @IsOptional() @IsString() @MaxLength(120)
  bankBranch?: string;

  @IsOptional() @IsString() @MaxLength(120)
  accountHolder?: string;

  @IsOptional() @IsString() @Matches(/^\d{6,20}$/, { message: 'Account number must be 6 to 20 digits' })
  accountNumber?: string;

  // SLTDA registration
  @IsOptional() @IsString() @MaxLength(60)
  sltdaRegNumber?: string;
}

export class SubmitRentalDto {
  @IsString()
  data: string;
}
