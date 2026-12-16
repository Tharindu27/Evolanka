import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { PUBLIC_FOLDER, StorageService } from '../storage/storage.service';

// Public ids of files kept on local disk start with this, so clean-up knows where to delete them from.
const LOCAL_PREFIX = 'local:';

// The real type of an upload, read from its first bytes. Only formats the upload endpoints accept are recognised.
function sniffMimeType(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buffer.toString('ascii', 4, 8) === 'ftyp') return buffer.toString('ascii', 8, 10) === 'qt' ? 'video/quicktime' : 'video/mp4';
  if (buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'video/webm';
  return null;
}

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);

  constructor(private readonly storage: StorageService) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  // Uploads go to Cloudinary when it is configured. Without its keys (local development) files are kept in the
// local uploads folder instead and served at /uploads, so uploads still work.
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
  // previousUrl is the address that was stored; a file kept on local disk is deleted from there.
  // localOnly: only a local file is deleted (used after a replacement, where Cloudinary already overwrote the old one).
  async deleteAccountImage(kind: 'profile' | 'cover', publicId: string, previousUrl?: string | null, localOnly = false): Promise<void> {
    const localPath = this.storage.pathFromPublicUrl(previousUrl);
    if (localPath) {
      await this.storage.remove([localPath]);
      return;
    }
    if (localOnly || !this.isConfigured()) return;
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
    if (!this.isConfigured()) return (await this.saveLocally(buffer, folder, 'image')).url;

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
    if (!this.isConfigured()) return this.saveLocally(buffer, 'evolanka/locations', 'image');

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
    if (!this.isConfigured()) return this.saveLocally(buffer, 'evolanka/posts', kind === 'IMAGE' ? 'image' : 'video');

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
    const remote = items.filter((item) => !item.publicId.startsWith(LOCAL_PREFIX));
    await this.removeLocal(items.map((item) => item.publicId));
    await Promise.all(
      remote.map((item) =>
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
    await this.removeLocal(publicIds);
    await Promise.all(
      publicIds.filter((publicId) => !publicId.startsWith(LOCAL_PREFIX)).map((publicId) =>
        cloudinary.uploader.destroy(publicId, { invalidate: true }).catch((error: unknown) => {
          this.logger.warn(`Could not delete image ${publicId}: ${(error as { message?: string })?.message ?? error}`);
        }),
      ),
    );
  }

  private isConfigured() {
    const { cloud_name, api_key, api_secret } = cloudinary.config();
    return Boolean(cloud_name && api_key && api_secret);
  }

  // The type is checked from the file's bytes, so a renamed file of another kind is refused.
  private async saveLocally(buffer: Buffer, folder: string, kind: 'image' | 'video'): Promise<{ url: string; publicId: string }> {
    const mimetype = sniffMimeType(buffer);
    if (!mimetype?.startsWith(`${kind}/`)) {
      throw new BadRequestException(kind === 'image' ? 'Upload a JPG, PNG or WebP image' : 'Upload an MP4, WebM or MOV video');
    }
    try {
      const path = await this.storage.save({ buffer, mimetype }, `${PUBLIC_FOLDER}/${folder.replace(/^evolanka\//, '')}`);
      return { url: this.storage.publicUrl(path)!, publicId: `${LOCAL_PREFIX}${path}` };
    } catch (error) {
      this.logger.error(`Local upload failed: ${(error as { message?: string })?.message ?? error}`);
      throw new ServiceUnavailableException('Could not save the upload. Please try again.');
    }
  }

  private async removeLocal(publicIds: string[]) {
    const paths = publicIds.filter((id) => id.startsWith(LOCAL_PREFIX)).map((id) => id.slice(LOCAL_PREFIX.length));
    if (paths.length) await this.storage.remove(paths);
  }
}
