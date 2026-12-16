import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CloudinaryService } from '../media/cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthRole, AuthService } from './auth.service';
import { UpdateProviderProfileDto, UpdateTouristProfileDto } from './dto/update-profile.dto';

@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async updateTourist(id: number, dto: UpdateTouristProfileDto) {
    const data: Prisma.TouristUpdateInput = {
      ...this.commonFields(dto),
      gender: dto.gender?.trim(),
      country: dto.country?.trim(),
      // Optional identity documents: blank clears them.
      passportNumber: dto.passportNumber === undefined ? undefined : dto.passportNumber.trim() || null,
      nic: dto.nic === undefined ? undefined : dto.nic.trim() || null,
    };
    await this.apply(() => this.prisma.tourist.update({ where: { touristId: id }, data }), data);
    return this.auth.getProfile(id, 'tourist');
  }

  async updateProvider(id: number, dto: UpdateProviderProfileDto) {
    const data: Prisma.ProviderUpdateInput = {
      ...this.commonFields(dto),
      gender: dto.gender?.trim(),
      country: dto.country?.trim(),
    };
    await this.apply(() => this.prisma.provider.update({ where: { providerId: id }, data }), data);
    return this.auth.getProfile(id, 'provider');
  }

  setPicture(id: number, role: AuthRole, file: Express.Multer.File | undefined) {
    return this.setImage('profile', id, role, file);
  }

  setCover(id: number, role: AuthRole, file: Express.Multer.File | undefined) {
    return this.setImage('cover', id, role, file);
  }

  removePicture(id: number, role: AuthRole) {
    return this.removeImage('profile', id, role);
  }

  removeCover(id: number, role: AuthRole) {
    return this.removeImage('cover', id, role);
  }

  private commonFields(dto: UpdateProviderProfileDto) {
    return {
      name: dto.name?.trim(),
      mobileNumber: dto.mobileNumber?.trim(),
      bio: dto.bio === undefined ? undefined : dto.bio.trim() || null,
      nativeLanguage: dto.nativeLanguage === undefined ? undefined : dto.nativeLanguage.trim() || null,
      dateOfBirth: this.parseBirthDate(dto.dateOfBirth),
    };
  }

  private parseBirthDate(value: string | undefined) {
    if (value === undefined) return undefined;
    if (!value) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value || date > new Date()) {
      throw new BadRequestException('dateOfBirth must be a valid date that is not in the future');
    }
    return date;
  }

  private async setImage(kind: 'profile' | 'cover', id: number, role: AuthRole, file: Express.Multer.File | undefined) {
    if (!file) throw new BadRequestException('Choose an image to upload (field name "file")');

    const publicId = `${role}-${id}`;
    const previousUrl = await this.currentImage(kind, id, role);
    const url =
      kind === 'profile'
        ? await this.cloudinary.uploadProfilePicture(file.buffer, publicId)
        : await this.cloudinary.uploadCoverPicture(file.buffer, publicId);
    const profile = await this.saveImage(kind, id, role, url);
    // A Cloudinary upload replaces the old image under the same public id; a local file has a new name each time.
    if (previousUrl && previousUrl !== url) await this.cloudinary.deleteAccountImage(kind, publicId, previousUrl, true);
    return profile;
  }

  private async removeImage(kind: 'profile' | 'cover', id: number, role: AuthRole) {
    const previousUrl = await this.currentImage(kind, id, role);
    const profile = await this.saveImage(kind, id, role, null);
    await this.cloudinary.deleteAccountImage(kind, `${role}-${id}`, previousUrl);
    return profile;
  }

  private async currentImage(kind: 'profile' | 'cover', id: number, role: AuthRole) {
    const select = { profilePicture: true, coverPicture: true } as const;
    const row =
      role === 'tourist'
        ? await this.prisma.tourist.findUnique({ where: { touristId: id }, select })
        : await this.prisma.provider.findUnique({ where: { providerId: id }, select });
    return (kind === 'profile' ? row?.profilePicture : row?.coverPicture) ?? null;
  }

  private async saveImage(kind: 'profile' | 'cover', id: number, role: AuthRole, url: string | null) {
    const data = kind === 'profile' ? { profilePicture: url } : { coverPicture: url };
    await this.apply(
      () =>
        role === 'tourist'
          ? this.prisma.tourist.update({ where: { touristId: id }, data })
          : this.prisma.provider.update({ where: { providerId: id }, data }),
      data,
    );
    return this.auth.getProfile(id, role);
  }

  private async apply(update: () => Promise<unknown>, data: Record<string, unknown>) {
    if (Object.values(data).every((value) => value === undefined)) {
      throw new BadRequestException('No changes provided');
    }
    try {
      await update();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new UnauthorizedException('Account no longer exists');
      }
      throw error;
    }
  }
}
