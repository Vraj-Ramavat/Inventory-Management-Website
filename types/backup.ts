/**
 * Backup and restore verification types
 */

export interface BackupRestoreCountSnapshot {
  users: number;
  categories: number;
  products: number;
  suppliers: number;
  warehouses: number;
  receipts: number;
  stockAdjustments: number;
  stockAllocations: number;
  orders: number;
  invoices: number;
  supportTickets: number;
  notifications: number;
  productReviews: number;
  importHistory: number;
  auditLogs: number;
}

export interface BackupRestoreVerificationResult {
  success: boolean;
  message: string;
  backupPath: string;
  restorePath: string;
  backupSizeBytes: number;
  backupSha256: string;
  verifiedAt: string;
  durationMs: number;
  sourceCounts: BackupRestoreCountSnapshot;
  restoredCounts: BackupRestoreCountSnapshot;
  mismatches: string[];
}
