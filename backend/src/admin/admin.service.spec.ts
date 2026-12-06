import { BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminService } from './admin.service';

// @nestjs/jwt v12 is ESM-only and jest runs CommonJS.
jest.mock('@nestjs/jwt', () => ({ JwtService: class JwtService {} }));

describe('AdminService password reset', () => {
  let service: AdminService;
  const prisma = { admin: { findUnique: jest.fn(), update: jest.fn() } };
  const jwt = { signAsync: jest.fn().mockResolvedValue('reset-token'), decode: jest.fn(), verifyAsync: jest.fn() };
  const mail = { sendPasswordReset: jest.fn().mockResolvedValue(true) };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        { provide: MailService, useValue: mail },
      ],
    }).compile();
    service = module.get(AdminService);
  });

  it('emails an admin reset link to a known admin', async () => {
    prisma.admin.findUnique.mockResolvedValue({ adminId: 2, name: 'Nimal', email: 'nimal@evolanka.com', password: 'hash-1', isBootstrap: false });

    const result = await service.requestPasswordReset({ email: ' Nimal@Evolanka.com ' });

    expect(prisma.admin.findUnique).toHaveBeenCalledWith({ where: { email: 'nimal@evolanka.com' } });
    expect(jwt.signAsync).toHaveBeenCalledWith(
      { sub: 2, role: 'admin', purpose: 'admin-password-reset' },
      expect.objectContaining({ secret: expect.stringContaining('hash-1'), expiresIn: '30m' }),
    );
    expect(mail.sendPasswordReset).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'nimal@evolanka.com',
        accountLabel: 'admin',
        resetUrl: expect.stringContaining('/admin/reset-password?token=reset-token'),
      }),
    );
    expect(result.message).toMatch(/If an admin account exists/);
  });

  it('sends nothing for an unknown email or the seeded default account, with the same answer', async () => {
    prisma.admin.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ adminId: 1, isBootstrap: true, password: 'h' });

    const unknown = await service.requestPasswordReset({ email: 'x@example.com' });
    const bootstrap = await service.requestPasswordReset({ email: 'admin@evolanka.com' });

    expect(mail.sendPasswordReset).not.toHaveBeenCalled();
    expect(unknown).toEqual(bootstrap);
  });

  it('saves the new password when the link is valid', async () => {
    const oldHash = await bcrypt.hash('old-password', 4);
    jwt.decode.mockReturnValue({ sub: 2, role: 'admin', purpose: 'admin-password-reset' });
    jwt.verifyAsync.mockResolvedValue({});
    prisma.admin.findUnique.mockResolvedValue({ adminId: 2, password: oldHash, isBootstrap: false });

    await service.resetPassword({ token: 't', password: 'brand-new-pass' });

    expect(jwt.verifyAsync).toHaveBeenCalledWith('t', { secret: expect.stringContaining(oldHash) });
    expect(await bcrypt.compare('brand-new-pass', prisma.admin.update.mock.calls[0][0].data.password)).toBe(true);
  });

  it('rejects an expired or already-used link', async () => {
    jwt.decode.mockReturnValue({ sub: 2, role: 'admin', purpose: 'admin-password-reset' });
    jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    prisma.admin.findUnique.mockResolvedValue({ adminId: 2, password: 'h', isBootstrap: false });

    await expect(service.resetPassword({ token: 't', password: 'brand-new-pass' })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.admin.update).not.toHaveBeenCalled();
  });

  it('does not accept a tourist/provider reset link or a sign-in token', async () => {
    jwt.decode.mockReturnValueOnce({ sub: 2, role: 'tourist', purpose: 'password-reset' }).mockReturnValueOnce({ sub: 2, role: 'admin' });

    await expect(service.resetPassword({ token: 'a', password: 'brand-new-pass' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.resetPassword({ token: 'b', password: 'brand-new-pass' })).rejects.toBeInstanceOf(BadRequestException);
  });
});
