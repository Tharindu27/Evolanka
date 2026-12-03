import { BadRequestException } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

// The optional company logo and SLTDA registration document of a rental application.
export const rentalFiles = () =>
  FileFieldsInterceptor(
    [
      { name: 'logo', maxCount: 1 },
      { name: 'registration', maxCount: 1 },
    ],
    {
      limits: { fileSize: MAX_BYTES, files: 2 },
      fileFilter: (_req, file, callback) =>
        TYPES.includes(file.mimetype)
          ? callback(null, true)
          : callback(new BadRequestException('Documents must be JPG, PNG, WebP or PDF files'), false),
    },
  );
