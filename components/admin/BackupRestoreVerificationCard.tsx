"use client";

import React, { useState } from "react";
import { CheckCircle2, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { BackupRestoreVerificationResult } from "@/types";

export default function BackupRestoreVerificationCard() {
  const { toast } = useToast();
  const [result, setResult] =
    useState<BackupRestoreVerificationResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const handleVerify = async () => {
    setIsRunning(true);
    try {
      const response = await fetch("/api/admin/backup-restore/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const payload = (await response.json()) as {
        result?: BackupRestoreVerificationResult;
        error?: string;
      };

      if (!response.ok || !payload.result) {
        throw new Error(payload.error || "Failed to verify backup and restore");
      }

      setResult(payload.result);

      toast({
        title: payload.result.success
          ? "Verification completed"
          : "Verification completed with mismatches",
        description: payload.result.message,
        variant: payload.result.success ? "default" : "destructive",
      });
    } catch (error) {
      toast({
        title: "Verification failed",
        description:
          error instanceof Error
            ? error.message
            : "Unable to run backup verification.",
        variant: "destructive",
      });
    } finally {
      setIsRunning(false);
    }
  };

  const rows = result
    ? Object.entries(result.sourceCounts).map(([key, sourceValue]) => ({
        key,
        sourceValue,
        restoredValue:
          result.restoredCounts[key as keyof typeof result.restoredCounts],
      }))
    : [];

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              Backup and Restore Verification
            </CardTitle>
            <CardDescription>
              Creates a database backup, restores it to a temporary copy, and
              compares core record counts.
            </CardDescription>
          </div>
          <Button onClick={handleVerify} disabled={isRunning}>
            <RefreshCw
              className={cn("mr-2 h-4 w-4", isRunning && "animate-spin")}
            />
            {isRunning ? "Running verification..." : "Run verification"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {!result ? (
          <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            Run a verification drill to confirm the live SQLite database can be
            backed up and restored without data loss.
          </div>
        ) : (
          <div className="space-y-4">
            <div
              className={cn(
                "flex items-start gap-3 rounded-lg border p-4 text-sm",
                result.success
                  ? "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-50"
                  : "border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-50",
              )}
            >
              {result.success ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5" />
              ) : (
                <ShieldAlert className="mt-0.5 h-5 w-5" />
              )}
              <div className="space-y-1">
                <div className="font-medium">{result.message}</div>
                <div className="text-xs opacity-80">
                  Verified at {new Date(result.verifiedAt).toLocaleString()} in {" "}
                  {(result.durationMs / 1000).toFixed(2)}s
                </div>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <InfoTile
                label="Backup size"
                value={formatBytes(result.backupSizeBytes)}
              />
              <InfoTile
                label="Backup hash"
                value={result.backupSha256.slice(0, 16)}
              />
              <InfoTile
                label="Mismatches"
                value={String(result.mismatches.length)}
              />
            </div>

            <div className="rounded-lg border">
              <div className="border-b bg-muted/40 px-4 py-3 text-sm font-medium">
                Count comparison
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-sm">
                  <thead className="bg-muted/20 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Table</th>
                      <th className="px-4 py-3">Live</th>
                      <th className="px-4 py-3">Restored</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((row) => {
                      const hasMismatch = row.sourceValue !== row.restoredValue;
                      return (
                        <tr
                          key={row.key}
                          className={hasMismatch ? "bg-rose-50/60" : undefined}
                        >
                          <td className="px-4 py-3 font-medium">{row.key}</td>
                          <td className="px-4 py-3">{row.sourceValue}</td>
                          <td className="px-4 py-3">{row.restoredValue}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {result.mismatches.length > 0 && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-50">
                <div className="mb-2 font-medium">Mismatches</div>
                <ul className="space-y-1">
                  {result.mismatches.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/20 p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 break-all text-sm font-medium">{value}</div>
    </div>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
