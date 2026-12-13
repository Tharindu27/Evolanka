// Adds the real Sri Lankan places in seed-data/locations.ts as approved locations.
// Safe to run more than once: a place whose name already exists is skipped.
// Run: npx ts-node prisma/seed-locations.ts
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { LocationStatus, LocationSubmitter, PrismaClient } from '@prisma/client';
import { SEED_LOCATIONS, ticketNoteFor } from './seed-data/locations';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const existing = await prisma.location.findMany({ select: { name: true } });
  const taken = new Set(existing.map((row) => row.name.trim().toLowerCase()));
  const now = new Date();
  let added = 0;

  for (const location of SEED_LOCATIONS) {
    if (taken.has(location.name.toLowerCase())) {
      console.log(`skip  ${location.name} (already exists)`);
      continue;
    }
    await prisma.location.create({
      data: {
        ...location,
        ticketNote: ticketNoteFor(location),
        status: LocationStatus.APPROVED,
        reviewedAt: now,
        submitterType: LocationSubmitter.ADMIN,
        submitterName: 'EVOLANKA Team',
      },
    });
    added += 1;
    console.log(`added ${location.name} · ${location.province}`);
  }
  console.log(`\nDone: ${added} added, ${SEED_LOCATIONS.length - added} skipped.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
