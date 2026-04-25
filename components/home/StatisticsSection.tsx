/**
 * Statistics Section Component
 * Displays store-wide (self + client + supplier + other users) stats cards
 * matching admin dashboard-overall-insights. Uses dashboard API only.
 */

"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Package,
  FolderTree,
  Truck,
  DollarSign,
  ShoppingCart,
  Warehouse,
} from "lucide-react";
import { StatisticsCard } from "./StatisticsCard";
import { StatisticsCardSkeleton } from "./StatisticsCardSkeleton";
import { useDashboard } from "@/hooks/queries/use-dashboard";

const formatCurrency = (value: number) =>
  `$${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/**
 * StatisticsSection — 8 cards in same order and format as admin dashboard-overall-insights.
 * Store-wide data (self + client + supplier + other users). Skeleton on dashboard load only.
 */
export function StatisticsSection() {
  const isMountedRef = useRef(false);
  const [isMounted, setIsMounted] = useState(false);

  const dashboardQuery = useDashboard();
  const stats = dashboardQuery.data ?? null;

  useEffect(() => {
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      queueMicrotask(() => setIsMounted(true));
    }
  }, []);

  const isLoading = !isMounted || dashboardQuery.isPending;
  const selfOthers = stats?.selfOthersBreakdown;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
      {isLoading ? (
        <>
          {[1, 2, 3, 4, 5].map((i) => (
            <StatisticsCardSkeleton key={i} />
          ))}
        </>
      ) : stats ? (
        <>
          <StatisticsCard
            title="Total Products"
            value={stats.counts?.products ?? 0}
            description="Products availability"
            icon={Package}
            variant="rose"
            badges={[
              { label: "Available", value: stats.productStatusBreakdown?.available ?? 0 },
              { label: "Stock low", value: stats.productStatusBreakdown?.stockLow ?? 0 },
              { label: "Stock out", value: stats.productStatusBreakdown?.stockOut ?? 0 },
            ]}
          />
          <StatisticsCard
            title="Total Value"
            value={formatCurrency(stats.totalInventoryValue ?? 0)}
            description="Total inventory value"
            icon={DollarSign}
            variant="violet"
            badges={[
              {
                label: "Orders",
                value: formatCurrency(
                  stats.orderAnalytics?.totalRevenueExcludingCancelled ??
                    stats.revenue?.fromOrders ??
                    0,
                ),
              },
              { label: "Invoices", value: formatCurrency(stats.revenue?.fromInvoices ?? 0) },
              {
                label: "Due",
                value: formatCurrency(stats.invoiceAnalytics?.outstandingAmount ?? 0),
              },
              {
                label: "Cancelled",
                value: formatCurrency(stats.orderAnalytics?.cancelledOrderAmount ?? 0),
              },
            ]}
          />
          <StatisticsCard
            title="Total Orders"
            value={stats.counts?.orders}
            description="Total orders placed (self + client)"
            icon={ShoppingCart}
            variant="blue"
            badges={[
              {
                label: "Pending",
                value: stats.orderAnalytics?.statusDistribution?.pending ?? 0,
              },
              {
                label: "Confirmed",
                value: stats.orderAnalytics?.statusDistribution?.confirmed ?? 0,
              },
              {
                label: "Shipping",
                value:
                  (stats.orderAnalytics?.statusDistribution?.processing ?? 0) +
                  (stats.orderAnalytics?.statusDistribution?.shipped ?? 0),
              },
              { label: "Refund", value: stats.orderAnalytics?.refundedCount ?? 0 },
              {
                label: "Cancel",
                value: stats.orderAnalytics?.statusDistribution?.cancelled ?? 0,
              },
              ...(selfOthers
                ? [
                    { label: "Self", value: selfOthers.orderSelfCount },
                    { label: "Others", value: selfOthers.orderOthersCount },
                  ]
                : []),
            ]}
          />
          <StatisticsCard
            title="Total Warehouses"
            value={stats.counts?.warehouses}
            description="Storage locations"
            icon={Warehouse}
            variant="teal"
            badges={[
              { label: "Active", value: stats.warehouseAnalytics?.activeWarehouses ?? 0 },
              { label: "Inactive", value: stats.warehouseAnalytics?.inactiveWarehouses ?? 0 },
            ]}
          />
          <StatisticsCard
            title="Total Sites"
            value={stats.counts?.suppliers}
            description="Sites"
            icon={Truck}
            variant="emerald"
            badges={[
              { label: "Active", value: stats.supplierStatusBreakdown?.active ?? 0 },
              { label: "Inactive", value: stats.supplierStatusBreakdown?.inactive ?? 0 },
            ]}
          />
        </>
      ) : null}
    </div>
  );
}
