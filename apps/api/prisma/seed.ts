import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const email = 'demo@atmos.example';
  const passwordHash = await argon2.hash('atmos demo passphrase 2026', {
    type: argon2.argon2id,
  });

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name: 'Atmos Demo',
      email,
      passwordHash,
      preference: {
        create: { units: 'metric', theme: 'system' },
      },
      favoriteLocations: {
        create: [
          {
            externalId: 'open-meteo:1248991',
            name: 'Colombo',
            admin1: 'Western Province',
            country: 'Sri Lanka',
            countryCode: 'LK',
            normalizedLat: new Prisma.Decimal('6.9271'),
            normalizedLon: new Prisma.Decimal('79.8612'),
            displayLat: new Prisma.Decimal('6.927100'),
            displayLon: new Prisma.Decimal('79.861200'),
            timezone: 'Asia/Colombo',
          },
          {
            externalId: 'open-meteo:2643743',
            name: 'London',
            admin1: 'England',
            country: 'United Kingdom',
            countryCode: 'GB',
            normalizedLat: new Prisma.Decimal('51.5074'),
            normalizedLon: new Prisma.Decimal('-0.1278'),
            displayLat: new Prisma.Decimal('51.507400'),
            displayLon: new Prisma.Decimal('-0.127800'),
            timezone: 'Europe/London',
          },
        ],
      },
    },
  });

  console.log(`Seeded demo user: ${user.email} (${user.id})`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
