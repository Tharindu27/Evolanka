import { AccountStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, ValidateIf, IsNotEmpty } from 'class-validator';

export class UpdateAccountStatusDto {
  @IsEnum(AccountStatus)
  status: AccountStatus;

  // Required when restricting or banning; it is shown to the user.
  @ValidateIf((dto: UpdateAccountStatusDto) => dto.status !== AccountStatus.ACTIVE)
  @IsString()
  @IsNotEmpty({ message: 'Give a reason when restricting or banning an account' })
  @MaxLength(500)
  @IsOptional()
  reason?: string;
}
