/**
 * Update Demo User Script
 *
 * Updates the single demo account to the chosen identity: admin, supplier, or finance.
 * Use on VPS or locally to switch the demo account without creating separate users.
 * Each role can have its own password configured below.
 *
 * One-time migration: Run with --to admin (or no args) to migrate your existing
 * test@user.com in the DB to gkv.admin@admin.com (full privileges). After that, the
 * main demo account is gkv.admin@admin.com; use --to supplier or --to finance to switch.
 *
 * Usage:
 *   npx tsx scripts/update-demo-user.ts --to admin   (or no args; default = admin)
 *   npx tsx scripts/update-demo-user.ts --to supplier
 *   npx tsx scripts/update-demo-user.ts --to finance
 *
 * Options:
 *   --to admin    → email: gkv.admin@admin.com, name: "Test Admin", role: "admin", password: gkvadmin12345678 (default)
 *   --to supplier → email: gkc.site@site.com, name: "Site Manager", role: "supplier", password: gkvsite@12345678 (links first Supplier to this user)
 *   --to finance  → email: test@finance.com, name: "Finance Department", role: "finance", password: finance12345678
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_EMAILS = [
  "test@user.com",
  "test@admin.com",
  "gkv.admin@admin.com",
  "gkc.site@site.com",
  "test@finance.com",
] as const;

// Configure individual passwords for each role
const TARGETS = {
  admin: {
    email: "gkv.admin@admin.com",
    name: "Test Admin",
    role: "admin",
    password: "gkvadmin12345678",
  },
  supplier: {
    email: "gkc.site@site.com",
    name: "Site Manager",
    role: "supplier",
    password: "gkvsite@12345678",
  },
  finance: {
    email: "test@finance.com",
    name: "Finance Department",
    role: "finance",
    password: "finance12345678",
  },
} as const;

type TargetKey = keyof typeof TARGETS;

function parseArgs(): TargetKey {
  const withEquals = process.argv.find((a) => a.startsWith("--to="));
  if (withEquals) {
    const value = withEquals.slice("--to=".length);
    if (
      value === "admin" ||
      value === "supplier" ||
      value === "finance"
    )
      return value;
  }
  const idx = process.argv.indexOf("--to");
  if (idx !== -1 && process.argv[idx + 1]) {
    const next = process.argv[idx + 1];
    if (
      next === "admin" ||
      next === "supplier" ||
      next === "finance"
    )
      return next;
  }
  const first = process.argv[2];
  if (
    first === "admin" ||
    first === "supplier" ||
    first === "finance"
  )
    return first;
  return "admin";
}

async function main() {
  const to = parseArgs();
  const target = TARGETS[to];

  console.log(`\n🔄 Update demo user → ${to}`);
  console.log(`   Email: ${target.email}`);
  console.log(`   Name: ${target.name}`);
  console.log(`   Role: ${target.role}`);
  console.log(`   Password: ${target.password}\n`);

  const existing = await prisma.user.findFirst({
    where: { email: { in: [...DEMO_EMAILS] } },
    select: { id: true, email: true, name: true, role: true },
  });

  if (!existing) {
    console.error(
      "❌ No demo user found. Create a user with email test@user.com first (e.g. via register), then run --to admin to migrate to test@admin.com.",
    );
    process.exit(1);
  }

  const hashedPassword = await bcrypt.hash(target.password, 10);

  await prisma.user.update({
    where: { id: existing.id },
    data: {
      email: target.email,
      name: target.name,
      role: target.role,
      password: hashedPassword,
      updatedAt: new Date(),
    },
  });

  if (to === "supplier") {
    const firstSupplier = await prisma.supplier.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    });
    if (firstSupplier) {
      await prisma.supplier.update({
        where: { id: firstSupplier.id },
        data: {
          userId: existing.id,
          createdBy: existing.id,
          updatedBy: existing.id,
          updatedAt: new Date(),
        },
      });
      console.log(
        `   Linked supplier "${firstSupplier.name}" (${firstSupplier.id}) to this user.`,
      );
    } else {
      console.log(
        "   ⚠ No supplier in DB — create a supplier as admin, then run --to supplier again to link.",
      );
    }
  }

  console.log("✅ Demo user updated successfully.");
  console.log(
    `   Previous: ${existing.email} (${existing.name}, role: ${existing.role ?? "—"})`,
  );
  console.log(
    `   Current:  ${target.email} (${target.name}, role: ${target.role})\n`,
  );
}

main()
  .catch((e) => {
    console.error("❌ Error:", e.message || e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
