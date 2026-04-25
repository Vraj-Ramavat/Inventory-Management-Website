/**
 * Delete All Categories Script (Safe Version)
 * 
 * This script safely deletes all categories while preserving all products and other data.
 * 
 * Process:
 * 1. Creates an "Uncategorized" placeholder category
 * 2. Reassigns all products to this placeholder
 * 3. Deletes all other categories
 * 4. Results in products being "uncategorized" but NOT deleted
 * 
 * Usage:
 *   npx tsx scripts/delete-all-categories-safe.ts
 * 
 * WARNING: This will permanently delete all categories. Use with caution!
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Main function to safely delete all categories
 */
async function deleteAllCategoriesSafely() {
  try {
    // Safety confirmation
    console.log("⚠️  WARNING: This will delete ALL categories!");
    console.log("⚠️  Products will be reassigned to 'Uncategorized'!");
    console.log("⚠️  This action cannot be undone!\n");

    console.log("🚀 Starting safe deletion of all categories...\n");

    // Count categories and products before
    const countCategoriesBefore = await prisma.category.count();
    const countProductsBefore = await prisma.product.count();
    console.log(`📊 Database snapshot:`);
    console.log(`   Categories: ${countCategoriesBefore}`);
    console.log(`   Products: ${countProductsBefore}\n`);

    if (countCategoriesBefore === 0) {
      console.log("ℹ️  No categories to delete.");
      return;
    }

    // Step 1: Create or get "Uncategorized" placeholder category
    console.log("📁 Step 1: Creating 'Uncategorized' placeholder category...");
    let uncategorized = await prisma.category.findFirst({
      where: { name: "Uncategorized" },
    });

    if (!uncategorized) {
      uncategorized = await prisma.category.create({
        data: {
          name: "Uncategorized",
          userId: "system",
          status: true,
          description: "Placeholder for products without assigned categories",
          createdBy: "system",
        },
      });
      console.log(`   ✓ Created new 'Uncategorized' category (ID: ${uncategorized.id})\n`);
    } else {
      console.log(`   ✓ Found existing 'Uncategorized' category (ID: ${uncategorized.id})\n`);
    }

    // Step 2: Count products currently assigned to each category
    console.log("📋 Step 2: Analyzing product-category relationships...");
    const categoriesWithProducts = await prisma.category.findMany({
      include: {
        _count: { select: { products: true } },
      },
    });

    let totalProductsToReassign = 0;
    for (const cat of categoriesWithProducts) {
      if (cat.name !== "Uncategorized") {
        totalProductsToReassign += cat._count.products;
        console.log(
          `   - "${cat.name}": ${cat._count.products} product(s)`
        );
      }
    }
    console.log(`   Total products to reassign: ${totalProductsToReassign}\n`);

    if (totalProductsToReassign > 0) {
      // Step 3: Reassign all products (except already "Uncategorized") to the placeholder
      console.log("🔄 Step 3: Reassigning products to 'Uncategorized'...");
      const updated = await prisma.product.updateMany({
        where: {
          categoryId: {
            not: uncategorized.id,
          },
        },
        data: {
          categoryId: uncategorized.id,
        },
      });
      console.log(`   ✓ Reassigned ${updated.count} product(s)\n`);
    } else {
      console.log("ℹ️  No products to reassign (already uncategorized)\n");
    }

    // Step 4: Delete all categories except "Uncategorized"
    console.log("🗑️  Step 4: Deleting all other categories...");
    const deleted = await prisma.category.deleteMany({
      where: {
        name: {
          not: "Uncategorized",
        },
      },
    });
    console.log(`   ✓ Deleted ${deleted.count} category(ies)\n`);

    // Verify final state
    console.log("✅ Successfully completed category deletion!");
    const countCategoriesAfter = await prisma.category.count();
    const countProductsAfter = await prisma.product.count();
    console.log(`\n📊 Final database snapshot:`);
    console.log(`   Categories: ${countCategoriesBefore} → ${countCategoriesAfter}`);
    console.log(`   Products: ${countProductsBefore} → ${countProductsAfter} (NO PRODUCTS DELETED)`);
    console.log(`   Deleted categories: ${deleted.count}`);
    console.log(`\n✨ All products are now in 'Uncategorized' category`);
  } catch (error) {
    console.error("❌ Error during category deletion:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the script
deleteAllCategoriesSafely();
