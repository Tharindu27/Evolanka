import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

// @nestjs/jwt v12 is ESM-only and jest runs CommonJS.
jest.mock('@nestjs/jwt', () => ({ JwtService: class JwtService {} }));

describe('AuthService', () => {
  let service: AuthService;
  const prisma = {
    tourist: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    provider: { create: jest.fn(), findUnique: jest.fn() },
  };
  const jwt = {
    signAsync: jest.fn().mockResolvedValue('signed-token'),
    decode: jest.fn(),
    verifyAsync: jest.fn(),
  };
  const mail = { sendPasswordReset: jest.fn().mockResolvedValue(true) };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        { provide: MailService, useValue: mail },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('hashes the password and returns a token on tourist register', async () => {
    prisma.tourist.create.mockImplementation(({ data }) => Promise.resolve({ touristId: 1, ...data }));

    const result = await service.registerTourist({
      name: 'Amaya',
      email: 'Amaya@Example.com',
      gender: 'female',
      country: 'Sri Lanka',
      mobileNumber: '0771234567',
      password: 'secret123',
    });

    const stored = prisma.tourist.create.mock.calls[0][0].data;
    expect(stored.email).toBe('amaya@example.com');
    expect(stored.password).not.toBe('secret123');
    expect(await bcrypt.compare('secret123', stored.password)).toBe(true);
    expect(result).toMatchObject({ token: 'signed-token', user: { id: 1, role: 'tourist' } });
  });

  it('maps a duplicate email to a conflict', async () => {
    prisma.provider.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'test' }),
    );

    await expect(
      service.registerProvider({ name: 'Hill Co', email: 'a@b.com', mobileNumber: '0711111111', password: 'secret123' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a tourist register when the email belongs to a provider', async () => {
    prisma.provider.findUnique.mockResolvedValueOnce({ providerId: 9 });

    await expect(
      service.registerTourist({
        name: 'Amaya',
        email: 'Shared@Example.com',
        gender: 'female',
        country: 'Sri Lanka',
        mobileNumber: '0771234567',
        password: 'secret123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.tourist.create).not.toHaveBeenCalled();
  });

  it('rejects a provider register when the email belongs to a tourist', async () => {
    prisma.tourist.findUnique.mockResolvedValueOnce({ touristId: 3 });

    await expect(
      service.registerProvider({ name: 'Hill Co', email: 'shared@example.com', mobileNumber: '0711111111', password: 'secret123' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.provider.create).not.toHaveBeenCalled();
  });

  it('rejects login for an unknown email or wrong password', async () => {
    prisma.tourist.findUnique.mockResolvedValueOnce(null);
    await expect(service.loginTourist({ email: 'x@y.com', password: 'secret123' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    prisma.tourist.findUnique.mockResolvedValueOnce({
      touristId: 2,
      name: 'Liam',
      email: 'liam@example.com',
      password: await bcrypt.hash('right-pass1', 4),
    });
    await expect(service.loginTourist({ email: 'liam@example.com', password: 'wrong-pass1' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('logs a provider in with the correct password', async () => {
    prisma.provider.findUnique.mockResolvedValue({
      providerId: 5,
      name: 'Lanka Wheels',
      email: 'lw@example.com',
      password: await bcrypt.hash('right-pass1', 4),
    });

    const result = await service.loginProvider({ email: 'lw@example.com', password: 'right-pass1' });
    expect(result).toMatchObject({ token: 'signed-token', user: { id: 5, role: 'provider' } });
  });

  describe('password reset', () => {
    it('emails a reset link for a known account, signed with the current password hash', async () => {
      prisma.tourist.findUnique.mockResolvedValue({ touristId: 3, name: 'Amaya', email: 'amaya@example.com', password: 'hash-1' });

      const result = await service.requestPasswordReset({ email: 'Amaya@Example.com', role: 'tourist' });

      expect(prisma.tourist.findUnique).toHaveBeenCalledWith({ where: { email: 'amaya@example.com' } });
      expect(jwt.signAsync).toHaveBeenCalledWith(
        { sub: 3, role: 'tourist', purpose: 'password-reset' },
        expect.objectContaining({ secret: expect.stringContaining('hash-1'), expiresIn: '30m' }),
      );
      expect(mail.sendPasswordReset).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'amaya@example.com', resetUrl: expect.stringContaining('/auth/reset-password?token=signed-token') }),
      );
      expect(result.message).toMatch(/If an account exists/);
    });

    it('gives the same answer and sends nothing for an unknown email', async () => {
      prisma.provider.findUnique.mockResolvedValue(null);

      const result = await service.requestPasswordReset({ email: 'nobody@example.com', role: 'provider' });

      expect(mail.sendPasswordReset).not.toHaveBeenCalled();
      expect(result.message).toMatch(/If an account exists/);
    });

    it('saves the new hashed password when the token is valid', async () => {
      const oldHash = await bcrypt.hash('old-pass1', 4);
      jwt.decode.mockReturnValue({ sub: 3, role: 'tourist', purpose: 'password-reset' });
      jwt.verifyAsync.mockResolvedValue({});
      prisma.tourist.findUnique.mockResolvedValue({ touristId: 3, password: oldHash });

      await service.resetPassword({ token: 't', password: 'new-pass1' });

      expect(jwt.verifyAsync).toHaveBeenCalledWith('t', { secret: expect.stringContaining(oldHash) });
      const saved = prisma.tourist.update.mock.calls[0][0].data.password;
      expect(await bcrypt.compare('new-pass1', saved)).toBe(true);
    });

    it('rejects a token that fails verification (expired, or already used)', async () => {
      jwt.decode.mockReturnValue({ sub: 3, role: 'tourist', purpose: 'password-reset' });
      jwt.verifyAsync.mockRejectedValue(new Error('invalid signature'));
      prisma.tourist.findUnique.mockResolvedValue({ touristId: 3, password: 'hash-2' });

      await expect(service.resetPassword({ token: 't', password: 'new-pass1' })).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.tourist.update).not.toHaveBeenCalled();
    });

    it('rejects a normal sign-in token used as a reset link', async () => {
      jwt.decode.mockReturnValue({ sub: 3, role: 'tourist' });

      await expect(service.resetPassword({ token: 't', password: 'new-pass1' })).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
