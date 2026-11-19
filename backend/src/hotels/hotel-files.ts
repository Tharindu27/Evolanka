import { BadRequestException } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PHOTOS = 20;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Property photos uploaded during hotel registration or photo updates.
export const hotelPhotos = () =>
  FilesInterceptor('photos', MAX_PHOTOS, {
    limits: { fileSize: MAX_BYTES, files: MAX_PHOTOS },
    fileFilter: (_req, file, callback) =>
      TYPES.includes(file.mimetype)
        ? callback(null, true)
        : callback(new BadRequestException('Hotel photos must be JPG, PNG or WebP images'), false),
  });

