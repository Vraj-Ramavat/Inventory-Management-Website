/**
 * Migrate Supplier User Script
 *
 * Migrates all data from test@supplier.com to gkc.site@site.com
 * and deletes the old account.
 *
 * What it does:
 * 1. Finds both old (test@supplier.com) and new (gkc.site@site.com) users
 * 2. Updates all data owned by old user to new user
 * 3. Deletes the old account
 *
 * Data transferred:
 * - Suppliers (userId and updatedBy)
 * - Stock transfers
 * - Stock allocations
 * - Product reviews
 * - Support tickets
 * - Audit logs
 * - Any other references to the old user ID
 *
 * Usage (from project root, same DB as app/VPS):
 *   npx tsx scripts/migrate-supplier-user.ts
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("\n🔄 Migrating supplier user data from test@supplier.com → gkc.site@site.com\n");

  // Find both users
  const oldUser = await prisma.user.findUnique({
    where: { email: "test@supplier.com" },
    select: { id: true, email: true },
  });

  const newUser = await prisma.user.findUnique({
    where: { email: "gkc.site@site.com" },
    select: { id: true, email: true },
  });

  if (!oldUser) {
    console.log(`   ⏭ Old user (test@supplier.com) not found. Nothing to migrate.\n`);
    return;
  }

  if (!newUser) {
    console.log(`   ❌ New user (gkc.site@site.com) not found. Please create it first.\n`);
    process.exit(1);
  }

  console.log(`   Found old user: ${oldUser.email} (ID: ${oldUser.id})`);
  console.log(`   Found new user: ${newUser.email} (ID: ${newUser.id})\n`);

  let transferredCount = 0;

  try {
    // Update suppliers
    const suppliersUpdated = await prisma.supplier.updateMany({
      where: { userId: oldUser.id },
      data: { userId: newUser.id, updatedBy: newUser.id, updatedAt: new Date() },
    });
    if (suppliersUpdated.count > 0) {
      console.log(`   ✅ Updated ${suppliersUpdated.count} suppliers`);
      transferredCount++;
    }

    // Update suppliers created by old user
    const suppliersCreatedByUpdated = await prisma.supplier.updateMany({
      where: { createdBy: oldUser.id },
      data: { createdBy: newUser.id, updatedAt: new Date() },
    });
    if (suppliersCreatedByUpdated.count > 0) {
      console.log(`   ✅ Updated ${suppliersCreatedByUpdated.count} suppliers (createdBy)`);
      transferredCount++;
    }

    // Update stock transfers
    const stockTransfersUpdated = await prisma.stockTransfer.updateMany({
      where: { createdBy: oldUser.id },
      data: { createdBy: newUser.id },
    });
    if (stockTransfersUpdated.count > 0) {
      console.log(`   ✅ Updated ${stockTransfersUpdated.count} stock transfers`);
      transferredCount++;
    }

    // Update stock allocations
    const stockAllocationsUpdated = await prisma.stockAllocation.updateMany({
      where: { createdBy: oldUser.id },
      data: { createdBy: newUser.id },
    });
    if (stockAllocationsUpdated.count > 0) {
      console.log(`   ✅ Updated ${stockAllocationsUpdated.count} stock allocations`);
      transferredCount++;
    }

    // Update product reviews
    const productReviewsUpdated = await prisma.productReview.updateMany({
      where: { userId: oldUser.id },
      data: { userId: newUser.id },
    });
    if (productReviewsUpdated.count > 0) {
      console.log(`   ✅ Updated ${productReviewsUpdated.count} product reviews`);
      transferredCount++;
    }

    // Update support tickets
    const supportTicketsUpdated = await prisma.supportTicket.updateMany({
      where: { userId: oldUser.id },
      data: { userId: newUser.id },
    });
    if (supportTicketsUpdated.count > 0) {
      console.log(`   ✅ Updated ${supportTicketsUpdated.count} support tickets`);
      transferredCount++;
    }

    // Update audit logs
    const auditLogsUpdated = await prisma.auditLog.updateMany({
      where: { userId: oldUser.id },
      data: { userId: newUser.id },
    });
    if (auditLogsUpdated.count > 0) {
      console.log(`   ✅ Updated ${auditLogsUpdated.count} audit logs`);
      transferredCount++;
    }

    console.log(`\n   📊 Total updates: ${transferredCount} operation(s)\n`);

    // Delete the old user
    await prisma.user.delete({
      where: { id: oldUser.id },
    });
    console.log(`   ✅ Deleted old user: ${oldUser.email}\n`);
  } catch (error) {
    console.error(`\n   ❌ Error during migration:`, (error as any).message);
    process.exit(1);
  }

  console.log(`   ✅ Migration complete!\n`);
}

main()
  .catch((e) => {
    console.error("❌ Error:", e.message || e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
