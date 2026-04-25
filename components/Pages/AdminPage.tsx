"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  FiActivity,
  FiBarChart2,
  FiFileText,
  FiSettings,
  FiShoppingCart,
  FiUsers,
  FiServer,
  FiLock,
} from "react-icons/fi";
import Navbar from "@/components/layouts/Navbar";
import PageWithSidebar from "@/components/layouts/PageWithSidebar";
import AdminSidebar from "@/components/layouts/AdminSidebar";
import { PageContentWrapper } from "@/components/shared";
import { HelpTooltip } from "@/components/shared";
import CreateUserDialog from "@/components/admin/CreateUserDialog";

const linkCardClass =
  "block border border-white/10 dark:border-white/10        backdrop-blur-sm   rounded-lg transition-all duration-200  dark:        dark:";

const disabledCardClass =
  "border border-white/10 dark:border-white/10        rounded-lg opacity-75";

/**
 * Admin hub page — links to API Status, API Docs, Email Preferences, and placeholders for User Management and System Settings.
 */
export default function AdminPage() {
  return (
    <Navbar>
      <PageWithSidebar sidebarContent={<AdminSidebar />}>
        <PageContentWrapper>
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-semibold text-primary">Admin</h1>
                <HelpTooltip
                  content="Quick links to system health, API docs, analytics, and notification settings."
                  ariaLabel="Admin hub help"
                />
              </div>
              <p className="text-lg text-muted-foreground">
                System administration, health, and settings
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Link href="/api-status" className={linkCardClass}>
                <Card className="border-0 bg-transparent shadow-none">
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <FiActivity className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                      <CardTitle className="text-lg">
                        API & Project Status
                      </CardTitle>
                    </div>
                    <CardDescription>
                      System health, services, uptime, and performance
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    View health checks, database, Redis, ImageKit, Brevo
                  </CardContent>
                </Card>
              </Link>

              <Link href="/api-docs" className={linkCardClass}>
                <Card className="border-0 bg-transparent shadow-none">
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <FiFileText className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                      <CardTitle className="text-lg">API Docs</CardTitle>
                    </div>
                    <CardDescription>
                      OpenAPI spec, code examples, auth and rate limits
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    Explore endpoints and copy request examples
                  </CardContent>
                </Card>
              </Link>

              <Link
                href="/settings/email-preferences"
                className={linkCardClass}
              >
                <Card className="border-0 bg-transparent shadow-none">
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <FiSettings className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                      <CardTitle className="text-lg">
                        Email Preferences
                      </CardTitle>
                    </div>
                    <CardDescription>
                      Notification settings and email preferences
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    Manage in-app and email notification toggles
                  </CardContent>
                </Card>
              </Link>

              <Link href="/business-insights" className={linkCardClass}>
                <Card className="border-0 bg-transparent shadow-none">
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <FiBarChart2 className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                      <CardTitle className="text-lg">
                        Business Insights
                      </CardTitle>
                    </div>
                    <CardDescription>
                      Analytics, charts, sales trends, and AI insights
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    View order trends, category and supplier performance
                  </CardContent>
                </Card>
              </Link>

              <Link href="/orders" className={linkCardClass}>
                <Card className="border-0 bg-transparent shadow-none">
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <FiShoppingCart className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                      <CardTitle className="text-lg">Orders Workspace</CardTitle>
                    </div>
                    <CardDescription>
                      Manage store orders, shipment state, and billing flow
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    Open the order list and continue operations
                  </CardContent>
                </Card>
              </Link>

              <Link href="/admin/user-management" className={linkCardClass}>
                <Card className="border-0 bg-transparent shadow-none">
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <FiUsers className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                      <CardTitle className="text-lg">User Management</CardTitle>
                    </div>
                    <CardDescription>
                      Invite admins and suppliers, manage roles, and review access.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    Open the onboarding and access control console
                  </CardContent>
                </Card>
              </Link>

              <div className="sm:col-span-2 lg:col-span-3 rounded-lg border border-white/10 dark:border-white/10 bg-white/40 dark:bg-white/5 backdrop-blur-sm p-4">
                <div className="flex flex-col gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Onboarding actions
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Create site manager and admin accounts directly with email and password.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <CreateUserDialog
                      triggerLabel="Add Site Manager"
                      title="Create Site Manager"
                      description="Create a site manager account directly. No invite email will be sent."
                      defaultRole="supplier"
                      allowedRoles={["supplier"]}
                      autoNameFromEmail
                    />
                    <CreateUserDialog
                      triggerLabel="Add Admin"
                      title="Create Admin"
                      description="Create an admin account directly. No invite email will be sent."
                      defaultRole="admin"
                      allowedRoles={["admin"]}
                      autoNameFromEmail
                    />
                  </div>
                </div>
              </div>

              <div className={disabledCardClass}>
                <Card className="border-0 bg-transparent shadow-none">
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <FiServer className="h-5 w-5 text-muted-foreground" />
                      <CardTitle className="text-lg text-muted-foreground">
                        System Settings
                      </CardTitle>
                      <FiLock className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <CardDescription>System configuration</CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    Coming soon
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </PageContentWrapper>
      </PageWithSidebar>
    </Navbar>
  );
}
