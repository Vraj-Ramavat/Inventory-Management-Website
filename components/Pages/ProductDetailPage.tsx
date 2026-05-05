/**
 * Product Detail Page
 * Displays detailed information about a single product
 */

"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  Package,
  Calendar,
  Tag,
  Truck,
  DollarSign,
  TrendingUp,
  ShoppingCart,
  BarChart3,
  Image as ImageIcon,
  User,
  Mail,
  Edit,
  Copy,
  Trash2,
  Warehouse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  useProduct,
  useCreateProduct,
  useDeleteProduct,
  useProducts,
} from "@/hooks/queries";
import { useBackWithRefresh } from "@/hooks/use-back-with-refresh";
import { useAuth } from "@/contexts";
import { useProductStore } from "@/stores";
import Navbar from "@/components/layouts/Navbar";
import { PageContentWrapper } from "@/components/shared";
import { formatDistanceToNow } from "date-fns";
import type { Product, ProductStatus } from "@/types";
import { cn } from "@/lib/utils";
import { formatCurrency } from "lib/currency";
import Image from "next/image";
import ProductFormDialog from "@/components/products/ProductFormDialog";
import { AlertDialogWrapper } from "@/components/dialogs";
import ProductReviewsSection from "@/components/product-reviews/ProductReviewsSection";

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

/**
 * Get status badge variant based on product status
 */
function getStatusBadgeVariant(
  status?: ProductStatus,
): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "Available":
      return "default";
    case "Stock Low":
      return "secondary";
    case "Stock Out":
      return "destructive";
    default:
      return "outline";
  }
}

export type ProductDetailPageProps = { embedInAdmin?: boolean };

