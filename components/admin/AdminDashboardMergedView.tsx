"use client";

import React from "react";
import { PageContentWrapper } from "@/components/shared";
import AdminDashboardOverview from "./AdminDashboardOverview";
import AdminAnalyticsContent from "./AdminAnalyticsContent";
import CreateInviteDialog from "@/components/admin/CreateInviteDialog";
import type { DashboardStats } from "@/types";

export type AdminDashboardMergedViewProps = {
  variant: "store" | "personal";
  initialStats: DashboardStats | null;
};

/**
 * Merged dashboard: overview (KPIs + recent orders) + analytics (charts, AI).
 * Used for both Store Dashboard and Personal Dashboard; title varies by variant.
 */
export default function AdminDashboardMergedView({
  variant,
  initialStats,
}: AdminDashboardMergedViewProps) {
  const title =
    variant === "store"
      ? "Store Dashboard & Analytics"
      : "Personal Dashboard & Analytics";
  const subtitle =
    variant === "store"
      ? "Store-wide metrics, trends, and AI insights"
      : "Your activity, metrics, and insights";

  return (
    <PageContentWrapper noPadding={variant === "store"}>
      <div className="space-y-8">
        {variant === "store" && (
          <section className="rounded-[20px] border border-white/10 bg-white/60 dark:bg-white/5 p-4 sm:p-5 backdrop-blur-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Invitation Actions
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Invite new site and admin accounts from the admin portal.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <CreateInviteDialog
                  triggerLabel="Invite Site Manager"
                  title="Invite Site Manager"
                  description="Create a pending site invitation with an expiring onboarding token."
                  defaultRole="supplier"
                  allowedRoles={["supplier"]}
                />
                <CreateInviteDialog
                  triggerLabel="Invite Admin"
                  title="Invite Admin"
                  description="Create a pending admin invitation for a privileged operator."
                  defaultRole="admin"
                  allowedRoles={["admin"]}
                />
                <CreateInviteDialog
                  triggerLabel="Invite Finance"
                  title="Invite Finance"
                  description="Create a pending finance invitation for bookkeeping and expense review."
                  defaultRole="finance"
                  allowedRoles={["finance"]}
                />
              </div>
            </div>
          </section>
        )}
        {/* <AdminDashboardOverview
          orderDetailHrefBase="/admin/orders"
          title={title}
          subtitle={subtitle}
        /> */}
        <AdminAnalyticsContent initialStats={initialStats} />
      </div>
    </PageContentWrapper>
  );
}
