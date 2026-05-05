"use client";

import Navbar from "@/components/layouts/Navbar";
import Link from "next/link";
import { PageContentWrapper } from "@/components/shared";
import { StatisticsCard } from "@/components/home/StatisticsCard";
import { StatisticsCardSkeleton } from "@/components/home/StatisticsCardSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { exportToExcel } from "@/lib/export";
import { formatDistanceToNow } from "date-fns";
import {
  Landmark,
  ReceiptText,
  ShieldCheck,
  Truck,
  PackageCheck,
  PackageX,
  Download,
} from "lucide-react";
import type { FinancePortalData } from "@/types";
import { formatCurrency } from "lib/currency";

export type FinancePortalPageProps = {
  initialData: FinancePortalData | null;
  minifiedView?: boolean;
};

export default function FinancePortalPage({
  initialData,
  minifiedView = false,
}: FinancePortalPageProps) {
  const data = initialData;
  const { toast } = useToast();
  const formatDate = (value: string) =>
    value
      ? new Date(value).toLocaleString("en-US", {
          year: "numeric",
          month: "short",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

  const handleExportFinanceExcel = async () => {
    if (!data) return;

    const warehouseRows = (data.usedByWarehouse ?? [])
      .filter((r) => !r.isSummary)
      .map((row) => ({
        "Level Type": "Warehouse",
        "Site/Warehouse Name": row.label,
        "Product Name": row.productName,
        "Record Type": row.type === "current_stock" ? "Current Stock" : "Usage History",
        Date: formatDate(row.date),
        "Quantity Changed": row.quantityChanged,
        "Changed Valuation": Number(row.changedValue.toFixed(2)),
        "Used Valuation": Number(row.usedValue.toFixed(2)),
        "Unused Valuation": Number(row.unusedValue.toFixed(2)),
      }));

    const siteRows = (data.usedBySite ?? [])
      .filter((r) => !r.isSummary)
      .map((row) => ({
        "Level Type": "Site",
        "Site/Warehouse Name": row.label,
        "Product Name": row.productName,
        "Record Type": row.type === "current_stock" ? "Current Stock" : "Usage History",
        Date: formatDate(row.date),
        "Quantity Changed": row.quantityChanged,
        "Changed Valuation": Number(row.changedValue.toFixed(2)),
        "Used Valuation": Number(row.usedValue.toFixed(2)),
        "Unused Valuation": Number(row.unusedValue.toFixed(2)),
      }));

    const exportRows = [...warehouseRows, ...siteRows];

    if (exportRows.length === 0) {
      toast({
        title: "No Data to Export",
        description: "No finance usage data is available for export.",
        variant: "destructive",
      });
      return;
    }

    try {
      await exportToExcel({
        sheetName: "Finance Usage",
        fileName: "finance-usage-report",
        columns: [
          { header: "Level Type", key: "Level Type", width: 14 },
          { header: "Site/Warehouse Name", key: "Site/Warehouse Name", width: 28 },
          { header: "Product Name", key: "Product Name", width: 24 },
          { header: "Record Type", key: "Record Type", width: 16 },
          { header: "Date", key: "Date", width: 22 },
          { header: "Quantity Changed", key: "Quantity Changed", width: 16 },
          { header: "Changed Valuation", key: "Changed Valuation", width: 18 },
          { header: "Used Valuation", key: "Used Valuation", width: 16 },
          { header: "Unused Valuation", key: "Unused Valuation", width: 16 },
        ],
        data: exportRows,
      });

      toast({
        title: "Export Successful",
        description: `${exportRows.length} finance row(s) exported to Excel.`,
      });
    } catch {
      toast({
        title: "Export Failed",
        description: "Failed to export finance data to Excel.",
        variant: "destructive",
      });
    }
  };

  if (!data) {
    return (
      <Navbar>
        <PageContentWrapper>
          <div className="space-y-6">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
              Finance Portal
            </h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
                <StatisticsCardSkeleton key={item} />
              ))}
            </div>
          </div>
        </PageContentWrapper>
      </Navbar>
    );
  }
  if (minifiedView) {
    return (
      <Navbar>
        <PageContentWrapper>
          <div className="space-y-6">
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-white">
                Finance Portal
              </h1>
              <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
                Summary view for finance users.
              </p>
            </div>

            <div className="flex justify-start sm:justify-end">
              <Button
                onClick={handleExportFinanceExcel}
                className="rounded-[28px]"
                variant="outline"
              >
                <Download className="mr-2 h-4 w-4" />
                Export Finance Excel
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              <StatisticsCard
                title="Used Products Value"
                value={formatCurrency(data.stats.usedProductsValue)}
                description="All product-used adjustments across sites and warehouses"
                icon={PackageCheck}
                variant="sky"
              />
              <StatisticsCard
                title="Unused Products Value"
                value={formatCurrency(data.stats.unusedProductsValue)}
                description="Site manager portal summary"
                icon={PackageX}
                variant="rose"
              />
            </div>

            {/* Warehouse/Site detail cards removed per request; export button remains */}
          </div>
        </PageContentWrapper>
      </Navbar>
    );
  }

  return (
    <Navbar>
      <PageContentWrapper>
        <div className="space-y-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-white">
              Finance Portal
            </h1>
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
              Audited activity from admin and site manager accounts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            <Link href="/admin/activity-history" className="block h-full">
              <StatisticsCard
                title="Total Events"
                value={data.stats.totalEvents}
                description="Audited financial activity"
                icon={Landmark}
                variant="violet"
              />
            </Link>
            <Link href="/admin/my-activity" className="block h-full">
              <StatisticsCard
                title="Admin Events"
                value={data.stats.adminEvents}
                description="Actions performed by admin"
                icon={ShieldCheck}
                variant="blue"
              />
            </Link>
            <Link href="/supplier" className="block h-full">
              <StatisticsCard
                title="Site Manager Events"
                value={data.stats.siteManagerEvents}
                description="Actions performed by site managers"
                icon={Truck}
                variant="emerald"
              />
            </Link>
            <Link href="/admin/operations/adjustments" className="block h-full">
              <StatisticsCard
                title="Used Adjustments"
                value={data.stats.usedProductAdjustments}
                description="Recorded product usage adjustments"
                icon={ReceiptText}
                variant="amber"
              />
            </Link>
            <StatisticsCard
              title="Used Products Value"
              value={formatCurrency(data.stats.usedProductsValue)}
              description="All product-used adjustments across sites and warehouses"
              icon={PackageCheck}
              variant="sky"
              badges={[{ label: "Portal", value: "Admin" }]}
            />
            <StatisticsCard
              title="Unused Products Value"
              value={formatCurrency(data.stats.unusedProductsValue)}
              description="Site manager portal summary"
              icon={PackageX}
              variant="rose"
              badges={[{ label: "Portal", value: "Site Manager" }]}
            />
          </div>

          <div className="rounded-[28px] border border-gray-200/60 dark:border-white/10 bg-white/60 dark:bg-white/5 backdrop-blur-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-gray-200/60 dark:border-white/10">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Recent Finance Activity
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Latest events captured from the audit trail.
              </p>
            </div>
            <div className="divide-y divide-gray-200/60 dark:divide-white/10">
              {data.activities.length === 0 ? (
                <div className="p-6 text-sm text-gray-600 dark:text-gray-400">
                  No activity recorded yet.
                </div>
              ) : (
                data.activities.map((activity) => (
                  <div
                    key={activity.id}
                    className="p-4 sm:p-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-gray-900 dark:text-white truncate">
                          {activity.actorName}
                        </span>
                        <Badge variant="outline" className="capitalize">
                          {activity.actorRole}
                        </Badge>
                        <Badge variant="secondary" className="capitalize">
                          {activity.entityType}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {activity.action} {activity.entityType}
                        {activity.entityId ? ` · ${activity.entityId}` : ""}
                      </p>
                      <p className="text-sm text-gray-700 dark:text-gray-300 mt-1">
                        {activity.summary}
                      </p>
                    </div>
                    <div className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </PageContentWrapper>
    </Navbar>
  );
}
