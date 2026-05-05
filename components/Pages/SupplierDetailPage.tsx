/**
 * Site Detail Page
 * Displays detailed information about a single site
 */

"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Package,
  Calendar,
  Truck,
  Warehouse,
  DollarSign,
  BarChart3,
  ShoppingCart,
  User,
  Mail,
  CheckCircle2,
  XCircle,
  FileText,
  Edit,
  Copy,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  useSupplier,
  useCreateSupplier,
  useDeleteSupplier,
} from "@/hooks/queries";
import { useBackWithRefresh } from "@/hooks/use-back-with-refresh";
import { useAuth } from "@/contexts";
import Navbar from "@/components/layouts/Navbar";
import { PageContentWrapper } from "@/components/shared";
import { formatCurrency } from "lib/currency";
import { formatDistanceToNow } from "date-fns";
import SupplierDialog from "@/components/supplier/SupplierDialog";
import { AlertDialogWrapper } from "@/components/dialogs";
import type { Supplier } from "@/types";
import Image from "next/image";
import { cn, formatDateTimeInAppTimezone } from "@/lib/utils";

/**
 * Color variants for glassmorphic cards
 */
type CardVariant =
  | "sky"
  | "emerald"
  | "amber"
  | "rose"
  | "violet"
  | "blue"
  | "orange"
  | "teal";

const variantConfig: Record<
  CardVariant,
  {
    border: string;
    gradient: string;
    shadow: string;
    hoverBorder: string;
    iconBg: string;
  }
> = {
  sky: {
    border: "",
    gradient: "   ",
    shadow:
      " ",
    hoverBorder: "",
    iconBg: " bg-sky-100/50",
  },
  emerald: {
    border: "",
    gradient:
      "   ",
    shadow:
      " ",
    hoverBorder: "",
    iconBg: " bg-emerald-100/50",
  },
  amber: {
    border: "",
    gradient:
      "   ",
    shadow:
      " ",
    hoverBorder: "",
    iconBg: " bg-amber-100/50",
  },
  rose: {
    border: "",
    gradient:
      "   ",
    shadow:
      " ",
    hoverBorder: "",
    iconBg: " bg-rose-100/50",
  },
  violet: {
    border: "",
    gradient:
      "   ",
    shadow:
      " ",
    hoverBorder: "",
    iconBg: " bg-violet-100/50",
  },
  blue: {
    border: "",
    gradient:
      "   ",
    shadow:
      " ",
    hoverBorder: "",
    iconBg: " bg-blue-100/50",
  },
  orange: {
    border: "",
    gradient:
      "   ",
    shadow:
      " ",
    hoverBorder: "",
    iconBg: " bg-orange-100/50",
  },
  teal: {
    border: "",
    gradient:
      "   ",
    shadow:
      " ",
    hoverBorder: "",
    iconBg: " bg-teal-100/50",
  },
};

/**
 * Glassmorphic Card component
 */
function GlassCard({
  children,
  variant = "blue",
  className,
}: {
  children: React.ReactNode;
  variant?: CardVariant;
  className?: string;
}) {
  const config = variantConfig[variant];
  return (
    <article
      className={cn(
        "rounded-[20px] border backdrop-blur-sm transition overflow-hidden",
        config.border,
        config.gradient,
        config.shadow,
        config.hoverBorder,
        className,
      )}
    >
      {children}
    </article>
  );
}

export type SupplierDetailPageProps = { embedInAdmin?: boolean };

