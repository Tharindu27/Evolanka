import { BadRequestException } from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';

export const MAX_POST_MEDIA = 10;
const MEDIA_MAX_BYTES = 50 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

export const isVideoFile = (file: Express.Multer.File) => VIDEO_TYPES.includes(file.mimetype);

export const postMedia = () =>
  FilesInterceptor('media', MAX_POST_MEDIA, {
    limits: { fileSize: MEDIA_MAX_BYTES, files: MAX_POST_MEDIA },
    fileFilter: (_req, file, callback) =>
      [...IMAGE_TYPES, ...VIDEO_TYPES].includes(file.mimetype)
        ? callback(null, true)
        : callback(new BadRequestException('Post media must be JPG, PNG, WebP, MP4, WebM or MOV files'), false),
  });

export const storyImage = () =>
  FileInterceptor('image', {
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) =>
      IMAGE_TYPES.includes(file.mimetype)
        ? callback(null, true)
        : callback(new BadRequestException('Story photos must be JPG, PNG or WebP images'), false),
  });
