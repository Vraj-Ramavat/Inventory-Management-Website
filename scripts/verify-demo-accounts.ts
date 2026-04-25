/**
 * Verify Demo Accounts
 *
 * Lists all users in the DB with email and role. Use after:
 *   1) Confirm the seeded or bootstrapped admin account has role "admin"
 *   2) Running create-demo-accounts.ts → confirm 4 users: one admin, one client, one supplier, one finance
 *
 * Usage:
 *   npx tsx scripts/verify-demo-accounts.ts
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { email: true, name: true, role: true, createdAt: true },
  });

  console.log("\n📋 Users in DB:\n");
  if (users.length === 0) {
    console.log("   (none) — create a seeded admin account first, then run create-demo-accounts.ts.\n");
    return;
  }

  for (const u of users) {
    const role = u.role ?? "(null)";
    console.log(`   ${u.email}`);
    console.log(`      name: ${u.name}, role: ${role}`);
  }

  const adminCount = users.filter((u) => u.role === "admin").length;
  const clientCount = users.filter((u) => u.role === "client").length;
  const supplierCount = users.filter((u) => u.role === "supplier").length;
  const financeCount = users.filter((u) => u.role === "finance").length;

  console.log("\n---");
  console.log(`   Total: ${users.length} user(s)`);
  console.log(`   admin: ${adminCount}, client: ${clientCount}, supplier: ${supplierCount}, finance: ${financeCount}`);

  if (users.length === 1 && adminCount === 1) {
    console.log("\n   ✓ One admin account — next: run  npx tsx scripts/create-demo-accounts.ts\n");
  } else if (users.length >= 4 && adminCount >= 1 && clientCount >= 1 && supplierCount >= 1 && financeCount >= 1) {
    console.log("\n   ✓ Four roles present — you can log in with admin, test@client.com, test@supplier.com, and test@finance.com.\n");
  } else {
    console.log("");
  }
}

main()
  .catch((e) => {
    console.error("❌ Error:", e.message || e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
