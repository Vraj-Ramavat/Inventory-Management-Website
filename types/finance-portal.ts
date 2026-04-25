/**
 * Finance portal type definitions
 */

export interface FinancePortalActivity {
  id: string;
  createdAt: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
}

export interface FinancePortalStats {
  totalEvents: number;
  adminEvents: number;
  siteManagerEvents: number;
  usedProductAdjustments: number;
  usedProductsValue: number;
  unusedProductsValue: number;
  invoiceEvents: number;
  orderEvents: number;
}

export interface FinancePortalData {
  stats: FinancePortalStats;
  activities: FinancePortalActivity[];
}
