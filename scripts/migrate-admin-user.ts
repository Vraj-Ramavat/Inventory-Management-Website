/**
 * Migrate Admin User Data Script
 *
 * Migrates all data from test@admin.com to gkv.admin@admin.com and deletes the old account.
 * This script:
 *   1. Finds both users
 *   2. Updates all records associated with test@admin.com to use gkv.admin@admin.com's ID
 *   3. Deletes the test@admin.com user account
 *
 * Usage:
 *   npx tsx scripts/migrate-admin-user.ts
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("\n🔄 Migrating admin user data from test@admin.com to gkv.admin@admin.com\n");

  // Find both users
  const oldAdmin = await prisma.user.findUnique({
    where: { email: "test@admin.com" },
    select: { id: true, email: true, name: true },
  });

  const newAdmin = await prisma.user.findUnique({
    where: { email: "gkv.admin@admin.com" },
    select: { id: true, email: true, name: true },
  });

  if (!oldAdmin) {
    console.log("   ⏭ test@admin.com does not exist. Nothing to migrate.");
    process.exit(0);
  }

  if (!newAdmin) {
    console.log("   ❌ gkv.admin@admin.com does not exist. Please create it first.");
    process.exit(1);
  }

  console.log(`   Found old admin: ${oldAdmin.email} (ID: ${oldAdmin.id})`);
  console.log(`   Found new admin: ${newAdmin.email} (ID: ${newAdmin.id})\n`);

  try {
    // Update all records that reference the old admin user
    const updates = {
      categories: await prisma.category.updateMany({
        where: { userId: oldAdmin.id },
        data: { userId: newAdmin.id },
      }),
      products: await prisma.product.updateMany({
        where: { userId: oldAdmin.id },
        data: { userId: newAdmin.id },
      }),
      suppliers: await prisma.supplier.updateMany({
        where: { userId: oldAdmin.id },
        data: { userId: newAdmin.id },
      }),
      warehouses: await prisma.warehouse.updateMany({
        where: { userId: oldAdmin.id },
        data: { userId: newAdmin.id },
      }),
      receipts: await prisma.receipt.updateMany({
        where: { userId: oldAdmin.id },
        data: { userId: newAdmin.id },
      }),
      stockAdjustments: await prisma.stockAdjustment.updateMany({
        where: { userId: oldAdmin.id },
        data: { userId: newAdmin.id },
      }),
      orders: await prisma.order.updateMany({
        where: { userId: oldAdmin.id },
        data: { userId: newAdmin.id },
      }),
      invoices: await prisma.invoice.updateMany({
        where: { userId: oldAdmin.id },
        data: { userId: newAdmin.id },
      }),
    };

    console.log("   ✅ Data migration summary:");
    console.log(`      • Categories: ${updates.categories.count} updated`);
    console.log(`      • Products: ${updates.products.count} updated`);
    console.log(`      • Suppliers: ${updates.suppliers.count} updated`);
    console.log(`      • Warehouses: ${updates.warehouses.count} updated`);
    console.log(`      • Receipts: ${updates.receipts.count} updated`);
    console.log(`      • Stock Adjustments: ${updates.stockAdjustments.count} updated`);
    console.log(`      • Orders: ${updates.orders.count} updated`);
    console.log(`      • Invoices: ${updates.invoices.count} updated`);

    // Delete the old admin user
    const deletedUser = await prisma.user.delete({
      where: { id: oldAdmin.id },
    });

    console.log(`\n   ✅ Deleted old admin user: ${deletedUser.email}`);
    console.log(`\n   ✅ Migration complete! All data from test@admin.com is now associated with gkv.admin@admin.com\n`);
  } catch (error) {
    console.error("   ❌ Migration failed:", error);
    process.exit(1);
  }
}

main()
  .catch((e) => {
    console.error("❌ Error:", e.message || e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
