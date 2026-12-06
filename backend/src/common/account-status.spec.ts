import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { assertCanContribute, assertNotBanned } from './account-status';

describe('account status rules', () => {
  const active = { accountStatus: 'ACTIVE' as const, accountStatusReason: null };
  const restricted = { accountStatus: 'RESTRICTED' as const, accountStatusReason: 'Spam posts' };
  const banned = { accountStatus: 'BANNED' as const, accountStatusReason: 'Fraud' };

  it('lets active and restricted accounts sign in, but not banned ones', () => {
    expect(() => assertNotBanned(active)).not.toThrow();
    expect(() => assertNotBanned(restricted)).not.toThrow();
    expect(() => assertNotBanned(banned)).toThrow(ForbiddenException);
    expect(() => assertNotBanned(banned)).toThrow(/Reason: Fraud/);
  });

  it('ends an existing session of a banned account with 401', () => {
    expect(() => assertNotBanned(banned, true)).toThrow(UnauthorizedException);
  });

  it('only lets active accounts contribute', () => {
    expect(() => assertCanContribute(active)).not.toThrow();
    expect(() => assertCanContribute(restricted)).toThrow(/restricted.*Reason: Spam posts/);
    expect(() => assertCanContribute(banned)).toThrow(/banned/);
    expect(() => assertCanContribute(null)).toThrow(/no longer exists/);
  });
});
