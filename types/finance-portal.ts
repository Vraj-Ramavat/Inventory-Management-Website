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
  usedByWarehouse?: FinanceUsageDetail[];
  usedBySite?: FinanceUsageDetail[];
}

export interface FinanceUsageDetail {
  label: string;
  date: string;
  productName: string;
  quantityChanged: number;
  changedValue: number;
  usedValue: number;
  unusedValue: number;
  isSummary?: boolean;
  type?: 'current_stock' | 'usage_history'; // 'current_stock' for StockAllocation, 'usage_history' for StockAdjustment
}
