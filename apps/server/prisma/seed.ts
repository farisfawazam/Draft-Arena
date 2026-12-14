import { PrismaClient } from '@prisma/client';
import { HEROES } from '@draft-arena/shared';

const prisma = new PrismaClient();

async function main() {
  console.log(`Seeding ${HEROES.length} MLBB heroes...`);
  for (const hero of HEROES) {
    await prisma.hero.upsert({
      where: { id: hero.id },
      update: {
        slug: hero.slug,
        name: hero.name,
        title: hero.title,
        primaryRole: hero.primaryRole,
        secondaryRole: hero.secondaryRole ?? null,
        lanes: hero.lanes,
        damageType: hero.damageType,
        accentColor: hero.accentColor,
        imageUrl: hero.imageUrl ?? null,
        meta: hero.meta as unknown as Record<string, unknown>,
        stats: hero.stats as unknown as Record<string, number>,
        counters: hero.counters,
        counteredBy: hero.counteredBy,
        synergies: hero.synergies,
      },
      create: {
        id: hero.id,
        slug: hero.slug,
        name: hero.name,
        title: hero.title,
        primaryRole: hero.primaryRole,
        secondaryRole: hero.secondaryRole ?? null,
        lanes: hero.lanes,
        damageType: hero.damageType,
        accentColor: hero.accentColor,
        imageUrl: hero.imageUrl ?? null,
        meta: hero.meta as unknown as Record<string, unknown>,
        stats: hero.stats as unknown as Record<string, number>,
        counters: hero.counters,
        counteredBy: hero.counteredBy,
        synergies: hero.synergies,
      },
    });
  }
  console.log('Seed completed.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
