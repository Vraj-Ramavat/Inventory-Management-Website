/**
 * Create Demo Accounts (Admin, Site Manager & Finance)
 *
 * Creates three users in the DB for the login dropdown demo.
 * Each user can have a separate password configured below.
 *
 * Creates:
 *   - gkv.admin@admin.com    / gkvadmin12345678  / "System Admin"       / role: admin
 *   - gkc.site@site.com / gkvsite@12345678  / "Site Manager" / role: supplier
 *   - test@finance.com  / finance12345678  / "Finance Department" / role: finance
 *
 * For the supplier portal to work, links the first existing Supplier to
 * gkc.site@site.com (or creates a "Demo Supplier" if none exist).
 *
 * Usage (from project root, same DB as app/VPS):
 *   npx tsx scripts/create-demo-accounts.ts
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Configure separate passwords for each demo user here
const DEMO_USERS = [
  {
    email: "gkv.admin@admin.com",
    name: "System Admin",
    role: "admin",
    password: "gkvadmin12345678",
    googleId: "demo-admin",
  },
  {
    email: "gkc.site@site.com",
    name: "Site Manager",
    role: "supplier",
    password: "gkvsite@12345678",
    googleId: "demo-site",
  },
  {
    email: "test@finance.com",
    name: "Finance Department",
    role: "finance",
    password: "finance12345678",
    googleId: "demo-finance",
  },
] as const;

async function main() {
  console.log("\n📦 Create demo accounts (admin + supplier + finance)\n");

  for (const u of DEMO_USERS) {
    const existing = await prisma.user.findUnique({
      where: { email: u.email },
      select: { id: true, name: true, role: true },
    });

    if (existing) {
      console.log(`   ⏭ ${u.email} already exists (${existing.name}, role: ${existing.role ?? "—"}). Skipping.`);
      continue;
    }

    const hashedPassword = await bcrypt.hash(u.password, 10);

    await prisma.user.create({
      data: {
        email: u.email,
        name: u.name,
        password: hashedPassword,
        role: u.role,
        googleId: u.googleId,
        createdAt: new Date(),
      },
    });
    console.log(`   ✅ Created ${u.email} (${u.name}, role: ${u.role}, password: ${u.password})`);
  }

  const supplierUser = await prisma.user.findUnique({
    where: { email: "gkc.site@site.com" },
    select: { id: true },
  });

  if (supplierUser) {
    const firstSupplier = await prisma.supplier.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    });

    if (firstSupplier) {
      await prisma.supplier.update({
        where: { id: firstSupplier.id },
        data: {
          userId: supplierUser.id,
          createdBy: supplierUser.id,
          updatedBy: supplierUser.id,
          updatedAt: new Date(),
        },
      });
      console.log(`   ✅ Linked supplier "${firstSupplier.name}" to gkc.site@site.com`);
    } else {
      await prisma.supplier.create({
        data: {
          name: "Demo Supplier",
          userId: supplierUser.id,
          status: true,
          createdBy: supplierUser.id,
          updatedBy: supplierUser.id,
          updatedAt: new Date(),
        },
      });
      console.log(`   ✅ Created "Demo Supplier" and linked to gkc.site@site.com`);
    }
  }

  console.log("\n📝 Demo Account Credentials:");
  console.log(`   • gkv.admin@admin.com / gkvadmin12345678`);
  console.log(`   • gkc.site@site.com / gkvsite@12345678`);
  console.log(`   • test@finance.com / finance12345678`);
  console.log("   Use the login dropdown to sign in with any account.\n");
}

main()
  .catch((e) => {
    console.error("❌ Error:", e.message || e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
