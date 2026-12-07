import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class AdminForgotPasswordDto {
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class AdminResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  token: string;

  // Same rules as the admin change-password form.
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
