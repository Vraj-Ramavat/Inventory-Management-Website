/**
 * Backup and restore verification script
 *
 * Usage:
 *   npx tsx scripts/verify-backup-restore.ts
 *   or
 *   npm run script:verify-backup-restore
 */

import { runBackupRestoreVerification } from "@/lib/server/backup-restore";

async function main() {
  try {
    const result = await runBackupRestoreVerification();

    console.log("Backup and restore verification completed\n");
    console.log(`Success: ${result.success}`);
    console.log(`Message: ${result.message}`);
    console.log(`Backup: ${result.backupPath}`);
    console.log(`Restore temp: ${result.restorePath}`);
    console.log(`Backup size: ${result.backupSizeBytes} bytes`);
    console.log(`Backup hash: ${result.backupSha256}`);
    console.log(`Verified at: ${result.verifiedAt}`);
    console.log(`Duration: ${result.durationMs} ms`);

    if (result.mismatches.length > 0) {
      console.log("\nMismatches:");
      for (const mismatch of result.mismatches) {
        console.log(`- ${mismatch}`);
      }
      process.exitCode = 1;
    } else {
      console.log("\nAll core table counts matched after restore.");
    }
  } catch (error) {
    console.error("Backup and restore verification failed:\n", error);
    process.exitCode = 1;
  }
}

void main();
