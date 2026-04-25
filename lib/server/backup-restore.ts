import { createHash } from "crypto";
import { existsSync } from "fs";
import { copyFile, mkdir, readFile, rm, stat } from "fs/promises";
import os from "os";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { prisma } from "@/prisma/client";
import type {
  BackupRestoreCountSnapshot,
  BackupRestoreVerificationResult,
} from "@/types";

const DATABASE_PATH = path.join(process.cwd(), "prisma", "dev.db");
const BACKUP_DIRECTORY = path.join(process.cwd(), "backups");

const countQueries = [
  ["users", (client: PrismaClient) => client.user.count()],
  ["categories", (client: PrismaClient) => client.category.count()],
  ["products", (client: PrismaClient) => client.product.count()],
  ["suppliers", (client: PrismaClient) => client.supplier.count()],
  ["warehouses", (client: PrismaClient) => client.warehouse.count()],
  ["receipts", (client: PrismaClient) => client.receipt.count()],
  ["stockAdjustments", (client: PrismaClient) => client.stockAdjustment.count()],
  ["stockAllocations", (client: PrismaClient) => client.stockAllocation.count()],
  ["orders", (client: PrismaClient) => client.order.count()],
  ["invoices", (client: PrismaClient) => client.invoice.count()],
  ["supportTickets", (client: PrismaClient) => client.supportTicket.count()],
  ["notifications", (client: PrismaClient) => client.notification.count()],
  ["productReviews", (client: PrismaClient) => client.productReview.count()],
  ["importHistory", (client: PrismaClient) => client.importHistory.count()],
  ["auditLogs", (client: PrismaClient) => client.auditLog.count()],
] as const;

type CountKey = (typeof countQueries)[number][0];

async function collectCounts(client: PrismaClient): Promise<BackupRestoreCountSnapshot> {
  const entries = await Promise.all(
    countQueries.map(async ([key, query]) => [key, await query(client)] as const),
  );

  return entries.reduce(
    (snapshot, [key, count]) => ({
      ...snapshot,
      [key]: count,
    }),
    {
      users: 0,
      categories: 0,
      products: 0,
      suppliers: 0,
      warehouses: 0,
      receipts: 0,
      stockAdjustments: 0,
      stockAllocations: 0,
      orders: 0,
      invoices: 0,
      supportTickets: 0,
      notifications: 0,
      productReviews: 0,
      importHistory: 0,
      auditLogs: 0,
    } satisfies BackupRestoreCountSnapshot,
  );
}

function isCountKey(key: string): key is CountKey {
  return countQueries.some(([candidate]) => candidate === key);
}

async function collectRestoredCounts(databaseUrl: string) {
  const restoreClient = new PrismaClient({
    datasourceUrl: databaseUrl,
  });

  try {
    await restoreClient.$connect();
    return await collectCounts(restoreClient);
  } finally {
    await restoreClient.$disconnect();
  }
}

function toSqliteDatabaseUrl(filePath: string) {
  const schemaDirectory = path.join(process.cwd(), "prisma");
  const relativePath = path.relative(schemaDirectory, path.resolve(filePath)).replace(/\\/g, "/");
  return relativePath.startsWith(".")
    ? `file:${relativePath}`
    : `file:./${relativePath}`;
}

function normalizeTimestamp(date = new Date()) {
  return date.toISOString().replace(/:/g, "-").replace(/\./g, "-");
}

async function hashFile(filePath: string) {
  const buffer = await readFile(filePath);
  return createHash("sha256").update(buffer).digest("hex");
}

export async function runBackupRestoreVerification(): Promise<BackupRestoreVerificationResult> {
  const startedAt = Date.now();

  if (!existsSync(DATABASE_PATH)) {
    throw new Error(`Database file not found at ${DATABASE_PATH}`);
  }

  await mkdir(BACKUP_DIRECTORY, { recursive: true });

  const timestamp = normalizeTimestamp();
  const backupPath = path.join(BACKUP_DIRECTORY, `dev-db-backup-${timestamp}.db`);
  const restorePath = path.join(
    process.cwd(),
    "prisma",
    `restore-check-${timestamp}.db`,
  );

  const sourceCounts = await collectCounts(prisma);

  await copyFile(DATABASE_PATH, backupPath);
  const backupStats = await stat(backupPath);
  const backupSha256 = await hashFile(backupPath);

  await copyFile(backupPath, restorePath);
  const restoredCounts = await collectRestoredCounts(toSqliteDatabaseUrl(restorePath));

  const mismatches = Object.entries(sourceCounts).flatMap(([key, value]) => {
    if (!isCountKey(key)) {
      return [];
    }

    const restoredValue = restoredCounts[key];
    return restoredValue === value ? [] : [`${key}: source=${value}, restored=${restoredValue}`];
  });

  const success = mismatches.length === 0;

  await rm(restorePath, { force: true });

  return {
    success,
    message: success
      ? "Backup created and restore verification completed successfully."
      : "Backup created, but restored data did not match the live database snapshot.",
    backupPath,
    restorePath,
    backupSizeBytes: backupStats.size,
    backupSha256,
    verifiedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    sourceCounts,
    restoredCounts,
    mismatches,
  };
}
