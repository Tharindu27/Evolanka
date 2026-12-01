import { BadRequestException } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';

export const MAX_POST_MEDIA = 10;
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const VIDEO_MAX_BYTES = 50 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

// Up to ten photos or videos per post, each checked before it is stored.
export const postMedia = () =>
  FilesInterceptor('media', MAX_POST_MEDIA, {
    limits: { fileSize: VIDEO_MAX_BYTES, files: MAX_POST_MEDIA },
    fileFilter: (_req, file, callback) =>
      [...IMAGE_TYPES, ...VIDEO_TYPES].includes(file.mimetype)
        ? callback(null, true)
        : callback(new BadRequestException('Post media must be JPG, PNG, WebP, MP4, WebM or MOV files'), false),
  });
