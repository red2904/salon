import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash('Admin12345!', 10);
  const masterPassword = await bcrypt.hash('Master12345!', 10);
  const clientPassword = await bcrypt.hash('Client12345!', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@salon.local' },
    update: {},
    create: {
      email: 'admin@salon.local',
      passwordHash: adminPassword,
      roles: { create: [{ role: Role.ADMIN }] },
      profile: { create: { firstName: 'Админ', lastName: 'Салона', fullName: 'Админ Салона', phone: '+70000000001' } },
    },
    include: { roles: true },
  });

  const masterUser = await prisma.user.upsert({
    where: { email: 'master@salon.local' },
    update: {},
    create: {
      email: 'master@salon.local',
      passwordHash: masterPassword,
      roles: { create: [{ role: Role.MASTER }] },
      profile: { create: { firstName: 'Анна', lastName: 'Мастер', fullName: 'Анна Мастер', phone: '+70000000002' } },
      master: { create: { name: 'Анна Мастер', specialty: 'Парикмахер' } },
    },
    include: { master: true },
  });

  const client = await prisma.user.upsert({
    where: { email: 'client@salon.local' },
    update: {},
    create: {
      email: 'client@salon.local',
      passwordHash: clientPassword,
      roles: { create: [{ role: Role.CLIENT }] },
      profile: { create: { firstName: 'Ирина', lastName: 'Клиент', fullName: 'Ирина Клиент', phone: '+70000000003' } },
    },
  });

  const haircut = await prisma.service.upsert({
    where: { id: '11111111-1111-4111-8111-111111111111' },
    update: {},
    create: {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Стрижка',
      category: 'Волосы',
      price: 2500,
    },
  });

  const coloring = await prisma.service.upsert({
    where: { id: '22222222-2222-4222-8222-222222222222' },
    update: {},
    create: {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Окрашивание',
      category: 'Волосы',
      price: 5000,
    },
  });

  if (masterUser.master) {
    await prisma.masterService.upsert({
      where: { masterId_serviceId: { masterId: masterUser.master.id, serviceId: haircut.id } },
      update: { durationMinutes: 60 },
      create: { masterId: masterUser.master.id, serviceId: haircut.id, durationMinutes: 60 },
    });

    await prisma.masterService.upsert({
      where: { masterId_serviceId: { masterId: masterUser.master.id, serviceId: coloring.id } },
      update: { durationMinutes: 120 },
      create: { masterId: masterUser.master.id, serviceId: coloring.id, durationMinutes: 120 },
    });
  }

  console.log({ admin: admin.email, master: masterUser.email, client: client.email });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
