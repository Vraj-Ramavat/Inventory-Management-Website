/**
 * Product Detail API Route Handler
 * App Router route handler for individual product operations (GET)
 */

import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/utils/auth";
import { logger } from "@/lib/logger";
import { getProductById } from "@/prisma/product";
import { getSupplierByUserId } from "@/prisma/supplier";
import { getCache, setCache, invalidateCache, cacheKeys } from "@/lib/cache";
import { withRateLimit, defaultRateLimits } from "@/lib/api/rate-limit";
import { prisma } from "@/prisma/client";

const SITE_CONTEXT_PREFIX = "SITE_CTX|";

type SiteTransferContext = {
  sourceSiteId: string | null;
  destinationSiteId: string | null;
};

function parseSiteTransferContext(notes?: string | null): SiteTransferContext {
  const empty: SiteTransferContext = {
    sourceSiteId: null,
    destinationSiteId: null,
  };

  if (!notes) return empty;

  const line = notes
    .split("\n")
    .map((part) => part.trim())
    .find((part) => part.startsWith(SITE_CONTEXT_PREFIX));

  if (!line) return empty;

  const segments = line.split("|").slice(1);
  for (const segment of segments) {
    const [rawKey, rawValue] = segment.split("=");
    const key = rawKey?.trim();
    const value = rawValue?.trim() || "";
    if (!key || value === "") continue;

    if (key === "sourceSiteId") {
      empty.sourceSiteId = value;
    }
    if (key === "destinationSiteId") {
      empty.destinationSiteId = value;
    }
  }

  return empty;
}