export default function ProductDetailPage({
  embedInAdmin,
}: ProductDetailPageProps = {}) {
  const params = useParams();
  const router = useRouter();
  const { handleBack } = useBackWithRefresh("product");
  const productId = params?.id as string;
  const { user, isCheckingAuth } = useAuth();
  const isMountedRef = useRef(false);
  const [isMounted, setIsMounted] = useState(false);

  const PageWrapper = embedInAdmin ? React.Fragment : Navbar;

  // Fetch product details
  const { data: product, isLoading, isError, error } = useProduct(productId);
  const { data: allProducts = [] } = useProducts();
  const { setSelectedProduct, setOpenProductDialog } = useProductStore();
  const createProductMutation = useCreateProduct();
  const deleteProductMutation = useDeleteProduct();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const isCopying = createProductMutation.isPending;
  const isDeleting = deleteProductMutation.isPending;
  const isSupplierRole = user?.role === "supplier";
  const isClientRole = user?.role === "client";
  const disableCrud = isSupplierRole || isClientRole;

  // Edit: open product form dialog with current product (same as ProductActions)
  const handleEditProduct = () => {
    if (!product) return;
    const productForForm: Product = {
      ...product,
      category:
        typeof product.category === "object"
          ? (product.category as { name?: string })?.name
          : (product as { category?: string }).category,
      supplier:
        typeof product.supplier === "object"
          ? (product.supplier as { name?: string })?.name
          : (product as { supplier?: string }).supplier,
    };
    setSelectedProduct(productForForm);
    setOpenProductDialog(true);
  };

  // Duplicate: create a copy (same as ProductActions, use mutate + callbacks to avoid unhandled rejection)
  const handleDuplicateProduct = () => {
    if (!product) return;
    const uniqueSku = `${product.sku}-${Date.now()}`;
    createProductMutation.mutate(
      {
        name: `${product.name} (copy)`,
        sku: uniqueSku,
        price: product.price,
        quantity: product.quantity,
        status: (product.status as ProductStatus) || "Available",
        categoryId: product.categoryId,
        supplierId: product.supplierId,
        userId: product.userId,
      },
      {
        onSuccess: () => {
          router.refresh();
        },
      },
    );
  };

  // Delete: confirm then delete (same as ProductActions)
  const handleConfirmDeleteProduct = () => {
    if (!product) return;
    deleteProductMutation.mutate(product.id, {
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
              Product Not Found
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {error instanceof Error
                ? error.message
                : "Failed to load product details"}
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
  if (showSkeleton || !product) {
    return (
      <PageWrapper>
        <PageContentWrapper>
          <div className="max-w-9xl mx-auto space-y-6">
            {/* Header Skeleton */}
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 bg-gray-200/50 dark:bg-white/10 rounded-xl animate-pulse" />
              <div className="h-8 w-48 bg-gray-200/50 dark:bg-white/10 rounded-xl animate-pulse" />
            </div>

            {/* Product Image & QR Skeleton */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <GlassCard variant="sky">
                <div className="p-4 sm:p-5">
                  <div className="h-6 w-32 bg-gray-200/50 dark:bg-white/10 rounded-lg animate-pulse mb-4" />
                  <div className="h-64 w-full bg-gray-200/50 dark:bg-white/10 rounded-xl animate-pulse" />
                </div>
              </GlassCard>
              <GlassCard variant="violet">
                <div className="p-4 sm:p-5">
                  <div className="h-6 w-32 bg-gray-200/50 dark:bg-white/10 rounded-lg animate-pulse mb-4" />
                  <div className="h-64 w-full bg-gray-200/50 dark:bg-white/10 rounded-xl animate-pulse" />
                </div>
              </GlassCard>
            </div>

            {/* Status Cards Skeleton */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(["emerald", "amber", "blue"] as CardVariant[]).map(
                (variant) => (
                  <GlassCard key={variant} variant={variant}>
                    <div className="p-4 sm:p-5">
                      <div className="h-4 w-20 bg-gray-200/50 dark:bg-white/10 rounded animate-pulse mb-3" />
                      <div className="h-8 w-32 bg-gray-200/50 dark:bg-white/10 rounded-xl animate-pulse" />
                    </div>
                  </GlassCard>
                ),
              )}
            </div>

            {/* Info and Statistics Skeleton */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <GlassCard variant="teal">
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
              <GlassCard variant="orange">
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
  const createdAt = new Date(product.createdAt);
  const updatedAt = product.updatedAt ? new Date(product.updatedAt) : null;

  // Product statistics
  const stats = product.statistics || {
    totalQuantitySold: 0,
    totalRevenue: 0,
    uniqueOrders: 0,
    totalValue: 0,
    totalProductAvailable: 0,
    usedProducts: 0,
    unusedProducts: 0,
    totalProductValuation: 0,
    usedProductsValuation: 0,
    unusedProductsValuation: 0,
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
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-semibold text-gray-900 dark:text-white truncate">
                {product.name}
              </h1>
              <p className="text-sm text-gray-600 dark:text-white/60 mt-1">
                Created{" "}
                {formatDistanceToNow(createdAt, { addSuffix: true })}
              </p>
            </div>
          </div>

          {/* Product Image */}
          <div className="grid grid-cols-1 gap-6">
            {/* Product Image */}
            <GlassCard variant="sky">
              <div className="p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border bg-sky-100/50 dark:border-white/15 dark:bg-white/10">
                    <ImageIcon className="h-4 w-4 text-gray-900 dark:text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Product Image
                  </h3>
                </div>
                {product.imageUrl ? (
                  <div className="relative w-full h-64 rounded-xl overflow-hidden bg-white/50 dark:bg-white/5 border border-gray-300/20 dark:border-white/10">
                    <Image
                      src={product.imageUrl}
                      alt={product.name}
                      fill
                      className="object-contain"
                      sizes="(max-width: 768px) 100vw, 50vw"
                    />
                  </div>
                ) : (
                  <div className="w-full h-64 rounded-xl bg-white/30 dark:bg-white/5 border border-gray-300/20 dark:border-white/10 flex items-center justify-center">
                    <p className="text-gray-500 dark:text-white/50">
                      No image available
                    </p>
                  </div>
                )}
              </div>
            </GlassCard>
          </div>

          {/* Product Status Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <GlassCard variant="emerald">
              <div className="p-4 sm:p-5">
                <p className="text-xs uppercase tracking-[0.2em] text-gray-600 dark:text-white/60 mb-3">
                  Status
                </p>
                <Badge
                  className={cn(
                    "text-sm border",
                    product.status === "Available" &&
                      "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 ",
                    product.status === "Stock Low" &&
                      "bg-amber-500/20 text-amber-700 dark:text-amber-300 ",
                    product.status === "Stock Out" &&
                      "bg-rose-500/20 text-rose-700 dark:text-rose-300 ",
                    !product.status &&
                      "bg-gray-500/20 text-gray-700 dark:text-gray-300 border-gray-400/30",
                  )}
                >
                  {product.status || "N/A"}
                </Badge>
              </div>
            </GlassCard>

            <GlassCard variant="amber">
              <div className="p-4 sm:p-5">
                <p className="text-xs uppercase tracking-[0.2em] text-gray-600 dark:text-white/60 mb-3">
                  Stock
                </p>
                <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                  {product.quantity - (product.reservedQuantity ?? 0)}
                  <span className="text-sm font-normal text-gray-600 dark:text-white/60 ml-1">
                    available
                  </span>
                </p>
                {(product.reservedQuantity ?? 0) > 0 && (
                  <p className="text-sm text-gray-600 dark:text-white/60 mt-1">
                    {product.reservedQuantity} reserved · {product.quantity}{" "}
                    total
                  </p>
                )}
              </div>
            </GlassCard>

            <GlassCard variant="blue">
              <div className="p-4 sm:p-5">
                <p className="text-xs uppercase tracking-[0.2em] text-gray-600 dark:text-white/60 mb-3">
                  Price
                </p>
                <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                  {formatCurrency(product.price)}
                </p>
              </div>
            </GlassCard>
          </div>

          {/* Product Information and Statistics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Product Information */}
            <GlassCard variant="teal">
              <div className="p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border bg-teal-100/50 dark:border-white/15 dark:bg-white/10">
                    <Package className="h-4 w-4 text-gray-900 dark:text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Product Information
                  </h3>
                </div>
                <div className="space-y-4">
                  {product.category && typeof product.category === "object" && (
                    <div className="flex items-center gap-2 text-sm">
                      <Tag className="h-4 w-4 text-gray-500 dark:text-white/50" />
                      <span className="text-gray-600 dark:text-white/60">
                        Category:
                      </span>
                      <Link
                        href={
                          embedInAdmin
                            ? `/admin/categories/${product.category.id}`
                            : `/categories/${product.category.id}`
                        }
                        className="font-medium text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300"
                      >
                        {product.category.name}
                      </Link>
                    </div>
                  )}

                  {product.supplier && typeof product.supplier === "object" && (
                    <div className="flex items-center gap-2 text-sm">
                      <Truck className="h-4 w-4 text-gray-500 dark:text-white/50" />
                      <span className="text-gray-600 dark:text-white/60">
                        Source Site:
                      </span>
                      <Link
                        href={
                          embedInAdmin
                            ? `/admin/suppliers/${product.supplier.id}`
                            : `/suppliers/${product.supplier.id}`
                        }
                        className="font-medium text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300"
                      >
                        {product.supplier.name}
                      </Link>
                    </div>
                  )}

                  {product.siteLocations && product.siteLocations.length > 0 && (
                    <div className="pt-3 mt-3 border-t space-y-3">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <Truck className="h-4 w-4 text-gray-500 dark:text-white/50" />
                        <span className="text-gray-900 dark:text-white">
                          Current Site Locations
                        </span>
                      </div>
                      <div className="space-y-2 ml-6">
                        {product.siteLocations.map((location) => (
                          <div key={location.siteId} className="text-xs space-y-1">
                            <p className="font-medium text-gray-900 dark:text-white">
                              {location.siteName}
                            </p>
                            <p className="text-gray-600 dark:text-white/60">
                              Available: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{location.quantity}</span>
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Warehouse Locations - show all sites with this product */}
                  {product.warehouseLocations && product.warehouseLocations.length > 0 && (
                    <div className="pt-3 mt-3 border-t space-y-3">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <Warehouse className="h-4 w-4 text-gray-500 dark:text-white/50" />
                        <span className="text-gray-900 dark:text-white">
                          Current Warehouse Locations
                        </span>
                      </div>
                      <div className="space-y-2 ml-6">
                        {product.warehouseLocations.map((location) => (
                          <div key={location.warehouseId} className="text-xs space-y-1">
                            <p className="font-medium text-gray-900 dark:text-white">
                              {location.warehouseName}
                            </p>
                            <p className="text-gray-600 dark:text-white/60">
                              Type: <span className="font-medium">{location.warehouseType || "Standard"}</span>
                            </p>
                            {location.address && (
                              <p className="text-gray-600 dark:text-white/60">
                                Address: <span className="font-medium">{location.address}</span>
                              </p>
                            )}
                            <div className="flex gap-3 pt-1">
                              <span className="text-gray-600 dark:text-white/60">
                                Available: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{location.availableQuantity}</span>
                              </span>
                              {location.reservedQuantity > 0 && (
                                <span className="text-gray-600 dark:text-white/60">
                                  Reserved: <span className="font-semibold text-amber-600 dark:text-amber-400">{location.reservedQuantity}</span>
                                </span>
                              )}
                            </div>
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
                      {createdAt.toLocaleDateString()}{" "}
                      {createdAt.toLocaleTimeString()}
                    </span>
                  </div>

                  {updatedAt && (
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-4 w-4 text-gray-500 dark:text-white/50" />
                      <span className="text-gray-600 dark:text-white/60">
                        Updated:
                      </span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {updatedAt.toLocaleDateString()}{" "}
                        {updatedAt.toLocaleTimeString()}
                      </span>
                    </div>
                  )}

                  {/* Creator Information */}
                  {product.creator && (
                    <div className="pt-3 mt-3 border-t">
                      <div className="flex items-center gap-2 text-sm">
                        <User className="h-4 w-4 text-gray-500 dark:text-white/50" />
                        <span className="text-gray-600 dark:text-white/60">
                          Created by:
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">
                          {product.creator.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm mt-1">
                        <Mail className="h-4 w-4 text-gray-500 dark:text-white/50" />
                        <span className="text-gray-600 dark:text-white/60">
                          Email:
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">
                          {product.creator.email}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Updater Information */}
                  {product.updater && (
                    <div className="pt-3 mt-3 border-t">
                      <div className="flex items-center gap-2 text-sm">
                        <User className="h-4 w-4 text-gray-500 dark:text-white/50" />
                        <span className="text-gray-600 dark:text-white/60">
                          Updated by:
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">
                          {product.updater.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm mt-1">
                        <Mail className="h-4 w-4 text-gray-500 dark:text-white/50" />
                        <span className="text-gray-600 dark:text-white/60">
                          Email:
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">
                          {product.updater.email}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </GlassCard>

            {/* Sales Statistics */}
            <GlassCard variant="orange">
              <div className="p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border bg-orange-100/50 dark:border-white/15 dark:bg-white/10">
                    <BarChart3 className="h-4 w-4 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Sales Statistics
                    </h3>
                    <p className="text-xs text-gray-600 dark:text-white/60">
                      Summary of sales and inventory data
                    </p>
                  </div>
                </div>
                <div className="space-y-4 mt-4">
                  <div className="flex justify-between items-center p-3 rounded-xl border">
                    <span className="text-sm text-gray-600 dark:text-white/70">
                      Total Product Available:
                    </span>
                    <span className="text-lg font-semibold text-gray-900 dark:text-white">
                      {stats.totalProductAvailable ?? 0}
                    </span>
                  </div>

                  <div className="flex justify-between items-center p-3 rounded-xl border">
                    <span className="text-sm text-gray-600 dark:text-white/70">
                      Used Products:
                    </span>
                    <span className="text-lg font-semibold text-gray-900 dark:text-white">
                      {stats.usedProducts ?? 0}
                    </span>
                  </div>

                  <div className="flex justify-between items-center p-3 rounded-xl border">
                    <span className="text-sm text-gray-600 dark:text-white/70">
                      Unused Products:
                    </span>
                    <span className="text-lg font-semibold text-gray-900 dark:text-white">
                      {stats.unusedProducts ?? 0}
                    </span>
                  </div>

                  <div className="flex justify-between items-center p-3 rounded-xl border">
                    <span className="text-sm text-gray-600 dark:text-white/70">
                      Total Product Valuation:
                    </span>
                    <span className="text-lg font-semibold text-blue-600 dark:text-blue-400">
                      {formatCurrency(stats.totalProductValuation ?? 0)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center p-3 rounded-xl border">
                    <span className="text-sm text-gray-600 dark:text-white/70">
                      Used Products Valuation:
                    </span>
                    <span className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(stats.usedProductsValuation ?? 0)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center p-3 rounded-xl border">
                    <span className="text-sm text-gray-600 dark:text-white/70">
                      Unused Products Valuation:
                    </span>
                    <span className="text-lg font-semibold text-amber-600 dark:text-amber-400">
                      {formatCurrency(stats.unusedProductsValuation ?? 0)}
                    </span>
                  </div>
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Recent Orders */}
          {product.recentOrders && product.recentOrders.length > 0 && (
            <GlassCard variant="rose">
              <div className="p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border bg-rose-100/50 dark:border-white/15 dark:bg-white/10">
                    <ShoppingCart className="h-4 w-4 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Recent Orders
                    </h3>
                    <p className="text-xs text-gray-600 dark:text-white/60">
                      Latest orders containing this product
                    </p>
                  </div>
                </div>
                <div className="space-y-3 mt-4">
                  {product.recentOrders.map((order) => (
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

          {/* Product Reviews */}
          <ProductReviewsSection
            productId={product.id}
            productName={product.name}
            variant="amber"
          />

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
            {!isSupplierRole && (
              <>
                <Button
                  variant="outline"
                  onClick={handleEditProduct}
                  disabled={disableCrud}
                  className="w-full sm:w-auto gap-2 rounded-xl "
                >
                  <Edit className="h-4 w-4 shrink-0" />
                  Edit Product
                </Button>
                <Button
                  variant="outline"
                  onClick={handleDuplicateProduct}
                  disabled={isCopying || disableCrud}
                  className="w-full sm:w-auto gap-2 rounded-xl "
                >
                  <Copy className="h-4 w-4 shrink-0" />
                  {isCopying ? "Duplicating..." : "Create Duplicate"}
                </Button>
                <Button
                  onClick={() => setDeleteDialogOpen(true)}
                  disabled={isDeleting || disableCrud}
                  className="w-full sm:w-auto gap-2 rounded-xl border text-white "
                >
                  <Trash2 className="h-4 w-4 shrink-0" />
                  {isDeleting ? "Deleting..." : "Delete Product"}
                </Button>
              </>
            )}
          </div>

          {/* Delete confirmation — same pattern as ProductActions */}
          <AlertDialogWrapper
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
            title="Delete Product"
            description={`Are you sure you want to delete "${product.name}"? This action cannot be undone.`}
            actionLabel="Delete"
            actionLoadingLabel="Deleting..."
            isLoading={isDeleting}
            onAction={handleConfirmDeleteProduct}
            onCancel={() => setDeleteDialogOpen(false)}
          />

          {/* Edit dialog — opened by "Edit Product"; toasts from mutation hooks */}
          <ProductFormDialog allProducts={allProducts} userId={user?.id ?? ""}>
            <div style={{ display: "none" }} aria-hidden />
          </ProductFormDialog>
        </div>
      </PageContentWrapper>
    </PageWrapper>
  );
}
