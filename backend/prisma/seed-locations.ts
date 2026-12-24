// Adds the real Sri Lankan places in seed-data/locations.ts as approved locations.
// Safe to run more than once: a place whose name already exists is skipped, except that its
// visit length is filled in when it has none yet.
// Run: npx ts-node prisma/seed-locations.ts
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  LocationStatus,
  LocationSubmitter,
  PrismaClient,
} from '@prisma/client';
import {
  SEED_LOCATIONS,
  ticketNoteFor,
  VISIT_MINUTES,
} from './seed-data/locations';
import { MORE_LOCATIONS, MORE_VISIT_MINUTES } from './seed-data/locations-more';

const LOCATIONS = [...SEED_LOCATIONS, ...MORE_LOCATIONS];
const MINUTES: Record<string, number> = {
  ...VISIT_MINUTES,
  ...MORE_VISIT_MINUTES,
};

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const existing = await prisma.location.findMany({
    select: { locationId: true, name: true, visitMinutes: true },
  });
  const taken = new Map(
    existing.map((row) => [row.name.trim().toLowerCase(), row]),
  );
  const now = new Date();
  let added = 0;

  for (const location of LOCATIONS) {
    const visitMinutes = MINUTES[location.name] ?? null;
    const row = taken.get(location.name.toLowerCase());
    if (row) {
      if (row.visitMinutes == null && visitMinutes != null) {
        await prisma.location.update({
          where: { locationId: row.locationId },
          data: { visitMinutes },
        });
        console.log(`visit ${location.name} · ${visitMinutes} min`);
      } else console.log(`skip  ${location.name} (already exists)`);
      continue;
    }
    await prisma.location.create({
      data: {
        ...location,
        visitMinutes,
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
  console.log(`\nDone: ${added} added, ${LOCATIONS.length - added} skipped.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
