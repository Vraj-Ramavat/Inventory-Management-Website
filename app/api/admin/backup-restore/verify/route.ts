import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/utils/auth";
import { logger } from "@/lib/logger";
import { runBackupRestoreVerification } from "@/lib/server/backup-restore";

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const result = await runBackupRestoreVerification();

    logger.info("Backup and restore verification completed", {
      userId: session.id,
      success: result.success,
      backupPath: result.backupPath,
      durationMs: result.durationMs,
    });

    return NextResponse.json({ result });
  } catch (error) {
    logger.error("Backup and restore verification failed", { error });

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to verify backup and restore",
      },
      { status: 500 },
    );
  }
}
