-- RedefineTable
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Invite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "invitedById" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "emailSentAt" DATETIME,
    "emailError" TEXT,
    "acceptedAt" DATETIME,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Invite" ("acceptedAt", "createdAt", "email", "expiresAt", "id", "invitedById", "revokedAt", "role", "status", "token", "updatedAt") SELECT "acceptedAt", "createdAt", "email", "expiresAt", "id", "invitedById", "revokedAt", "role", "status", "token", "updatedAt" FROM "Invite";
DROP TABLE "Invite";
ALTER TABLE "new_Invite" RENAME TO "Invite";
CREATE UNIQUE INDEX "Invite_token_key" ON "Invite"("token");
CREATE INDEX "Invite_status_createdAt_idx" ON "Invite"("status", "createdAt");
CREATE INDEX "Invite_email_role_idx" ON "Invite"("email", "role");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
