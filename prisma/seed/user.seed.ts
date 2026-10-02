import { PrismaClient } from '@prisma/client';
import { testUsers } from './data/user.data';

export async function seedUser(prisma: PrismaClient) {
  console.log('🚀 Start seeding Users and Profiles (Auto-generated UUIDs)...');

  const testEmails = testUsers.map((u) => u.email);
  const existingUsers = await prisma.user.findMany({
    where: { email: { in: testEmails } },
    select: { id: true },
  });

  if (existingUsers.length > 0) {
    const userIds = existingUsers.map((u) => u.id);
    await prisma.borrowBag.deleteMany({
      where: { userId: { in: userIds } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: userIds } },
    });
  }

  for (const user of testUsers) {
    const createdUser = await prisma.user.create({
      data: {
        email: user.email,
        name: user.name,
        role: user.role,
        profileImage: user.profileImage,
      },
    });

    await prisma.userProfile.create({
      data: {
        userId: createdUser.id,
        fullName: user.profile.fullName,
        studentId: user.profile.studentId ?? null,
        phone: user.profile.phone,
        educationLevel: user.profile.educationLevel ?? null,
        email: user.profile.email,
      },
    });

    await prisma.borrowBag.create({
      data: {
        userId: createdUser.id,
      },
    });

    await prisma.account.create({
      data: {
        userId: createdUser.id,
        provider: 'google',
        providerAccountId: `mock-google-${createdUser.id}`,
      },
    });

    console.log(
      `  👤 [${createdUser.role}] ${createdUser.name} (${createdUser.email}) -> Generated ID: ${createdUser.id}`,
    );
  }

  console.log('✅ End seeding Users and Profiles');
}
