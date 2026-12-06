import { AccountType } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  text: string;
}

export class ReportPostDto {
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  reason: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class StoryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  caption?: string;
}

export class ModerationReasonDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  reason: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class AccountActionDto extends ModerationReasonDto {
  @IsEnum(AccountType)
  accountType: AccountType;

  @IsInt()
  @Min(1)
  accountId: number;

  @IsOptional()
  @IsInt()
  postId?: number;
}

export class SuspendAccountDto extends AccountActionDto {
  @IsInt()
  @Min(1)
  @Max(365)
  days: number;
}

export class LiftSuspensionDto {
  @IsEnum(AccountType)
  accountType: AccountType;

  @IsInt()
  @Min(1)
  accountId: number;
}