/**
 * GET /api/products/:id
 * Get product details by ID with all related data
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    // Rate limiting check
    const rateLimitResponse = await withRateLimit(
      request,
      defaultRateLimits.standard,
    );
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const userId = session.id;
    const isAdmin = session.role === "admin" || session.role === "user";
    const isSupplier = session.role === "supplier";

    // Check cache first
    const cacheKey = cacheKeys.products.detail(id);
    const cachedProduct = await getCache<unknown>(cacheKey);
    if (cachedProduct) {
      logger.info(`✅ Cache hit for product: ${cacheKey}`);
      return NextResponse.json(cachedProduct);
    }

    // Cache miss: fetch from database
    logger.info(
      `❌ Cache miss for product: ${cacheKey} - fetching from database`,
    );

    // Fetch product (admin/user: any by id; supplier: by supplierId; others: own by userId)
    let product: Awaited<ReturnType<typeof getProductById>> | null;
    const productInclude = {
      orderItems: {
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              status: true,
              subtotal: true,
              total: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" as const },
      },
    };
    if (isAdmin) {
      product = await prisma.product.findFirst({
        where: { id },
        include: productInclude,
      });
    } else if (isSupplier) {
      const supplier = await getSupplierByUserId(userId);
      if (!supplier) {
        return NextResponse.json({ error: "Product not found" }, { status: 404 });
      }
      product = await prisma.product.findFirst({
        where: { id, supplierId: supplier.id },
        include: productInclude,
      });
    } else {
      product = await getProductById(id, userId);
    }

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Fetch category, supplier, stock allocations, and site-to-site transfers
    const [category, supplier, stockAllocations, siteTransfers] = await Promise.all([
      prisma.category.findUnique({
        where: { id: product.categoryId },
        select: { id: true, name: true, description: true, status: true },
      }),
      prisma.supplier.findUnique({
        where: { id: product.supplierId },
        select: { id: true, name: true, description: true, status: true },
      }),
      // Fetch all stock allocations for this product
      prisma.stockAllocation.findMany({
        where: { productId: product.id },
        select: {
          warehouseId: true,
          quantity: true,
          reservedQuantity: true,
        },
      }),
      prisma.stockTransfer.findMany({
        where: {
          productId: product.id,
          userId,
          status: "completed",
          notes: { contains: SITE_CONTEXT_PREFIX },
        },
        select: {
          quantity: true,
          notes: true,
        },
      }),
    ]);

    // Fetch warehouse details for the stock allocations
    const warehouseIds = stockAllocations.map((sa) => sa.warehouseId);
    const warehouses = warehouseIds.length > 0
      ? await prisma.warehouse.findMany({
          where: { id: { in: warehouseIds } },
          select: {
            id: true,
            name: true,
            type: true,
            address: true,
            status: true,
          },
        })
      : [];

    // Derive current site-level quantities from transfer history so site-to-site transfers
    // (that may not use warehouse allocations) are still visible on product details.
    const parsedSiteTransfers = siteTransfers.map((transfer) => ({
      quantity: Number(transfer.quantity) || 0,
      context: parseSiteTransferContext(transfer.notes),
    }));

    const siteIds = new Set<string>();
    if (product.supplierId) {
      siteIds.add(product.supplierId);
    }
    parsedSiteTransfers.forEach((transfer) => {
      if (transfer.context.sourceSiteId) siteIds.add(transfer.context.sourceSiteId);
      if (transfer.context.destinationSiteId) siteIds.add(transfer.context.destinationSiteId);
    });

    const siteSuppliers = siteIds.size
      ? await prisma.supplier.findMany({
          where: { id: { in: Array.from(siteIds) } },
          select: { id: true, name: true },
        })
      : [];
    const siteSupplierMap = new Map(siteSuppliers.map((s) => [s.id, s.name]));

    // Map warehouses to sites where possible so warehouse-held stock is reflected
    // under Current Site Locations as well.
    const warehouseBackedSites = warehouseIds.length
      ? await prisma.supplier.findMany({
          where: {
            userId,
            warehouseId: { in: warehouseIds },
          },
          select: { id: true, name: true, warehouseId: true },
        })
      : [];
    const siteByWarehouseId = new Map(
      warehouseBackedSites
        .filter((site) => Boolean(site.warehouseId))
        .map((site) => [site.warehouseId as string, { id: site.id, name: site.name }]),
    );

    const siteQuantityMap = new Map<string, number>();
    const hasWarehouseAllocations = stockAllocations.length > 0;
    // If there are explicit warehouse allocations for this product, prefer those
    // as the source of truth for where stock is held. Do not attribute the
    // product quantity to the supplier (site) in that case, since supplier may
    // be a fallback used only to satisfy DB relations.
    if (!hasWarehouseAllocations && product.supplierId) {
      siteQuantityMap.set(product.supplierId, Number(product.quantity));
    }

    parsedSiteTransfers.forEach((transfer) => {
      const qty = transfer.quantity;
      const sourceSiteId = transfer.context.sourceSiteId;
      const destinationSiteId = transfer.context.destinationSiteId;

      if (sourceSiteId) {
        siteQuantityMap.set(sourceSiteId, (siteQuantityMap.get(sourceSiteId) ?? 0) - qty);
      }
      if (destinationSiteId) {
        siteQuantityMap.set(
          destinationSiteId,
          (siteQuantityMap.get(destinationSiteId) ?? 0) + qty,
        );
      }
    });

    // Add warehouse-derived quantities into site locations. If a warehouse is mapped
    // to a site, aggregate there; otherwise expose it as a warehouse location row.
    stockAllocations.forEach((allocation) => {
      const availableQty = Math.max(
        Number(allocation.quantity) - Number(allocation.reservedQuantity),
        0,
      );
      if (availableQty <= 0) return;

      const mappedSite = siteByWarehouseId.get(allocation.warehouseId);
      if (mappedSite) {
        const currentQty = siteQuantityMap.get(mappedSite.id) ?? 0;
        siteQuantityMap.set(mappedSite.id, Math.max(currentQty, availableQty));
        if (!siteSupplierMap.has(mappedSite.id)) {
          siteSupplierMap.set(mappedSite.id, mappedSite.name);
        }
        return;
      }

      const warehouse = warehouses.find((w) => w.id === allocation.warehouseId);
      const warehouseAsSiteId = `warehouse:${allocation.warehouseId}`;
      const currentQty = siteQuantityMap.get(warehouseAsSiteId) ?? 0;
      siteQuantityMap.set(warehouseAsSiteId, Math.max(currentQty, availableQty));
      if (!siteSupplierMap.has(warehouseAsSiteId)) {
        siteSupplierMap.set(
          warehouseAsSiteId,
          `${warehouse?.name || "Unknown Warehouse"} (Warehouse)`,
        );
      }
    });

    const siteLocations = Array.from(siteQuantityMap.entries())
      .filter(([, qty]) => qty > 0)
      .map(([siteId, qty]) => ({
        siteId,
        siteName: siteSupplierMap.get(siteId) || "Unknown Site",
        quantity: qty,
      }));

    // Fetch creator and updater user details (for email)
    const [creatorUser, updaterUser] = await Promise.all([
      product.createdBy
        ? prisma.user.findUnique({
            where: { id: product.createdBy },
            select: { id: true, email: true, name: true },
          })
        : null,
      product.updatedBy
        ? prisma.user.findUnique({
            where: { id: product.updatedBy },
            select: { id: true, email: true, name: true },
          })
        : null,
    ]);

    // Calculate statistics from order items
    const orderItems = product.orderItems || [];
    const totalQuantitySold = orderItems.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );
    const productUsedAdjustments = await prisma.stockAdjustment.findMany({
      where: {
        productId: product.id,
        reason: "product_used",
      },
      select: {
        difference: true,
      },
    });
    const manualUsedQuantity = productUsedAdjustments.reduce(
      (sum, adjustment) => sum + Math.max(0, -(Number(adjustment.difference) || 0)),
      0,
    );
    // Revenue = product's proportional share of order total (includes tax, shipping, discount)
    const totalRevenue = orderItems.reduce((sum, item) => {
      const order = item.order as { subtotal?: number; total: number };
      const orderSubtotal = order.subtotal ?? 0;
      const share =
        orderSubtotal > 0
          ? (item.subtotal / orderSubtotal) * order.total
          : item.subtotal;
      return sum + share;
    }, 0);
    const uniqueOrders = new Set(orderItems.map((item) => item.orderId)).size;
    const totalProductAvailable = Math.max(Number(product.quantity), 0);
    const usedProducts = Math.max(Number(totalQuantitySold) + manualUsedQuantity, 0);
    const unusedProducts = Math.max(
      Number(product.quantity) - Number(product.reservedQuantity ?? 0),
      0,
    );
    const totalProductValuation = Number(product.price) * totalProductAvailable;
    const usedProductsValuation = Number(product.price) * usedProducts;
    const unusedProductsValuation = Number(product.price) * unusedProducts;

    // Transform product for response
    const transformedProduct = {
      id: product.id,
      name: product.name,
      sku: product.sku,
      price: Number(product.price),
      quantity: Number(product.quantity),
      reservedQuantity: Number(product.reservedQuantity ?? 0),
      status: product.status,
      categoryId: product.categoryId,
      supplierId: product.supplierId,
      category: category
        ? {
            id: category.id,
            name: category.name,
            description: category.description,
            status: category.status,
          }
        : null,
      // Only expose `supplier` as the "Source Site" when it represents
      // an actual site-level location. For products with explicit
      // warehouse allocations (warehouse-only products) we hide the
      // supplier in the response unless siteLocations indicate the
      // supplier has quantity (e.g., due to transfers).
      supplier:
        supplier && (siteLocations.some((s) => s.siteId === product.supplierId) || stockAllocations.length === 0)
          ? {
              id: supplier.id,
              name: supplier.name,
              description: supplier.description,
              status: supplier.status,
            }
          : null,
      userId: product.userId,
      createdBy: product.createdBy,
      updatedBy: product.updatedBy || null,
      creator: creatorUser
        ? {
            id: creatorUser.id,
            email: creatorUser.email,
            name: creatorUser.name,
          }
        : null,
      updater: updaterUser
        ? {
            id: updaterUser.id,
            email: updaterUser.email,
            name: updaterUser.name,
          }
        : null,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt?.toISOString() || null,
      qrCodeUrl: product.qrCodeUrl || null,
      qrCodeFileId: product.qrCodeFileId || null,
      imageUrl: product.imageUrl || null,
      imageFileId: product.imageFileId || null,
      expirationDate: product.expirationDate?.toISOString() || null,
      // Statistics
      statistics: {
        totalQuantitySold,
        totalRevenue,
        uniqueOrders,
        totalValue: Number(product.price) * Number(product.quantity), // Current stock value
        totalProductAvailable,
        usedProducts,
        unusedProducts,
        totalProductValuation,
        usedProductsValuation,
        unusedProductsValuation,
      },
      // Recent orders containing this product
      recentOrders: orderItems.slice(0, 10).map((item) => {
        const order = item.order as { subtotal?: number; total: number };
        const orderSubtotal = order.subtotal ?? 0;
        const proportionalAmount =
          orderSubtotal > 0
            ? (item.subtotal / orderSubtotal) * order.total
            : item.subtotal;
        return {
          id: item.id,
          orderId: item.order.id,
          orderNumber: item.order.orderNumber,
          orderStatus: item.order.status,
          quantity: item.quantity,
          price: item.price,
          subtotal: item.subtotal,
          proportionalAmount,
          orderTotal: order.total,
          orderDate: item.order.createdAt.toISOString(),
        };
      }),
      // Stock allocations across warehouses/sites
      warehouseLocations: stockAllocations.map((allocation) => {
        const warehouse = warehouses.find((w) => w.id === allocation.warehouseId);
        return {
          warehouseId: allocation.warehouseId,
          warehouseName: warehouse?.name || "Unknown",
          warehouseType: warehouse?.type,
          address: warehouse?.address,
          quantity: allocation.quantity,
          reservedQuantity: allocation.reservedQuantity,
          availableQuantity: allocation.quantity - allocation.reservedQuantity,
        };
      }),
      siteLocations,
    };

    // Cache the result for 5 minutes
    await setCache(cacheKey, transformedProduct, 300);

    return NextResponse.json(transformedProduct);
  } catch (error) {
    logger.error("Error fetching product:", error);
    return NextResponse.json(
      { error: "Failed to fetch product" },
      { status: 500 },
    );
  }
}
