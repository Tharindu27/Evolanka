import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';

// publicId prefix for photos hosted elsewhere (seeded from Wikimedia Commons), not in Cloudinary.
export const EXTERNAL_PHOTO_PREFIX = 'external:';

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);

  constructor() {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  // Re-uploading with the same publicId replaces the old image, so no orphaned files pile up.
  uploadProfilePicture(buffer: Buffer, publicId: string): Promise<string> {
    return this.uploadAccountImage(buffer, 'evolanka/profile-pictures', publicId, {
      width: 512,
      height: 512,
      crop: 'fill',
      gravity: 'auto',
      quality: 'auto',
    });
  }

  uploadCoverPicture(buffer: Buffer, publicId: string): Promise<string> {
    return this.uploadAccountImage(buffer, 'evolanka/cover-pictures', publicId, {
      width: 1600,
      height: 480,
      crop: 'fill',
      gravity: 'auto',
      quality: 'auto',
    });
  }

  // Best effort: the database is the source of truth, so a failed cleanup must not block removal.
  async deleteAccountImage(kind: 'profile' | 'cover', publicId: string): Promise<void> {
    const { cloud_name, api_key, api_secret } = cloudinary.config();
    if (!cloud_name || !api_key || !api_secret) return;
    const folder = kind === 'profile' ? 'evolanka/profile-pictures' : 'evolanka/cover-pictures';
    try {
      await cloudinary.uploader.destroy(`${folder}/${publicId}`, { invalidate: true });
    } catch (error) {
      this.logger.warn(`Account image cleanup failed: ${(error as { message?: string })?.message ?? error}`);
    }
  }

  private async uploadAccountImage(
    buffer: Buffer,
    folder: string,
    publicId: string,
    transformation: Record<string, string | number>,
  ): Promise<string> {
    const { cloud_name, api_key, api_secret } = cloudinary.config();
    if (!cloud_name || !api_key || !api_secret) {
      throw new ServiceUnavailableException('Image uploads are not configured');
    }

    try {
      const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            {
              folder,
              public_id: publicId,
              overwrite: true,
              invalidate: true,
              resource_type: 'image',
              allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
              transformation: [transformation],
            },
            (error, uploaded) => (error || !uploaded ? reject(error) : resolve(uploaded)),
          )
          .end(buffer);
      });
      return result.secure_url;
    } catch (error) {
      this.logger.error(`Account image upload failed: ${(error as { message?: string })?.message ?? error}`);
      throw new ServiceUnavailableException('Could not upload the image. Please try again.');
    }
  }

  // Location photos are kept large enough for a gallery but capped so a huge original is not stored as-is.
  async uploadLocationImage(buffer: Buffer): Promise<{ url: string; publicId: string }> {
    const { cloud_name, api_key, api_secret } = cloudinary.config();
    if (!cloud_name || !api_key || !api_secret) {
      throw new ServiceUnavailableException('Image uploads are not configured');
    }

    try {
      const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            {
              folder: 'evolanka/locations',
              resource_type: 'image',
              allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
              transformation: [{ width: 1920, height: 1920, crop: 'limit', quality: 'auto' }],
            },
            (error, uploaded) => (error || !uploaded ? reject(error) : resolve(uploaded)),
          )
          .end(buffer);
      });
      return { url: result.secure_url, publicId: result.public_id };
    } catch (error) {
      this.logger.error(`Location image upload failed: ${(error as { message?: string })?.message ?? error}`);
      throw new ServiceUnavailableException('Could not upload the images. Please try again.');
    }
  }

  // Post photos and videos for the social feed; images are capped, videos are stored as uploaded.
  async uploadPostMedia(buffer: Buffer, kind: 'IMAGE' | 'VIDEO'): Promise<{ url: string; publicId: string }> {
    const { cloud_name, api_key, api_secret } = cloudinary.config();
    if (!cloud_name || !api_key || !api_secret) {
      throw new ServiceUnavailableException('Media uploads are not configured');
    }

    try {
      const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            kind === 'IMAGE'
              ? {
                  folder: 'evolanka/posts',
                  resource_type: 'image',
                  allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
                  transformation: [{ width: 1920, height: 1920, crop: 'limit', quality: 'auto' }],
                }
              : { folder: 'evolanka/posts', resource_type: 'video' },
            (error, uploaded) => (error || !uploaded ? reject(error) : resolve(uploaded)),
          )
          .end(buffer);
      });
      return { url: result.secure_url, publicId: result.public_id };
    } catch (error) {
      this.logger.error(`Post media upload failed: ${(error as { message?: string })?.message ?? error}`);
      throw new ServiceUnavailableException('Could not upload the media. Please try again.');
    }
  }

  async deleteMedia(items: { publicId: string; type: 'IMAGE' | 'VIDEO' }[]) {
    await Promise.all(
      items.map((item) =>
        cloudinary.uploader
          .destroy(item.publicId, { invalidate: true, resource_type: item.type === 'VIDEO' ? 'video' : 'image' })
          .catch((error: unknown) => {
            this.logger.warn(`Could not delete media ${item.publicId}: ${(error as { message?: string })?.message ?? error}`);
          }),
      ),
    );
  }

  // Best effort: a failed clean-up must never fail the request that triggered it.
  async deleteImages(publicIds: string[]) {
    await Promise.all(
      // Seeded photos link to Wikimedia Commons; there is nothing in Cloudinary to delete.
      publicIds
        .filter((publicId) => !publicId.startsWith(EXTERNAL_PHOTO_PREFIX))
        .map((publicId) =>
        cloudinary.uploader.destroy(publicId, { invalidate: true }).catch((error: unknown) => {
          this.logger.warn(`Could not delete image ${publicId}: ${(error as { message?: string })?.message ?? error}`);
        }),
      ),
    );
  }
}
