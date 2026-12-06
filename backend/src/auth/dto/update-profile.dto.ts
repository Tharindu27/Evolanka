import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

// Email is deliberately absent: the global whitelist pipe rejects it, so it cannot be changed.
export class UpdateProviderProfileDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'name must not be empty' })
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'mobileNumber must not be empty' })
  @MaxLength(20)
  mobileNumber?: string;

  // An empty string clears the value.
  @IsOptional()
  @IsString()
  @MaxLength(300)
  bio?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(\d{4}-\d{2}-\d{2})?$/, { message: 'dateOfBirth must be a YYYY-MM-DD date' })
  dateOfBirth?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  nativeLanguage?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'gender must not be empty' })
  @MaxLength(30)
  gender?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'country must not be empty' })
  @MaxLength(100)
  country?: string;
}

export class UpdateTouristProfileDto extends UpdateProviderProfileDto {
  // An empty string clears the value.
  @IsOptional()
  @IsString()
  @MaxLength(30)
  passportNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  nic?: string;
}
