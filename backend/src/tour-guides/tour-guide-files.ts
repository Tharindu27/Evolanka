import { BadRequestException } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

// The optional profile photo, ID document and guide licence of an application.
export const tourGuideFiles = () =>
  FileFieldsInterceptor(
    [
      { name: 'photo', maxCount: 1 },
      { name: 'id', maxCount: 1 },
      { name: 'license', maxCount: 1 },
    ],
    {
      limits: { fileSize: MAX_BYTES, files: 3 },
      fileFilter: (_req, file, callback) =>
        TYPES.includes(file.mimetype)
          ? callback(null, true)
          : callback(new BadRequestException('Documents must be JPG, PNG, WebP or PDF files'), false),
    },
  );