export default function SupplierDetailPage({
  embedInAdmin,
}: SupplierDetailPageProps = {}) {
  const params = useParams();
  const router = useRouter();
  const { handleBack } = useBackWithRefresh("supplier");
  const supplierId = params?.id as string;
  const { user, isCheckingAuth } = useAuth();
  const isMountedRef = useRef(false);
  const [isMounted, setIsMounted] = useState(false);

  const PageWrapper = embedInAdmin ? React.Fragment : Navbar;

  // Fetch site details
  const { data: supplier, isLoading, isError, error } = useSupplier(supplierId);
  const createSupplierMutation = useCreateSupplier();
  const deleteSupplierMutation = useDeleteSupplier();
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const isCopying = createSupplierMutation.isPending;
  const isDeleting = deleteSupplierMutation.isPending;
  const isGlobalDemo = Boolean(supplier?.isGlobalDemo);

  // Edit: open site dialog with current site (same as SupplierActions via onEdit)
  const handleEditSupplier = () => {
    if (!supplier) return;
    setEditingSupplier(supplier as Supplier);
    setEditDialogOpen(true);
  };

  // Duplicate: create a copy (same as SupplierActions, use mutate + callbacks to avoid unhandled rejection)
  const handleDuplicateSupplier = () => {
    if (!supplier || !user?.id) return;
    createSupplierMutation.mutate(
      {
        name: `${supplier.name} (copy)`,
        userId: user.id,
        status: supplier.status ?? true,
        description: supplier.description ?? undefined,
        notes: supplier.notes ?? undefined,
      },
      {
        onSuccess: () => {
          router.refresh();
        },
      },
    );
  };

  // Delete: confirm then delete (same pattern as ProductActions / SupplierActions)
  const handleConfirmDeleteSupplier = () => {
    if (!supplier) return;
    deleteSupplierMutation.mutate(supplier.id, {
      onSuccess: () => {
        setDeleteDialogOpen(false);
        router.push("/");
      },
      onError: () => {
        setDeleteDialogOpen(false);
      },
    });
  };

  // Mark component as mounted after client-side hydration
  useEffect(() => {
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      queueMicrotask(() => setIsMounted(true));
    }
  }, []);

  // Determine loading state - prevents hydration mismatch
  const showSkeleton = !isMounted || isCheckingAuth || isLoading;

  // Redirect if not authenticated
  useEffect(() => {
    if (!isCheckingAuth && !user) {
      router.push("/login");
    }
  }, [user, isCheckingAuth, router]);

  // Show error state
  if (isError) {
    return (
      <PageWrapper>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <div className="text-center">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-2">
              Site Not Found
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {error instanceof Error
                ? error.message
                : "Failed to load site details"}
            </p>
            <Button onClick={() => router.push("/")} variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Button>
          </div>
        </div>
      </PageWrapper>
    );
  }
  // Show loading skeleton
  if (showSkeleton || !supplier) {
    return (
      <PageWrapper>
        <PageContentWrapper>
          <div className="max-w-9xl mx-auto space-y-6">
            {/* Header Skeleton */}
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 bg-gray-200/50 dark:bg-white/10 rounded-xl animate-pulse" />
              <div className="h-8 w-48 bg-gray-200/50 dark:bg-white/10 rounded-xl animate-pulse" />
            </div>

            {/* Status Card Skeleton */}
            <GlassCard variant="emerald">
              <div className="p-4 sm:p-5">
                <div className="h-4 w-20 bg-gray-200/50 dark:bg-white/10 rounded animate-pulse mb-3" />
                <div className="h-8 w-24 bg-gray-200/50 dark:bg-white/10 rounded-xl animate-pulse" />
              </div>
            </GlassCard>

            {/* Info and Statistics Skeleton */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <GlassCard variant="orange">
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="h-6 w-40 bg-gray-200/50 dark:bg-white/10 rounded-lg animate-pulse" />
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="h-4 w-full bg-gray-200/50 dark:bg-white/10 rounded animate-pulse"
                    />
                  ))}
                </div>
              </GlassCard>
              <GlassCard variant="teal">
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="h-6 w-40 bg-gray-200/50 dark:bg-white/10 rounded-lg animate-pulse" />
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-12 w-full bg-gray-200/50 dark:bg-white/10 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              </GlassCard>
            </div>
          </div>
        </PageContentWrapper>
      </PageWrapper>
    );
  }

  // Format dates
  const createdAt = new Date(supplier.createdAt);
  const updatedAt = supplier.updatedAt ? new Date(supplier.updatedAt) : null;

  // Site statistics
  const stats = {
    totalProducts: 0,
    totalQuantityAvailable: 0,
    totalUsedProducts: 0,
    totalUnusedProducts: 0,
    totalQuantitySold: 0,
    totalRevenue: 0,
    uniqueOrders: 0,
    totalValue: 0,
    usedValue: 0,
    unusedValue: 0,
    ...(supplier.statistics || {}),
  };

  return (
    <PageWrapper>
      <PageContentWrapper>
        <div className="max-w-9xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              className="h-10 w-10 rounded-xl border border-gray-300/30 bg-white/50 dark:bg-white/5 dark:border-white/10 hover:bg-gray-100/50 dark:hover:bg-white/10"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex-1">
              <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
                {supplier.name}
              </h1>
              <p className="text-sm text-gray-600 dark:text-white/60 mt-1">
                Created {formatDistanceToNow(createdAt, { addSuffix: true })}
              </p>
            </div>
          </div>

          {/* Site Status Card */}
          <GlassCard variant="emerald">
            <div className="p-4 sm:p-5">
              <p className="text-xs uppercase tracking-[0.2em] text-gray-600 dark:text-white/60 mb-3">
                Status
              </p>
              <Badge
                className={cn(
                  "text-sm border",
                  supplier.status
                    ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 "
                    : "bg-rose-500/20 text-rose-700 dark:text-rose-300 ",
                )}
              >
                {supplier.status ? (
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="h-3 w-3" />
                    Active
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <XCircle className="h-3 w-3" />
                    Inactive
                  </span>
                )}
              </Badge>
            </div>
          </GlassCard>

          {/* Site Information and Statistics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Site Information */}
            <GlassCard variant="orange">
              <div className="p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border bg-orange-100/50 dark:border-white/15 dark:bg-white/10">
                    <Truck className="h-4 w-4 text-gray-900 dark:text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Site Information
                  </h3>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm">
                    <Truck className="h-4 w-4 text-gray-500 dark:text-white/50" />
                    <span className="text-gray-600 dark:text-white/60">
                      Name:
                    </span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {supplier.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-sm">
                    <Warehouse className="h-4 w-4 text-gray-500 dark:text-white/50" />
                    <span className="text-gray-600 dark:text-white/60">
                      Assigned Warehouse:
                    </span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {supplier.warehouse?.name || "Unassigned"}
                    </span>
                  </div>

                  {supplier.description && (
                    <div className="pt-3 mt-3 border-t">
                      <p className="text-sm text-gray-600 dark:text-white/60 mb-1">
                        Description:
                      </p>
                      <p className="text-sm text-gray-900 dark:text-white">
                        {supplier.description}
                      </p>
                    </div>
                  )}

                  {supplier.notes && (
                    <div className="pt-3 mt-3 border-t">
                      <p className="text-sm text-gray-600 dark:text-white/60 mb-1">
                        Notes:
                      </p>
                      <p className="text-sm text-gray-900 dark:text-white whitespace-pre-line">
                        {supplier.notes}
                      </p>
                    </div>
                  )}

                  {supplier.transferRemarks && supplier.transferRemarks.length > 0 && (
                    <div className="pt-3 mt-3 border-t">
                      <p className="text-sm text-gray-600 dark:text-white/60 mb-2">
                        Recent Transfer Remarks:
                      </p>
                      <div className="space-y-2">
                        {supplier.transferRemarks.map((entry) => (
                          <div key={entry.id} className="rounded-lg border border-gray-300/20 dark:border-white/10 bg-white/30 dark:bg-white/5 p-2">
                            <p className="text-xs text-gray-500 dark:text-white/50">
                              {formatDateTimeInAppTimezone(entry.createdAt)}
                            </p>
                            <p className="text-sm text-gray-900 dark:text-white whitespace-pre-line">
                              {entry.remark}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-gray-500 dark:text-white/50" />
                    <span className="text-gray-600 dark:text-white/60">
                      Created:
                    </span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {formatDateTimeInAppTimezone(createdAt)}
                    </span>
                  </div>

                  {updatedAt && (
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-4 w-4 text-gray-500 dark:text-white/50" />
                      <span className="text-gray-600 dark:text-white/60">
                        Updated:
                      </span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {formatDateTimeInAppTimezone(updatedAt)}
                      </span>
                    </div>
                  )}

                  {/* Creator Information */}
                  {supplier.creator && (
                    <div className="pt-3 mt-3 border-t">
                      <div className="flex items-center gap-2 text-sm">
                        <User className="h-4 w-4 text-gray-500 dark:text-white/50" />
                        <span className="text-gray-600 dark:text-white/60">
                          Created by:
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">
                          {supplier.creator.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm mt-1">
                        <Mail className="h-4 w-4 text-gray-500 dark:text-white/50" />
                        <span className="text-gray-600 dark:text-white/60">
                          Email:
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">
                          {supplier.creator.email}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Updater Information */}
                  {supplier.updater && (
                    <div className="pt-3 mt-3 border-t">
                      <div className="flex items-center gap-2 text-sm">
                        <User className="h-4 w-4 text-gray-500 dark:text-white/50" />
                        <span className="text-gray-600 dark:text-white/60">
                          Updated by:
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">
                          {supplier.updater.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm mt-1">
                        <Mail className="h-4 w-4 text-gray-500 dark:text-white/50" />
                        <span className="text-gray-600 dark:text-white/60">
                          Email:
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">
                          {supplier.updater.email}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </GlassCard>

            {/* Statistics */}
            <GlassCard variant="teal">
              <div className="p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border bg-teal-100/50 dark:border-white/15 dark:bg-white/10">
                    <BarChart3 className="h-4 w-4 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Statistics
                    </h3>
                    <p className="text-xs text-gray-600 dark:text-white/60">
                      Summary of products and sales data
                    </p>
                  </div>
                </div>
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl border bg-white/30 dark:bg-white/5">
                    <p className="text-xs uppercase tracking-[0.18em] text-gray-600 dark:text-white/60 mb-1">
                      Total Products Available
                    </p>
                    <p className="text-xl font-semibold text-gray-900 dark:text-white">
                      {stats.totalQuantityAvailable}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl border bg-white/30 dark:bg-white/5">
                    <p className="text-xs uppercase tracking-[0.18em] text-gray-600 dark:text-white/60 mb-1">
                      Total Used Products
                    </p>
                    <p className="text-xl font-semibold text-gray-900 dark:text-white">
                      {stats.totalUsedProducts}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl border bg-white/30 dark:bg-white/5">
                    <p className="text-xs uppercase tracking-[0.18em] text-gray-600 dark:text-white/60 mb-1">
                      Total Unused Products
                    </p>
                    <p className="text-xl font-semibold text-gray-900 dark:text-white">
                      {stats.totalUnusedProducts}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl border bg-white/30 dark:bg-white/5">
                    <p className="text-xs uppercase tracking-[0.18em] text-gray-600 dark:text-white/60 mb-1">
                      Used Value / Unused Value
                    </p>
                    <p className="text-lg font-semibold text-gray-900 dark:text-white">
                      ${stats.usedValue.toFixed(2)} / ${stats.unusedValue.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Products from this Site */}
          {supplier.products && supplier.products.length > 0 && (
            <GlassCard variant="sky">
              <div className="p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border bg-sky-100/50 dark:border-white/15 dark:bg-white/10">
                    <Package className="h-4 w-4 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Products from this Site
                    </h3>
                    <p className="text-xs text-gray-600 dark:text-white/60">
                      {supplier.products.length} product
                      {supplier.products.length !== 1 ? "s" : ""} supplied
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                  {supplier.products.map((product) => (
                    <Link
                      key={product.id}
                      href={
                        embedInAdmin
                          ? `/admin/products/${product.id}`
                          : `/products/${product.id}`
                      }
                      className="flex items-center gap-3 p-4 rounded-xl border border-gray-300/20 dark:border-white/10 bg-white/30 dark:bg-white/5 hover:bg-white/50 dark:hover:bg-white/10 backdrop-blur-sm transition-colors"
                    >
                      {product.imageUrl && (
                        <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-white/50 dark:bg-white/5 border border-gray-300/20 dark:border-white/10 flex-shrink-0">
                          <Image
                            src={product.imageUrl ?? ""}
                            width={64}
                            height={64}
                            alt={product.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-900 dark:text-white truncate">
                          {product.name}
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-white/60">
                          SKU: {product.sku}
                        </p>
                        <p className="text-sm text-gray-600 dark:text-white/60">
                          Stock: {product.quantity} • {formatCurrency(product.price ?? 0)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </GlassCard>
          )}

          {/* Recent Orders */}
          {supplier.recentOrders && supplier.recentOrders.length > 0 && (
            <GlassCard variant="violet">
              <div className="p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border bg-violet-100/50 dark:border-white/15 dark:bg-white/10">
                    <ShoppingCart className="h-4 w-4 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Recent Orders
                    </h3>
                    <p className="text-xs text-gray-600 dark:text-white/60">
                      Latest orders containing products from this site
                    </p>
                  </div>
                </div>
                <div className="space-y-3 mt-4">
                  {supplier.recentOrders.map((order) => (
                    <Link
                      key={order.id}
                      href={
                        embedInAdmin
                          ? `/admin/orders/${order.orderId}`
                          : `/orders/${order.orderId}`
                      }
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-gray-300/20 dark:border-white/10 bg-white/30 dark:bg-white/5 hover:bg-white/50 dark:hover:bg-white/10 backdrop-blur-sm transition-colors gap-3"
                    >
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900 dark:text-white">
                          Order {order.orderNumber}
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-white/60 mt-1">
                          Product: {order.productName} (SKU: {order.productSku})
                        </p>
                        <p className="text-sm text-gray-600 dark:text-white/60">
                          Quantity: {order.quantity} × {formatCurrency(order.price)}{" "}
                          • Date:{" "}
                          {new Date(order.orderDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        {/* Sale price style: crossed-out subtotal + actual proportional amount */}
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {typeof order.proportionalAmount === "number" &&
                          order.proportionalAmount !== order.subtotal ? (
                            <>
                              <span className="text-gray-500 dark:text-white/50 line-through mr-2">
                                {formatCurrency(order.subtotal)}
                              </span>
                              <span className="text-rose-600 dark:text-rose-400">
                                {formatCurrency(order.proportionalAmount)}
                              </span>
                            </>
                          ) : (
                            formatCurrency(order.subtotal)
                          )}
                        </p>
                        <Badge
                          className={cn(
                            "text-xs mt-1 border",
                            order.orderStatus === "cancelled" &&
                              "bg-rose-500/20 text-rose-700 dark:text-rose-300 ",
                            order.orderStatus === "delivered" &&
                              "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 ",
                            order.orderStatus !== "cancelled" &&
                              order.orderStatus !== "delivered" &&
                              "bg-blue-500/20 text-blue-700 dark:text-blue-300 ",
                          )}
                        >
                          {order.orderStatus
                            ? order.orderStatus.charAt(0).toUpperCase() +
                              order.orderStatus.slice(1).toLowerCase()
                            : ""}
                        </Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </GlassCard>
          )}

          {/* Actions — Back, Edit, Duplicate, Delete; responsive (stack on small, row on larger) */}
          <div className="flex flex-col sm:flex-row flex-wrap gap-2 sm:gap-4">
            <Button
              variant="outline"
              onClick={handleBack}
              className="w-full sm:w-auto gap-2 rounded-xl border-gray-400/30 bg-white/50 dark:bg-white/5 hover:bg-gray-100/50 dark:hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              Back
            </Button>
            <Button
              variant="outline"
              onClick={handleEditSupplier}
              disabled={isGlobalDemo}
              className="w-full sm:w-auto gap-2 rounded-xl "
            >
              <Edit className="h-4 w-4 shrink-0" />
              Edit Site
            </Button>
            <Button
              variant="outline"
              onClick={handleDuplicateSupplier}
              disabled={isCopying || isGlobalDemo}
              className="w-full sm:w-auto gap-2 rounded-xl "
            >
              <Copy className="h-4 w-4 shrink-0" />
              {isCopying ? "Duplicating..." : "Create Duplicate"}
            </Button>
            <Button
              onClick={() => setDeleteDialogOpen(true)}
              disabled={isDeleting}
              className="w-full sm:w-auto gap-2 rounded-xl border text-white dark:text-white0 "
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              {isDeleting ? "Deleting..." : "Delete Site"}
            </Button>
          </div>

          {/* Delete confirmation — same pattern as site actions */}
          <AlertDialogWrapper
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
            title="Are you absolutely sure?"
            description={`This action cannot be undone. This will permanently delete the site "${supplier.name}".`}
            actionLabel="Delete"
            actionLoadingLabel="Deleting..."
            isLoading={isDeleting}
            onAction={handleConfirmDeleteSupplier}
            onCancel={() => setDeleteDialogOpen(false)}
            actionVariant="destructive"
          />

          {/* Edit dialog — opened by "Edit Site"; toasts from mutation hooks */}
          <SupplierDialog
            open={editDialogOpen}
            onOpenChange={(open) => {
              setEditDialogOpen(open);
              if (!open) setEditingSupplier(null);
            }}
            editingSupplier={editingSupplier}
            onEditSupplier={(s) => setEditingSupplier(s)}
          >
            <div style={{ display: "none" }} aria-hidden />
          </SupplierDialog>
        </div>
      </PageContentWrapper>
    </PageWrapper>
  );
}
