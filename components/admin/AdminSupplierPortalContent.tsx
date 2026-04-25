"use client";

import React, { useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AnalyticsCard } from "@/components/ui/analytics-card";
import { AnalyticsCardSkeleton } from "@/components/ui/analytics-card-skeleton";
import { PageContentWrapper } from "@/components/shared";
import { useSupplierPortal, useSuppliers, useWarehouses } from "@/hooks/queries";
import { queryKeys } from "@/lib/react-query";
import { useAuth } from "@/contexts";
import { useToast } from "@/hooks/use-toast";
import {
  Truck,
  Package,
  ShoppingCart,
  DollarSign,
  ArrowRight,
  Loader2,
  ArrowRightLeft,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import type { Supplier, SupplierPortalRecentProduct, SupplierPortalStats, Warehouse } from "@/types";

type CardVariant = "sky" | "emerald" | "amber" | "violet" | "blue" | "teal";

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
        "group rounded-[20px] border p-4 sm:p-5 backdrop-blur-sm transition-all duration-300 bg-white/60 dark:bg-white/5",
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

export type AdminSupplierPortalContentProps = {
  initialStats?: SupplierPortalStats | null;
};

function getStatusColor(status: string): string {
  switch (status) {
    case "in_stock":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300";
    case "low_stock":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
    case "out_of_stock":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
    case "pending":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
    case "confirmed":
    case "completed":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300";
    case "processing":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
    case "cancelled":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300";
  }
}

export default function AdminSupplierPortalContent({
  initialStats,
}: AdminSupplierPortalContentProps = {}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { isCheckingAuth } = useAuth();
  const portalQuery = useSupplierPortal();
  const suppliersQuery = useSuppliers();
  const warehousesQuery = useWarehouses();
  const stats = portalQuery.data ?? initialStats ?? null;
  const suppliers = suppliersQuery.data ?? [];
  const warehouses = warehousesQuery.data ?? [];

  const getSiteWarehouseId = (site?: Supplier | null): string | null => {
    return site?.warehouseId ?? site?.warehouse?.id ?? null;
  };

  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [transferProduct, setTransferProduct] =
    useState<SupplierPortalRecentProduct | null>(null);
  const [transferSourceType, setTransferSourceType] = useState<"site" | "warehouse">("site");
  const [sourceSiteId, setSourceSiteId] = useState("");
  const [sourceWarehouseSelectionId, setSourceWarehouseSelectionId] = useState("");
  const [transferTargetType, setTransferTargetType] = useState<"site" | "warehouse">("site");
  const [destinationSiteId, setDestinationSiteId] = useState("");
  const [destinationWarehouseId, setDestinationWarehouseId] = useState("");
  const [transferQuantity, setTransferQuantity] = useState("1");
  const [transferNotes, setTransferNotes] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);

  const sourceSite = useMemo<Supplier | null>(() => {
    if (!sourceSiteId) return null;
    return suppliers.find((site) => site.id === sourceSiteId) ?? null;
  }, [suppliers, sourceSiteId]);

  const sourceWarehouseId = useMemo<string | null>(() => {
    if (transferSourceType === "site") {
      return getSiteWarehouseId(sourceSite);
    }
    return sourceWarehouseSelectionId || null;
  }, [transferSourceType, sourceSite, sourceWarehouseSelectionId]);

  const sourceWarehouse = useMemo<Warehouse | null>(() => {
    if (!sourceWarehouseId) return null;
    return warehouses.find((warehouse) => warehouse.id === sourceWarehouseId) ?? null;
  }, [warehouses, sourceWarehouseId]);

  const siteSourceOptions = useMemo(() => suppliers, [suppliers]);

  const siteTransferOptions = useMemo(() => {
    return suppliers.filter((site) => site.id !== sourceSiteId);
  }, [suppliers, sourceSiteId]);

  const warehouseTransferOptions = useMemo(() => {
    return warehouses.filter((warehouse) => warehouse.id !== sourceWarehouseId);
  }, [warehouses, sourceWarehouseId]);

  useLayoutEffect(() => {
    if (initialStats != null) {
      queryClient.setQueryData(
        queryKeys.supplierPortal.overview(),
        initialStats,
      );
    }
  }, [queryClient, initialStats]);

  const loading = isCheckingAuth || portalQuery.isPending;

  const resetTransferForm = () => {
    setTransferSourceType("site");
    setSourceSiteId(transferProduct?.supplierId ?? "");
    setSourceWarehouseSelectionId("");
    setTransferTargetType("site");
    setDestinationSiteId("");
    setDestinationWarehouseId("");
    setTransferQuantity("1");
    setTransferNotes("");
  };

  const openTransferDialog = (product: SupplierPortalRecentProduct) => {
    setTransferProduct(product);
    setTransferSourceType("site");
    setSourceSiteId(product.supplierId);
    setSourceWarehouseSelectionId("");
    setTransferTargetType("site");
    setDestinationSiteId("");
    setDestinationWarehouseId("");
    setTransferQuantity("1");
    setTransferNotes("");
    setTransferDialogOpen(true);
  };

  const handleCloseTransferDialog = () => {
    setTransferDialogOpen(false);
    setTransferProduct(null);
    resetTransferForm();
  };

  const resolveSiteWarehouseId = async (siteId: string): Promise<string | null> => {
    const fromList = getSiteWarehouseId(
      suppliers.find((site) => site.id === siteId) ?? null,
    );
    if (fromList) return fromList;

    try {
      const response = await fetch(`/api/suppliers/${siteId}`);
      if (!response.ok) return null;
      const site = (await response.json()) as Supplier;
      return getSiteWarehouseId(site);
    } catch {
      return null;
    }
  };

  const handleSubmitTransfer = async () => {
    if (!transferProduct) return;

    // Validate source is selected
    if (transferSourceType === "site" && !sourceSiteId) {
      toast({
        title: "Source Site Required",
        description: "Select a source site.",
        variant: "destructive",
      });
      return;
    }
    if (transferSourceType === "warehouse" && !sourceWarehouseSelectionId) {
      toast({
        title: "Source Warehouse Required",
        description: "Select a source warehouse.",
        variant: "destructive",
      });
      return;
    }

    // Validate destination is selected
    if (transferTargetType === "site" && !destinationSiteId) {
      toast({
        title: "Destination Site Required",
        description: "Select a destination site.",
        variant: "destructive",
      });
      return;
    }
    if (transferTargetType === "warehouse" && !destinationWarehouseId) {
      toast({
        title: "Destination Warehouse Required",
        description: "Select a destination warehouse.",
        variant: "destructive",
      });
      return;
    }

    // Get warehouse IDs (may be null if site doesn't have assigned warehouse)
    let fromWarehouseId: string | null = null;
    if (transferSourceType === "site") {
      fromWarehouseId = await resolveSiteWarehouseId(sourceSiteId);
    } else {
      fromWarehouseId = sourceWarehouseSelectionId || null;
    }

    const quantity = Number.parseInt(transferQuantity, 10);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast({
        title: "Invalid Quantity",
        description: "Please enter a valid transfer quantity.",
        variant: "destructive",
      });
      return;
    }

    // Get destination warehouse ID (may be null if site doesn't have assigned warehouse)
    let toWarehouseId: string | null = null;
    if (transferTargetType === "site") {
      toWarehouseId = await resolveSiteWarehouseId(destinationSiteId);
    } else {
      toWarehouseId = destinationWarehouseId || null;
    }

    const isSiteToSiteTransfer =
      transferSourceType === "site" && transferTargetType === "site";

    // Only check for same warehouse if both are warehouse-to-warehouse transfers with warehouse IDs
    if (
      toWarehouseId &&
      fromWarehouseId &&
      toWarehouseId === fromWarehouseId &&
      !isSiteToSiteTransfer
    ) {
      toast({
        title: "Invalid Transfer",
        description: "Source and destination warehouses cannot be the same.",
        variant: "destructive",
      });
      return;
    }

    setIsTransferring(true);
    try {
      const response = await fetch("/api/operations/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: transferProduct.id,
          fromWarehouseId,
          toWarehouseId,
          allowSameWarehouse: isSiteToSiteTransfer && toWarehouseId === fromWarehouseId,
          sourceType: transferSourceType,
          targetType: transferTargetType,
          sourceSiteId: transferSourceType === "site" ? sourceSiteId : null,
          destinationSiteId:
            transferTargetType === "site" ? destinationSiteId : null,
          quantity,
          notes: transferNotes,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.error || "Failed to transfer stock");
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.supplierPortal.overview() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.warehouses.lists() }),
      ]);

      toast({
        title: "Transfer Completed",
        description: `Transferred ${quantity} unit(s) of ${transferProduct.name}.`,
      });
      handleCloseTransferDialog();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to transfer stock";
      toast({
        title: "Transfer Failed",
        description:
          message === "Insufficient stock in source warehouse"
            ? "Insufficient transferable stock in warehouse allocations for this product."
            : message,
        variant: "destructive",
      });
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <PageContentWrapper>
      <div className="mx-auto space-y-6">
        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-white">
            Site Portal
          </h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
            Overview of site entities, their products, orders, and activity.
          </p>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-4 items-stretch">
          {loading || !stats ? (
            <>
              <AnalyticsCardSkeleton />
              <AnalyticsCardSkeleton />
              <AnalyticsCardSkeleton />
              <AnalyticsCardSkeleton />
            </>
          ) : (
            <>
              <AnalyticsCard
                title="Sites"
                value={stats.counts?.suppliers}
                icon={Truck}
                description="Site entities"
                variant="violet"
              />
              <AnalyticsCard
                title="Products"
                value={stats.counts?.products}
                icon={Package}
                description="From all sites"
                variant="sky"
              />
              <AnalyticsCard
                title="Orders"
                value={stats.counts?.orders}
                icon={ShoppingCart}
                description="Containing site products"
                variant="emerald"
              />
              <AnalyticsCard
                title="Inventory Value"
                value={`$${stats.counts?.totalValue.toLocaleString()}`}
                icon={DollarSign}
                description="Total product value"
                variant="amber"
              />
            </>
          )}
        </div>

        {/* Recent products & orders — glassmorphic cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent products */}
          <GlassCard variant="sky">
            <div className="flex items-center gap-3 mb-4">
              <div
                className={cn(
                  "p-2.5 rounded-xl border",
                  variantConfig.sky.iconBg,
                  " dark:bg-sky-500/20",
                )}
              >
                <Package className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              </div>
              <div>
                <h3 className="text-md sm:text-lg font-semibold text-gray-900 dark:text-white">
                  Recent Site Products
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Last 10 products from sites
                </p>
              </div>
            </div>
            {loading || !stats ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : stats.recentProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No site products yet.
              </p>
            ) : (
              <ul className="divide-y divide-sky-200/40 dark:divide-white/10">
                {stats.recentProducts.map((p) => (
                  <li
                    key={p.id}
                    className="py-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/products/${p.id}`}
                        className="font-medium text-sm text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300 truncate block"
                      >
                        {p.name}
                      </Link>
                      <span className="text-xs text-muted-foreground truncate block">
                        {p.supplierName} · {p.sku ?? "—"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8"
                        onClick={() => openTransferDialog(p)}
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5 mr-1" />
                        Transfer
                      </Button>
                      <Badge className={getStatusColor(p.status)}>
                        {p.status.replace("_", " ")}
                      </Badge>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        ${p.price.toLocaleString()}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {stats && stats.recentProducts.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                asChild
                className="mt-3 w-full rounded-xl border dark:border-white/10"
              >
                <Link href="/admin/products" className="gap-1">
                  View all products <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            )}
          </GlassCard>

          {/* Recent orders */}
          <GlassCard variant="emerald">
            <div className="flex items-center gap-3 mb-4">
              <div
                className={cn(
                  "p-2.5 rounded-xl border",
                  variantConfig.emerald.iconBg,
                  " dark:bg-emerald-500/20",
                )}
              >
                <ShoppingCart className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <h3 className="text-md sm:text-lg font-semibold text-gray-900 dark:text-white">
                  Recent Site Orders
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Last 10 orders containing site products
                </p>
              </div>
            </div>
            {loading || !stats ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : stats.recentOrders.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No site orders yet.
              </p>
            ) : (
              <ul className="divide-y divide-emerald-200/40 dark:divide-white/10">
                {stats.recentOrders.map((o) => (
                  <li
                    key={o.id}
                    className="py-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-medium text-sm text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300 truncate block"
                      >
                        {o.orderNumber}
                      </Link>
                      <span className="text-xs text-muted-foreground truncate block">
                        {o.supplierName} ·{" "}
                        {format(new Date(o.createdAt), "MMM d, yyyy")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Badge className={getStatusColor(o.status)}>
                        {o.status}
                      </Badge>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        ${o.total.toLocaleString()}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {stats && stats.recentOrders.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                asChild
                className="mt-3 w-full rounded-xl border dark:border-white/10"
              >
                <Link href="/admin/orders" className="gap-1">
                  View all orders <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            )}
          </GlassCard>
        </div>

        {/* Sites table — glassmorphic card */}
        <GlassCard variant="violet">
          <div className="flex items-center gap-3 mb-4">
            <div
              className={cn(
                "p-2.5 rounded-xl border",
                variantConfig.violet.iconBg,
                " dark:bg-violet-500/20",
              )}
            >
              <Truck className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <h3 className="text-md sm:text-lg font-semibold text-gray-900 dark:text-white">
                Sites
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-400">
                Site entities and their product/order summary
              </p>
            </div>
          </div>
          {loading || !stats ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : stats.suppliers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No sites yet. Add sites from the Sites page.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b dark:border-white/10 text-left text-gray-600 dark:text-gray-400">
                    <th className="py-3 pr-4 font-medium">Name</th>
                    <th className="py-3 pr-4 hidden sm:table-cell font-medium">
                      Email
                    </th>
                    <th className="py-3 pr-4 text-right font-medium">
                      Products
                    </th>
                    <th className="py-3 pr-4 text-right font-medium">Orders</th>
                    <th className="py-3 text-right font-medium">
                      Inventory Value
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-200/40 dark:divide-white/10">
                  {stats.suppliers.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4">
                        <Link
                          href={`/admin/suppliers/${s.id}`}
                          className="font-medium text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300"
                        >
                          {s.name}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 hidden sm:table-cell text-muted-foreground truncate max-w-[200px]">
                        {s.email}
                      </td>
                      <td className="py-3 pr-4 text-right text-gray-900 dark:text-white">
                        {s.productCount}
                      </td>
                      <td className="py-3 pr-4 text-right text-gray-900 dark:text-white">
                        {s.orderCount}
                      </td>
                      <td className="py-3 text-right font-medium text-gray-900 dark:text-white">
                        ${s.totalValue.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {stats && stats.suppliers.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="mt-4 w-full rounded-xl border dark:border-white/10"
            >
              <Link href="/suppliers" className="gap-1">
                Manage sites <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </GlassCard>

        <Dialog open={transferDialogOpen} onOpenChange={setTransferDialogOpen}>
          <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Transfer Product Stock</DialogTitle>
              <DialogDescription>
                Transfer between site and warehouse combinations using explicit source and destination.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="rounded-lg border p-3 bg-muted/20">
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  Product: {transferProduct?.name ?? "-"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Source Site: {sourceSite?.name ?? "Unknown"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Source Warehouse: {sourceWarehouse?.name ?? "Unassigned"}
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Transfer From</label>
                <Select
                  value={transferSourceType}
                  onValueChange={(value: "site" | "warehouse") => {
                    setTransferSourceType(value);
                    setSourceWarehouseSelectionId("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="site">Site</SelectItem>
                    <SelectItem value="warehouse">Warehouse</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {transferSourceType === "site" ? (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Source Site</label>
                  <Select value={sourceSiteId} onValueChange={setSourceSiteId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select source site" />
                    </SelectTrigger>
                    <SelectContent>
                      {siteSourceOptions.map((site) => (
                        <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Source Warehouse</label>
                  <Select
                    value={sourceWarehouseSelectionId}
                    onValueChange={setSourceWarehouseSelectionId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select source warehouse" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((warehouse) => (
                        <SelectItem key={warehouse.id} value={warehouse.id}>
                          {warehouse.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium">Transfer To</label>
                <Select
                  value={transferTargetType}
                  onValueChange={(value: "site" | "warehouse") => {
                    setTransferTargetType(value);
                    setDestinationSiteId("");
                    setDestinationWarehouseId("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="site">Another Site</SelectItem>
                    <SelectItem value="warehouse">Warehouse</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {transferTargetType === "site" ? (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Destination Site</label>
                  <Select value={destinationSiteId} onValueChange={setDestinationSiteId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select destination site" />
                    </SelectTrigger>
                    <SelectContent>
                      {siteTransferOptions.map((site) => (
                        <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Destination Warehouse</label>
                  <Select value={destinationWarehouseId} onValueChange={setDestinationWarehouseId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select destination warehouse" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouseTransferOptions.map((warehouse) => (
                        <SelectItem key={warehouse.id} value={warehouse.id}>
                          {warehouse.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium">Quantity</label>
                <Input
                  type="number"
                  min={1}
                  value={transferQuantity}
                  onChange={(event) => setTransferQuantity(event.target.value)}
                  placeholder="Enter quantity"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Notes (optional)</label>
                <Input
                  value={transferNotes}
                  onChange={(event) => setTransferNotes(event.target.value)}
                  placeholder="Reason or remarks"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={handleCloseTransferDialog} disabled={isTransferring}>
                Cancel
              </Button>
              <Button onClick={handleSubmitTransfer} disabled={isTransferring}>
                {isTransferring ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Transferring...
                  </>
                ) : (
                  "Confirm Transfer"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PageContentWrapper>
  );
}
