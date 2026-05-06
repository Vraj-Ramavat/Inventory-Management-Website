import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
(async () => {
  const user = await prisma.user.findFirst({ where: { email: 'gkv.admin@admin.com' } });
  console.log('User:', JSON.stringify(user, null, 2));
  await prisma.$disconnect();
})();
