import { OrganizationRole, OrganizationType, MembershipStatus, PrismaClient, SystemRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const adminPasswordHash = await bcrypt.hash('Admin1234!', 10);
  const memberPasswordHash = await bcrypt.hash('Member1234!', 10);

  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@digital-edir-equb.local' },
    update: {},
    create: {
      email: 'admin@digital-edir-equb.local',
      phone: '+251911000001',
      fullName: 'System Administrator',
      passwordHash: adminPasswordHash,
      preferredLocale: 'en',
      systemRole: SystemRole.SUPER_ADMIN,
      emailVerified: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'member@digital-edir-equb.local' },
    update: {},
    create: {
      email: 'member@digital-edir-equb.local',
      phone: '+251911000002',
      fullName: 'Abebe Bikila',
      passwordHash: memberPasswordHash,
      preferredLocale: 'en',
      systemRole: SystemRole.USER,
      emailVerified: true,
    },
  });

  const sampleEqub = await prisma.organization.upsert({
    where: { slug: 'addis-unity-equb' },
    update: {},
    create: {
      name: 'Addis Unity Equb',
      slug: 'addis-unity-equb',
      type: OrganizationType.EQUB,
      description: 'Monthly community savings Equb',
      currency: 'ETB',
      isPublic: true,
    },
  });

  const sampleEdir = await prisma.organization.upsert({
    where: { slug: 'bole-community-edir' },
    update: {},
    create: {
      name: 'Bole Community Edir',
      slug: 'bole-community-edir',
      type: OrganizationType.EDIR,
      description: 'Neighborhood mutual support Edir',
      currency: 'ETB',
      isPublic: true,
    },
  });

  await prisma.membership.upsert({
    where: {
      userId_organizationId: {
        userId: superAdmin.id,
        organizationId: sampleEqub.id,
      },
    },
    update: {},
    create: {
      userId: superAdmin.id,
      organizationId: sampleEqub.id,
      role: OrganizationRole.ADMIN,
      status: MembershipStatus.ACTIVE,
    },
  });

  await prisma.membership.upsert({
    where: {
      userId_organizationId: {
        userId: superAdmin.id,
        organizationId: sampleEdir.id,
      },
    },
    update: {},
    create: {
      userId: superAdmin.id,
      organizationId: sampleEdir.id,
      role: OrganizationRole.ADMIN,
      status: MembershipStatus.ACTIVE,
    },
  });

  console.log('Seeded foundation records successfully.');
}

main()
  .catch((error) => {
    console.error('Failed to seed database:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
