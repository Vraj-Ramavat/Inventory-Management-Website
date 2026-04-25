"use client";

import Navbar from "@/components/layouts/Navbar";
import Link from "next/link";
import { PageContentWrapper } from "@/components/shared";
import { StatisticsCard } from "@/components/home/StatisticsCard";
import { StatisticsCardSkeleton } from "@/components/home/StatisticsCardSkeleton";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import {
  Landmark,
  ReceiptText,
  ShieldCheck,
  Truck,
  PackageCheck,
  PackageX,
} from "lucide-react";
import type { FinancePortalData } from "@/types";

export type FinancePortalPageProps = {
  initialData: FinancePortalData | null;
};

export default function FinancePortalPage({ initialData }: FinancePortalPageProps) {
  const data = initialData;
  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(value);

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
