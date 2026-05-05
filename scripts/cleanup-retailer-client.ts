/**
 * Clean Up Retailer and Client Users Script
 *
 * Removes all test accounts and associated data for retailer and client roles:
 *   - Deletes test@retailer.com user
 *   - Deletes test@client.com user
 *   - Removes any associated data
 *
 * IMPORTANT: This script is safe to run even if these users don't exist.
 * It will simply skip them if they're not found.
 *
 * Usage:
 *   npx tsx scripts/cleanup-retailer-client.ts
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("\n🧹 Cleaning up retailer and client test accounts\n");

  const retailerUser = await prisma.user.findUnique({
    where: { email: "test@retailer.com" },
    select: { id: true, email: true },
  });

  const clientUser = await prisma.user.findUnique({
    where: { email: "test@client.com" },
    select: { id: true, email: true },
  });

  let deletedCount = 0;

  // Delete retailer user if exists
  if (retailerUser) {
    try {
      // First, find all data associated with this user and delete it
      console.log(`   🔍 Cleaning data for ${retailerUser.email}...`);
      
      // Delete related records before deleting user
      await Promise.all([
        prisma.category.deleteMany({ where: { userId: retailerUser.id } }),
        prisma.product.deleteMany({ where: { userId: retailerUser.id } }),
        prisma.warehouse.deleteMany({ where: { userId: retailerUser.id } }),
        prisma.supplier.deleteMany({ where: { userId: retailerUser.id } }),
      ]);

      // Now delete the user
      await prisma.user.delete({
        where: { id: retailerUser.id },
      });
      console.log(`   ✅ Deleted retailer user: ${retailerUser.email}`);
      deletedCount++;
    } catch (error) {
      console.log(`   ⚠ Could not delete ${retailerUser.email}:`, (error as any).message);
    }
  } else {
    console.log(`   ⏭ Retailer user (test@retailer.com) does not exist`);
  }

  // Delete client user if exists
  if (clientUser) {
    try {
      // First, find all data associated with this user and delete it
      console.log(`   🔍 Cleaning data for ${clientUser.email}...`);
      
      // Delete related records before deleting user
      await Promise.all([
        prisma.category.deleteMany({ where: { userId: clientUser.id } }),
        prisma.product.deleteMany({ where: { userId: clientUser.id } }),
        prisma.warehouse.deleteMany({ where: { userId: clientUser.id } }),
        prisma.supplier.deleteMany({ where: { userId: clientUser.id } }),
      ]);

      // Now delete the user
      await prisma.user.delete({
        where: { id: clientUser.id },
      });
      console.log(`   ✅ Deleted client user: ${clientUser.email}`);
      deletedCount++;
    } catch (error) {
      console.log(`   ⚠ Could not delete ${clientUser.email}:`, (error as any).message);
    }
  } else {
    console.log(`   ⏭ Client user (test@client.com) does not exist`);
  }

  console.log(`\n   ✅ Cleanup complete. Deleted ${deletedCount} user(s).\n`);
}

main()
  .catch((e) => {
    console.error("❌ Error:", e.message || e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
