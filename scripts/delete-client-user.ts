/**
 * Delete test@client.com User
 *
 * This is a targeted cleanup script to remove the test@client.com user
 * that may still exist in the database from previous seeding.
 *
 * Safe to run anytime - if the user doesn't exist, it just skips.
 *
 * Usage:
 *   npx tsx scripts/delete-client-user.ts
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("\n🧹 Cleaning up test@client.com user from database\n");

  const clientUser = await prisma.user.findUnique({
    where: { email: "test@client.com" },
    select: { id: true, email: true },
  });

  if (!clientUser) {
    console.log(`   ⏭ User test@client.com does not exist. Nothing to delete.\n`);
    return;
  }

  console.log(`   🔍 Found test@client.com. Checking for related data...\n`);

  // Check for related data
  const categories = await prisma.category.findMany({ where: { userId: clientUser.id }, select: { id: true } });
  const products = await prisma.product.findMany({ where: { userId: clientUser.id }, select: { id: true } });
  const warehouses = await prisma.warehouse.findMany({ where: { userId: clientUser.id }, select: { id: true } });
  const suppliers = await prisma.supplier.findMany({ 
    where: { 
      OR: [
        { userId: clientUser.id },
        { createdBy: clientUser.id }
      ]
    }, 
    select: { id: true } 
  });

  console.log(`   📊 Related data found:`);
  console.log(`      - Categories: ${categories.length}`);
  console.log(`      - Products: ${products.length}`);
  console.log(`      - Warehouses: ${warehouses.length}`);
  console.log(`      - Suppliers: ${suppliers.length}`);

  if (categories.length > 0) {
    await prisma.category.deleteMany({ where: { userId: clientUser.id } });
    console.log(`   ✅ Deleted ${categories.length} categories`);
  }

  if (products.length > 0) {
    await prisma.product.deleteMany({ where: { userId: clientUser.id } });
    console.log(`   ✅ Deleted ${products.length} products`);
  }

  if (warehouses.length > 0) {
    await prisma.warehouse.deleteMany({ where: { userId: clientUser.id } });
    console.log(`   ✅ Deleted ${warehouses.length} warehouses`);
  }

  if (suppliers.length > 0) {
    await prisma.supplier.deleteMany({ 
      where: { 
        OR: [
          { userId: clientUser.id },
          { createdBy: clientUser.id }
        ]
      }
    });
    console.log(`   ✅ Deleted ${suppliers.length} suppliers`);
  }

  // Now delete the user
  try {
    await prisma.user.delete({
      where: { id: clientUser.id },
    });
    console.log(`\n   ✅ Deleted user: test@client.com`);
  } catch (error) {
    console.log(`\n   ⚠ Error deleting user:`, (error as any).message);
  }

  console.log(`\n   ✅ Cleanup complete.\n`);
}

main()
  .catch((e) => {
    console.error("❌ Error:", e.message || e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
