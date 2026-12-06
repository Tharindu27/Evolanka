import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AccountStatus } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

type Role = 'tourist' | 'provider';
export type AccountState = { accountStatus: AccountStatus; accountStatusReason: string | null };

const select = { accountStatus: true, accountStatusReason: true } as const;

const withReason = (text: string, reason: string | null) => `${text}${reason ? ` Reason: ${reason}` : ''}`;

export const loadAccountState = (prisma: PrismaService, role: Role, id: number): Promise<AccountState | null> =>
  role === 'tourist'
    ? prisma.tourist.findUnique({ where: { touristId: id }, select })
    : prisma.provider.findUnique({ where: { providerId: id }, select });

// Banned accounts cannot sign in, and sessions they already had stop working.
export function assertNotBanned(state: AccountState | null, asSession = false) {
  if (state?.accountStatus !== AccountStatus.BANNED) return;
  const message = withReason('This account has been banned by an EVOLANKA admin.', state.accountStatusReason);
  throw asSession ? new UnauthorizedException(message) : new ForbiddenException(message);
}

// Restricted accounts can sign in and browse, but not submit locations or take part in the social feed.
export function assertCanContribute<T extends AccountState>(state: T | null): asserts state is T {
  if (!state) throw new ForbiddenException('This account no longer exists');
  assertNotBanned(state);
  if (state.accountStatus === AccountStatus.RESTRICTED) {
    throw new ForbiddenException(
      withReason('Your account is restricted, so you cannot post or submit content right now.', state.accountStatusReason),
    );
  }
}
