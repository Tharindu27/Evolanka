import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

export const PUBLIC_FOLDER = 'public';
export const PRIVATE_FOLDER = 'private';

// Stores uploads on local disk. Everything under "public/" is served at /uploads;
// everything under "private/" is only reachable through authenticated endpoints.
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  readonly root = resolve(process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads'));

  // The file name is generated and the extension comes from the checked mime type, never from the upload.
  async save(file: { buffer: Buffer; mimetype: string }, folder: string): Promise<string> {
    const extension = EXTENSIONS[file.mimetype] ?? '';
    const relativePath = `${folder}/${randomUUID()}${extension}`;
    const target = this.resolvePath(relativePath);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.buffer);
    return relativePath;
  }

  read(relativePath: string) {
    return readFile(this.resolvePath(relativePath));
  }

  // Best effort: a failed clean-up must never fail the request that triggered it.
  async remove(relativePaths: string[]) {
    await Promise.all(
      relativePaths.map((relativePath) =>
        unlink(this.resolvePath(relativePath)).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') this.logger.warn(`Could not delete ${relativePath}: ${error.message}`);
        }),
      ),
    );
  }

  // Null for private files, which have no public address.
  publicUrl(relativePath: string | null | undefined) {
    if (!relativePath?.startsWith(`${PUBLIC_FOLDER}/`)) return null;
    const base = (process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT ?? 4000}`).replace(/\/$/, '');
    return `${base}/uploads/${relativePath.slice(PUBLIC_FOLDER.length + 1)}`;
  }

  // The reverse of publicUrl: the stored path of a file this server serves, or null for any other address.
  pathFromPublicUrl(url: string | null | undefined) {
    const base = (process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT ?? 4000}`).replace(/\/$/, '');
    const prefix = `${base}/uploads/`;
    if (!url?.startsWith(prefix)) return null;
    const rest = url.slice(prefix.length).split(/[?#]/)[0];
    return rest && !rest.split('/').includes('..') ? `${PUBLIC_FOLDER}/${rest}` : null;
  }

  private resolvePath(relativePath: string) {
    const target = resolve(this.root, relativePath);
    if (!target.startsWith(this.root + sep)) throw new Error('Invalid storage path');
    return target;
  }
}
