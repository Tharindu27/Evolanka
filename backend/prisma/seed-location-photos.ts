// Adds Wikimedia Commons photos (seed-data/location-photos.json) to the seeded locations.
// A location that already has photos is left alone, so this is safe to run more than once.
// Run: npm run seed:location-photos
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import photoData from './seed-data/location-photos.json';
import { EXTERNAL_PHOTO_PREFIX } from '../src/media/cloudinary.service';

type PhotoEntry = { article: string; photos: { url: string; file: string; author: string; license: string; source: string }[] };

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  let added = 0;
  for (const [name, entry] of Object.entries(photoData as Record<string, PhotoEntry>)) {
    const location = await prisma.location.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
      include: { _count: { select: { photos: true } } },
    });
    if (!location) {
      console.log(`skip  ${name} (location not found)`);
      continue;
    }
    if (location._count.photos > 0) {
      console.log(`skip  ${name} (already has photos)`);
      continue;
    }
    await prisma.locationPhoto.createMany({
      data: entry.photos.map((photo, index) => ({
        locationId: location.locationId,
        url: photo.url,
        publicId: `${EXTERNAL_PHOTO_PREFIX}wikimedia:${photo.file}`,
        isCover: index === 0,
        position: index,
      })),
    });
    added += entry.photos.length;
    console.log(`added ${entry.photos.length} photo(s) to ${name}`);
  }
  console.log(`\nDone: ${added} photos added.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
