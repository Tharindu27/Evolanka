import { Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'node:crypto';
import { PRIVATE_FOLDER, PUBLIC_FOLDER, StorageService } from '../storage/storage.service';

type UploadedDocument = { buffer: Buffer; mimetype: string };
type CloudinaryAsset = { resourceType: 'image' | 'raw'; deliveryType: 'upload' | 'authenticated'; publicId: string; format: string };

// Cloudinary delivery URL: /<cloud>/<resource type>/<delivery type>/[s--signature--/][v123/]<public id>[.<format>]
const DELIVERY_URL = /^https:\/\/res\.cloudinary\.com\/[^/]+\/(image|raw)\/(upload|authenticated)\/(?:s--[^/]+--\/)?(?:v\d+\/)?(.+)$/;

// Application documents of tour guides and rental services. The file goes to Cloudinary and only its URL is kept in
// the database. Public files (profile photo, logo) are normal uploads; ID, licence and registration documents are
// "authenticated" assets, so their URL alone does not open them: the API fetches them with a short-lived signed link.
// Rows saved before the move to Cloudinary hold a path in the local uploads folder, and are still read from there.
@Injectable()
export class ProviderDocumentsService {
  private readonly logger = new Logger(ProviderDocumentsService.name);

  constructor(private readonly storage: StorageService) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  async save(file: UploadedDocument, folder: string, isPublic: boolean): Promise<string> {
    // Without Cloudinary keys (local development) the file is kept in the local uploads folder, which read,
    // publicUrl and remove already handle.
    if (!this.isConfigured()) return this.storage.save(file, `${isPublic ? PUBLIC_FOLDER : PRIVATE_FOLDER}/${folder}`);
    const isPdf = file.mimetype === 'application/pdf';

    try {
      const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            {
              folder: `evolanka/${folder}`,
              // Raw assets keep their extension in the public id; PDFs go up as raw so delivery is not blocked.
              public_id: isPdf ? `${randomUUID()}.pdf` : randomUUID(),
              resource_type: isPdf ? 'raw' : 'image',
              type: isPublic ? 'upload' : 'authenticated',
              ...(isPdf
                ? {}
                : {
                    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
                    transformation: [{ width: isPublic ? 1024 : 2400, height: isPublic ? 1024 : 2400, crop: 'limit', quality: 'auto' }],
                  }),
            },
            (error, uploaded) => (error || !uploaded ? reject(error) : resolve(uploaded)),
          )
          .end(file.buffer);
      });
      // Cloudinary signs the URL of an authenticated image; the stored one must not open the file by itself.
      return isPublic ? result.secure_url : result.secure_url.replace(/\/s--[^/]+--\//, '/');
    } catch (error) {
      this.logger.error(`Document upload failed: ${(error as { message?: string })?.message ?? error}`);
      throw new ServiceUnavailableException('Could not upload the documents. Please try again.');
    }
  }

  async read(url: string): Promise<Buffer> {
    const asset = this.parse(url);
    if (!asset) {
      try {
        return await this.storage.read(url);
      } catch {
        throw new NotFoundException('Document file is missing');
      }
    }

    const link =
      asset.deliveryType === 'upload'
        ? url
        : cloudinary.utils.private_download_url(asset.publicId, asset.format, {
            resource_type: asset.resourceType,
            type: 'authenticated',
            expires_at: Math.floor(Date.now() / 1000) + 60,
          });
    const response = await fetch(link).catch(() => null);
    if (!response?.ok) {
      this.logger.warn(`Could not fetch document ${asset.publicId}: ${response?.status ?? 'network error'}`);
      throw new NotFoundException('Document file is missing');
    }
    return Buffer.from(await response.arrayBuffer());
  }

  // The address a browser can load, for public files only.
  publicUrl(url: string | null | undefined) {
    if (!url) return null;
    const asset = this.parse(url);
    if (!asset) return this.storage.publicUrl(url);
    return asset.deliveryType === 'upload' ? url : null;
  }

  // Best effort: a failed clean-up must never fail the request that triggered it.
  async remove(url: string) {
    const asset = this.parse(url);
    if (!asset) return this.storage.remove([url]);
    try {
      await cloudinary.uploader.destroy(asset.publicId, {
        invalidate: true,
        resource_type: asset.resourceType,
        type: asset.deliveryType,
      });
    } catch (error) {
      this.logger.warn(`Could not delete document ${asset.publicId}: ${(error as { message?: string })?.message ?? error}`);
    }
  }

  private parse(url: string): CloudinaryAsset | null {
    const match = DELIVERY_URL.exec(url);
    if (!match) return null;
    const [, resourceType, deliveryType, path] = match as unknown as [string, CloudinaryAsset['resourceType'], CloudinaryAsset['deliveryType'], string];
    if (resourceType === 'raw') return { resourceType, deliveryType, publicId: path, format: '' };
    const dot = path.lastIndexOf('.');
    return dot > 0
      ? { resourceType, deliveryType, publicId: path.slice(0, dot), format: path.slice(dot + 1) }
      : { resourceType, deliveryType, publicId: path, format: '' };
  }

  private isConfigured() {
    const { cloud_name, api_key, api_secret } = cloudinary.config();
    return Boolean(cloud_name && api_key && api_secret);
  }
}
