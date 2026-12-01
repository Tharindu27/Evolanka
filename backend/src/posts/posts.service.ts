import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PostAuthor, PostVisibility, type Post, type PostMedia, type Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuthRole } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { PUBLIC_FOLDER, StorageService } from '../storage/storage.service';
import { PostInputDto, PostUpdateDto } from './dto/post.dto';
import { IMAGE_MAX_BYTES, MAX_POST_MEDIA } from './post-media';

type Owner = { id: number; role: AuthRole };
type PostWithRelations = Post & {
  media: PostMedia[];
  tourist: { name: string; profilePicture: string | null } | null;
  provider: { name: string; profilePicture: string | null } | null;
};

const include = {
  media: { orderBy: { position: 'asc' } },
  tourist: { select: { name: true, profilePicture: true } },
  provider: { select: { name: true, profilePicture: true } },
} satisfies Prisma.PostInclude;

const clean = (value?: string | null) => value?.trim() ?? '';
const cleanList = (values: string[] = []) => [...new Set(values.map((value) => value.trim().replace(/^#/, '')).filter(Boolean))];

const ownedBy = (owner: Owner): Prisma.PostWhereInput =>
  owner.role === 'tourist' ? { touristId: owner.id } : { providerId: owner.id };

@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async listMine(owner: Owner) {
    const posts = await this.prisma.post.findMany({ where: ownedBy(owner), include, orderBy: { createdAt: 'desc' } });
    return posts.map((post) => this.view(post));
  }

  async listPublic() {
    const posts = await this.prisma.post.findMany({ where: { visibility: PostVisibility.PUBLIC }, include, orderBy: { createdAt: 'desc' }, take: 100 });
    return posts.map((post) => this.view(post));
  }

  async create(owner: Owner, raw: string, files: Express.Multer.File[]) {
    const input = await this.parse(PostInputDto, raw);
    this.assertFiles(files);
    if (!clean(input.caption) && files.length === 0) throw new BadRequestException('Add a caption or at least one photo or video');
    await this.assertAccount(owner);

    const stored = await this.storeFiles(files);
    try {
      const post = await this.prisma.post.create({
        data: {
          authorType: owner.role === 'tourist' ? PostAuthor.TOURIST : PostAuthor.PROVIDER,
          ...(owner.role === 'tourist' ? { touristId: owner.id } : { providerId: owner.id }),
          caption: clean(input.caption),
          location: clean(input.location),
          tags: cleanList(input.tags),
          serviceType: clean(input.serviceType) || null,
          serviceName: clean(input.serviceName) || null,
          visibility: input.visibility ?? PostVisibility.PUBLIC,
          media: { create: stored.map((item, position) => ({ ...item, position })) },
        },
        include,
      });
      return this.view(post);
    } catch (error) {
      await this.storage.remove(stored.map((item) => item.storagePath));
      throw error;
    }
  }

  async update(owner: Owner, id: number, raw: string, files: Express.Multer.File[]) {
    const input = await this.parse(PostUpdateDto, raw);
    this.assertFiles(files);
    const post = await this.findOwned(owner, id);

    const keep = input.keepMediaIds === undefined ? post.media : post.media.filter((item) => input.keepMediaIds?.includes(item.mediaId));
    const removed = post.media.filter((item) => !keep.includes(item));
    if (keep.length + files.length > MAX_POST_MEDIA) throw new BadRequestException(`A post can have at most ${MAX_POST_MEDIA} photos or videos`);

    const caption = input.caption === undefined ? post.caption : clean(input.caption);
    if (!caption && keep.length + files.length === 0) throw new BadRequestException('Add a caption or at least one photo or video');

    const stored = await this.storeFiles(files);
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        await tx.postMedia.deleteMany({ where: { mediaId: { in: removed.map((item) => item.mediaId) } } });
        const position = Math.max(-1, ...keep.map((item) => item.position)) + 1;
        return tx.post.update({
          where: { postId: id },
          data: {
            caption,
            ...(input.location !== undefined && { location: clean(input.location) }),
            ...(input.tags !== undefined && { tags: cleanList(input.tags) }),
            ...(input.serviceType !== undefined && { serviceType: clean(input.serviceType) || null }),
            ...(input.serviceName !== undefined && { serviceName: clean(input.serviceName) || null }),
            ...(input.visibility !== undefined && { visibility: input.visibility }),
            media: { create: stored.map((item, index) => ({ ...item, position: position + index })) },
          },
          include,
        });
      });
      await this.storage.remove(removed.map((item) => item.storagePath));
      return this.view(updated);
    } catch (error) {
      await this.storage.remove(stored.map((item) => item.storagePath));
      throw error;
    }
  }

  async remove(owner: Owner, id: number) {
    const post = await this.findOwned(owner, id);
    await this.prisma.post.delete({ where: { postId: id } });
    await this.storage.remove(post.media.map((item) => item.storagePath));
    return { deleted: true };
  }

  private async findOwned(owner: Owner, id: number) {
    const post = await this.prisma.post.findFirst({ where: { postId: id, ...ownedBy(owner) }, include });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  private async assertAccount(owner: Owner) {
    const exists =
      owner.role === 'tourist'
        ? await this.prisma.tourist.findUnique({ where: { touristId: owner.id }, select: { touristId: true } })
        : await this.prisma.provider.findUnique({ where: { providerId: owner.id }, select: { providerId: true } });
    if (!exists) throw new NotFoundException('This account no longer exists');
  }

  private assertFiles(files: Express.Multer.File[]) {
    if (files.length > MAX_POST_MEDIA) throw new BadRequestException(`A post can have at most ${MAX_POST_MEDIA} photos or videos`);
    if (files.some((file) => file.mimetype.startsWith('image/') && file.size > IMAGE_MAX_BYTES)) {
      throw new BadRequestException('Photos must be under 10MB');
    }
  }

  private async storeFiles(files: Express.Multer.File[]) {
    const stored: { type: string; storagePath: string }[] = [];
    try {
      for (const file of files) {
        stored.push({ type: file.mimetype.startsWith('video/') ? 'video' : 'image', storagePath: await this.storage.save(file, PUBLIC_FOLDER) });
      }
    } catch (error) {
      await this.storage.remove(stored.map((item) => item.storagePath));
      throw error;
    }
    return stored;
  }

  private async parse<T extends object>(type: new () => T, raw: string): Promise<T> {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      throw new BadRequestException('Post details must be valid JSON');
    }
    if (typeof json !== 'object' || json === null || Array.isArray(json)) throw new BadRequestException('Post details must be an object');

    const input = plainToInstance(type, json);
    const errors = await validate(input, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length > 0) throw new BadRequestException(errors.flatMap((error) => Object.values(error.constraints ?? {})));
    return input;
  }

  private view(post: PostWithRelations) {
    const author = post.tourist ?? post.provider;
    return {
      id: post.postId,
      authorType: post.authorType,
      authorName: author?.name ?? 'EVOLANKA member',
      caption: post.caption,
      location: post.location,
      tags: post.tags,
      serviceType: post.serviceType,
      serviceName: post.serviceName,
      visibility: post.visibility,
      createdAt: post.createdAt,
      media: post.media.map((item) => ({ id: item.mediaId, type: item.type, url: this.storage.publicUrl(item.storagePath) })),
    };
  }
}
