import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { assertNotBanned } from '../common/account-status';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password-reset.dto';
import { RegisterProviderDto } from './dto/register-provider.dto';
import { RegisterTouristDto } from './dto/register-tourist.dto';
import { AppleLoginDto, GoogleLoginDto } from './dto/social-login.dto';

export type AuthRole = 'tourist' | 'provider';

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: AuthRole;
};

export type AuthProfile = AuthUser & {
  mobileNumber: string;
  profilePicture: string | null;
  coverPicture: string | null;
  bio: string | null;
  // YYYY-MM-DD
  dateOfBirth: string | null;
  nativeLanguage: string | null;
  createdAt: string;
  gender?: string | null;
  country?: string | null;
  passportNumber?: string | null;
  nic?: string | null;
};

const dateOnly = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);

const SALT_ROUNDS = 10;
// Used to keep login timing similar when the email is unknown.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

const APPLE_ISSUER = 'https://appleid.apple.com';
const appleKeys = createRemoteJWKSet(new URL(`${APPLE_ISSUER}/auth/keys`));

const RESET_MINUTES = 30;
const RESET_PURPOSE = 'password-reset';
const RESET_MESSAGE = 'If an account exists for this email, a password reset link has been sent to it.';

type SocialProfile = { email: string; name?: string; picture?: string };

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
  ) {}

  async registerTourist(dto: RegisterTouristDto) {
    const email = dto.email.toLowerCase();
    await this.assertEmailNotUsedByProvider(email);
    const password = await bcrypt.hash(dto.password, SALT_ROUNDS);
    try {
      const tourist = await this.prisma.tourist.create({
        data: {
          name: dto.name.trim(),
          email,
          gender: dto.gender,
          country: dto.country,
          mobileNumber: dto.mobileNumber,
          password,
        },
      });
      return this.issueToken({ id: tourist.touristId, name: tourist.name, email: tourist.email, role: 'tourist' });
    } catch (error) {
      this.rethrowDuplicate(error);
    }
  }

  async registerProvider(dto: RegisterProviderDto) {
    const email = dto.email.toLowerCase();
    await this.assertEmailNotUsedByTourist(email);
    const password = await bcrypt.hash(dto.password, SALT_ROUNDS);
    try {
      const provider = await this.prisma.provider.create({
        data: {
          name: dto.name.trim(),
          email,
          mobileNumber: dto.mobileNumber,
          password,
        },
      });
      return this.issueToken({ id: provider.providerId, name: provider.name, email: provider.email, role: 'provider' });
    } catch (error) {
      this.rethrowDuplicate(error);
    }
  }

  async loginTourist(dto: LoginDto) {
    const tourist = await this.prisma.tourist.findUnique({ where: { email: dto.email.toLowerCase() } });
    await this.assertPassword(dto.password, tourist?.password);
    assertNotBanned(tourist);
    return this.issueToken({ id: tourist!.touristId, name: tourist!.name, email: tourist!.email, role: 'tourist' });
  }

  async loginTouristWithGoogle(dto: GoogleLoginDto) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) throw new ServiceUnavailableException('Google sign-in is not configured');

    // The access token must have been issued to our own client, otherwise any app's token would be accepted.
    const tokenInfo = await this.fetchGoogle<{ aud?: string }>(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(dto.accessToken)}`,
    );
    if (tokenInfo.aud !== clientId) throw new UnauthorizedException('Invalid Google token');

    const profile = await this.fetchGoogle<{
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    }>('https://openidconnect.googleapis.com/v1/userinfo', dto.accessToken);
    if (!profile.email || profile.email_verified !== true) {
      throw new UnauthorizedException('Your Google email address is not verified');
    }
    return this.signInSocialTourist({ email: profile.email, name: profile.name, picture: profile.picture });
  }

  async loginTouristWithApple(dto: AppleLoginDto) {
    const clientId = process.env.APPLE_CLIENT_ID;
    if (!clientId) throw new ServiceUnavailableException('Apple sign-in is not configured');

    let claims: { email?: unknown; email_verified?: unknown };
    try {
      ({ payload: claims } = await jwtVerify(dto.idToken, appleKeys, { issuer: APPLE_ISSUER, audience: clientId }));
    } catch {
      throw new UnauthorizedException('Invalid Apple token');
    }
    const verified = claims.email_verified === true || claims.email_verified === 'true';
    if (typeof claims.email !== 'string' || !verified) {
      throw new UnauthorizedException('Your Apple email address is not verified');
    }
    return this.signInSocialTourist({ email: claims.email, name: dto.name });
  }

  async loginProvider(dto: LoginDto) {
    const provider = await this.prisma.provider.findUnique({ where: { email: dto.email.toLowerCase() } });
    await this.assertPassword(dto.password, provider?.password);
    assertNotBanned(provider);
    return this.issueToken({ id: provider!.providerId, name: provider!.name, email: provider!.email, role: 'provider' });
  }

  async getProfile(id: number, role: AuthRole): Promise<AuthProfile> {
    if (role === 'tourist') {
      const tourist = await this.prisma.tourist.findUnique({ where: { touristId: id } });
      if (!tourist) throw new UnauthorizedException('Account no longer exists');
      return {
        id,
        name: tourist.name,
        email: tourist.email,
        role,
        mobileNumber: tourist.mobileNumber,
        profilePicture: tourist.profilePicture,
        coverPicture: tourist.coverPicture,
        bio: tourist.bio,
        dateOfBirth: dateOnly(tourist.dateOfBirth),
        nativeLanguage: tourist.nativeLanguage,
        createdAt: tourist.createdAt.toISOString(),
        gender: tourist.gender,
        country: tourist.country,
        passportNumber: tourist.passportNumber,
        nic: tourist.nic,
      };
    }

    const provider = await this.prisma.provider.findUnique({ where: { providerId: id } });
    if (!provider) throw new UnauthorizedException('Account no longer exists');
    return {
      id,
      name: provider.name,
      email: provider.email,
      role,
      mobileNumber: provider.mobileNumber,
      profilePicture: provider.profilePicture,
      coverPicture: provider.coverPicture,
      bio: provider.bio,
      dateOfBirth: dateOnly(provider.dateOfBirth),
      nativeLanguage: provider.nativeLanguage,
      createdAt: provider.createdAt.toISOString(),
      gender: provider.gender,
      country: provider.country,
    };
  }

  async changePassword(id: number, role: AuthRole, dto: ChangePasswordDto) {
    const account =
      role === 'tourist'
        ? await this.prisma.tourist.findUnique({ where: { touristId: id }, select: { password: true } })
        : await this.prisma.provider.findUnique({ where: { providerId: id }, select: { password: true } });
    if (!account) throw new UnauthorizedException('Account no longer exists');

    if (!(await bcrypt.compare(dto.currentPassword, account.password))) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must be different from your current password');
    }

    const password = await bcrypt.hash(dto.newPassword, SALT_ROUNDS);
    if (role === 'tourist') {
      await this.prisma.tourist.update({ where: { touristId: id }, data: { password } });
    } else {
      await this.prisma.provider.update({ where: { providerId: id }, data: { password } });
    }
    return { message: 'Password updated' };
  }

  // Always gives the same answer, so the form cannot be used to find out who has an account.
  async requestPasswordReset(dto: ForgotPasswordDto) {
    const account = await this.findAccountByEmail(dto.role, dto.email.toLowerCase());
    if (account) {
      const token = await this.jwt.signAsync(
        { sub: account.id, role: dto.role, purpose: RESET_PURPOSE },
        { secret: this.resetSecret(account.password), expiresIn: `${RESET_MINUTES}m` },
      );
      const base = process.env.FRONTEND_URL || 'http://localhost:3000';
      await this.mail.sendPasswordReset({
        to: account.email,
        recipientName: account.name,
        resetUrl: `${base}/auth/reset-password?token=${encodeURIComponent(token)}`,
        minutesValid: RESET_MINUTES,
      });
    }
    return { message: RESET_MESSAGE };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const invalid = () => new BadRequestException('This reset link is invalid or has expired. Please request a new one.');

    // The token is only trusted after verification; decoding first just says which account to load.
    const claims = this.jwt.decode<{ sub?: unknown; role?: unknown; purpose?: unknown } | null>(dto.token);
    const role = claims?.role;
    if (!claims || claims.purpose !== RESET_PURPOSE || typeof claims.sub !== 'number' || (role !== 'tourist' && role !== 'provider')) {
      throw invalid();
    }

    const account = await this.findAccountById(role, claims.sub);
    if (!account) throw invalid();
    try {
      // Signed with the current password hash, so the link stops working once the password changes.
      await this.jwt.verifyAsync(dto.token, { secret: this.resetSecret(account.password) });
    } catch {
      throw invalid();
    }

    if (await bcrypt.compare(dto.password, account.password)) {
      throw new BadRequestException('Choose a password that is different from your old one');
    }

    const password = await bcrypt.hash(dto.password, SALT_ROUNDS);
    if (role === 'tourist') {
      await this.prisma.tourist.update({ where: { touristId: account.id }, data: { password } });
    } else {
      await this.prisma.provider.update({ where: { providerId: account.id }, data: { password } });
    }
    return { message: 'Your password has been reset. You can sign in now.', role };
  }

  private resetSecret(passwordHash: string) {
    return `${process.env.JWT_SECRET}:${RESET_PURPOSE}:${passwordHash}`;
  }

  private async findAccountByEmail(role: AuthRole, email: string) {
    if (role === 'tourist') {
      const tourist = await this.prisma.tourist.findUnique({ where: { email } });
      return tourist && { id: tourist.touristId, name: tourist.name, email: tourist.email, password: tourist.password };
    }
    const provider = await this.prisma.provider.findUnique({ where: { email } });
    return provider && { id: provider.providerId, name: provider.name, email: provider.email, password: provider.password };
  }

  private async findAccountById(role: AuthRole, id: number) {
    if (role === 'tourist') {
      const tourist = await this.prisma.tourist.findUnique({ where: { touristId: id } });
      return tourist && { id: tourist.touristId, password: tourist.password };
    }
    const provider = await this.prisma.provider.findUnique({ where: { providerId: id } });
    return provider && { id: provider.providerId, password: provider.password };
  }

  // Tourist and provider live in separate tables, so cross-table uniqueness is enforced here.
  private async assertEmailNotUsedByProvider(email: string) {
    if (await this.prisma.provider.findUnique({ where: { email }, select: { providerId: true } })) {
      throw new ConflictException('This email is already registered as a provider account');
    }
  }

  private async assertEmailNotUsedByTourist(email: string) {
    if (await this.prisma.tourist.findUnique({ where: { email }, select: { touristId: true } })) {
      throw new ConflictException('This email is already registered as a tourist account');
    }
  }

  // Social accounts get a random password nobody knows; the missing tourist details can be filled in later.
  private async signInSocialTourist(profile: SocialProfile) {
    const email = profile.email.toLowerCase();
    let tourist = await this.prisma.tourist.findUnique({ where: { email } });
    if (!tourist) {
      if (await this.prisma.provider.findUnique({ where: { email }, select: { providerId: true } })) {
        throw new ConflictException(
          'This Google email is already registered as a provider account. Please choose a different Google account.',
        );
      }
      try {
        tourist = await this.prisma.tourist.create({
          data: {
            name: profile.name?.trim() || email.split('@')[0],
            email,
            gender: '',
            country: '',
            mobileNumber: '',
            password: await bcrypt.hash(randomBytes(32).toString('hex'), SALT_ROUNDS),
            profilePicture: profile.picture,
          },
        });
      } catch (error) {
        this.rethrowDuplicate(error);
      }
    }
    assertNotBanned(tourist);
    return this.issueToken({ id: tourist.touristId, name: tourist.name, email: tourist.email, role: 'tourist' });
  }

  private async fetchGoogle<T>(url: string, bearer?: string): Promise<T> {
    let response: Response;
    try {
      response = await fetch(url, bearer ? { headers: { Authorization: `Bearer ${bearer}` } } : undefined);
    } catch {
      throw new ServiceUnavailableException('Could not reach Google. Please try again.');
    }
    if (!response.ok) throw new UnauthorizedException('Invalid Google token');
    return (await response.json()) as T;
  }

  private async assertPassword(password: string, hash?: string) {
    const valid = await bcrypt.compare(password, hash ?? DUMMY_HASH);
    if (!hash || !valid) throw new UnauthorizedException('Invalid email or password');
  }

  private async issueToken(user: AuthUser) {
    const token = await this.jwt.signAsync({ sub: user.id, role: user.role });
    return { token, user };
  }

  private rethrowDuplicate(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException('An account with this email already exists');
    }
    throw error;
  }
}
