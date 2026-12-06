import { IsEmail, IsIn, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ForgotPasswordDto {
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsIn(['tourist', 'provider'])
  role: 'tourist' | 'provider';
}

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  token: string;

  // Same rules as registration and change password.
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/(?=.*[A-Za-z])(?=.*\d)/, { message: 'password must contain letters and numbers' })
  password: string;
}
