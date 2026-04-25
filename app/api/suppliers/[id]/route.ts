/**
 * Supplier Detail API Route Handler
 * App Router route handler for individual supplier operations (GET)
 */

import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getSessionFromRequest } from "@/utils/auth";
import { logger } from "@/lib/logger";
import { getSupplierById, getDemoSupplierUserId } from "@/prisma/supplier";
import { getCache, setCache, invalidateCache, cacheKeys } from "@/lib/cache";
import { withRateLimit, defaultRateLimits } from "@/lib/api/rate-limit";
import { prisma } from "@/prisma/client";

type SiteTransferContext = {
  sourceType: "site" | "warehouse" | null;
  sourceSiteId: string | null;
  targetType: "site" | "warehouse" | null;
  destinationSiteId: string | null;
};

const SITE_CONTEXT_PREFIX = "SITE_CTX|";

function parseSiteTransferContext(notes?: string | null): SiteTransferContext {
  const empty: SiteTransferContext = {
    sourceType: null,
    sourceSiteId: null,
    targetType: null,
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

    if (key === "sourceType" && (value === "site" || value === "warehouse")) {
      empty.sourceType = value;
    }
    if (key === "targetType" && (value === "site" || value === "warehouse")) {
      empty.targetType = value;
    }
    if (key === "sourceSiteId") {
      empty.sourceSiteId = value;
    }
    if (key === "destinationSiteId") {
      empty.destinationSiteId = value;
    }
  }

  return empty;
}

async function getSupplierWarehouseById(supplierId: string) {
  const rows = await prisma.$queryRaw<
    Array<{
      supplierId: string;
      warehouseId: string | null;
      warehouseRecordId: string | null;
      warehouseName: string | null;
    }>
  >(Prisma.sql`
    SELECT
      s.id AS supplierId,
      s.warehouseId AS warehouseId,
      w.id AS warehouseRecordId,
      w.name AS warehouseName
    FROM Supplier s
    LEFT JOIN Warehouse w ON w.id = s.warehouseId
    WHERE s.id = ${supplierId}
    LIMIT 1
  `);

  const row = rows[0];
  if (!row) {
    return { warehouseId: null, warehouse: null as { id: string; name: string } | null };
  }

  return {
    warehouseId: row.warehouseId,
    warehouse:
      row.warehouseRecordId && row.warehouseName
        ? { id: row.warehouseRecordId, name: row.warehouseName }
        : null,
  };
}

/**
 * GET /api/suppliers/:id
 * Get supplier details by ID with all related data.
 * Admin can view own suppliers or the global Demo Supplier (test@supplier.com).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Rate limiting check
    const rateLimitResponse = await withRateLimit(
      request,
      defaultRateLimits.standard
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

    const fetchSupplierWithWarehouse = async (where: { id: string; userId?: string }) => {
      try {
        return await prisma.supplier.findFirst({
          where,
          include: {
            warehouse: {
              select: { id: true, name: true },
            },
          },
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const isWarehouseFieldMismatch =
          error instanceof Prisma.PrismaClientValidationError &&
          (message.includes("warehouse") || message.includes("warehouseId"));

        if (!isWarehouseFieldMismatch) {
          throw error;
        }

        // Stale Prisma client fallback: return supplier without warehouse relation.
        return await prisma.supplier.findFirst({ where });
      }
    };

    // Check cache first
    const cacheKey = cacheKeys.suppliers.detail(id);
    const cachedSupplier = await getCache<unknown>(cacheKey);
    if (cachedSupplier) {
      logger.info(`✅ Cache hit for supplier: ${cacheKey}`);
      return NextResponse.json(cachedSupplier);
    }

    // Cache miss: fetch from database
    logger.info(`❌ Cache miss for supplier: ${cacheKey} - fetching from database`);

    // Fetch supplier: admin any by id; client any by id; else own or global demo
    let supplier: Awaited<ReturnType<typeof getSupplierById>> | null;
    const demoUserId = await getDemoSupplierUserId();
    if (isAdmin) {
      supplier = await fetchSupplierWithWarehouse({ id });
    } else {
      supplier = await getSupplierById(id, userId);
      if (!supplier && demoUserId) {
        const demoSupplier = await fetchSupplierWithWarehouse({
          id,
          userId: demoUserId,
        });
        if (demoSupplier) supplier = demoSupplier;
      }
    }

    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    const warehouseFallback = await getSupplierWarehouseById(supplier.id);

    const isDemoSupplier = demoUserId === supplier.userId;

    const supplierWarehouseId =
      (supplier as unknown as { warehouseId?: string | null }).warehouseId ??
      warehouseFallback.warehouseId ??
      null;

    const siteStockMap = new Map<
      string,
      { quantity: number; reservedQuantity: number }
    >();

    let products = await prisma.product.findMany({
      where: {
        supplierId: supplier.id,
        ...(isAdmin || isDemoSupplier ? {} : { userId }), // Admin/demo: all products; others: only user's products
      },
      include: {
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
        },
      },
    });

    const transferSiteNotesFilter = [
      { notes: { contains: `sourceSiteId=${supplier.id}|` } },
      { notes: { contains: `destinationSiteId=${supplier.id}|` } },
    ];

    const siteTransfers = await prisma.stockTransfer.findMany({
      where: {
        userId: supplier.userId,
        status: "completed",
        OR: transferSiteNotesFilter,
      },
      select: {
        productId: true,
        quantity: true,
        notes: true,
        createdAt: true,
      },
    });

    const transferRemarks = siteTransfers
      .map((transfer) => {
        const context = parseSiteTransferContext(transfer.notes);
        const direction =
          context.sourceSiteId === supplier.id
            ? "out"
            : context.destinationSiteId === supplier.id
              ? "in"
              : "other";
        const cleanedRemark =
          transfer.notes
            ?.split("\n")
            .map((part) => part.trim())
            .filter((part) => part !== "" && !part.startsWith(SITE_CONTEXT_PREFIX))
            .join("\n") || null;

        return {
          id: `${transfer.productId}-${transfer.createdAt.toISOString()}`,
          direction,
          quantity: Number(transfer.quantity),
          createdAt: transfer.createdAt.toISOString(),
          remark:
            cleanedRemark ||
            (direction === "out"
              ? `Transferred out ${transfer.quantity} unit(s)`
              : direction === "in"
                ? `Transferred in ${transfer.quantity} unit(s)`
                : `Transferred ${transfer.quantity} unit(s)`),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10);

    const productIdsForSite = new Set(products.map((product) => product.id));
    const transferDeltasByProduct = new Map<string, number>();

    for (const transfer of siteTransfers) {
      const context = parseSiteTransferContext(transfer.notes);
      const transferQty = Number(transfer.quantity);

      if (context.sourceSiteId === supplier.id) {
        transferDeltasByProduct.set(
          transfer.productId,
          (transferDeltasByProduct.get(transfer.productId) ?? 0) - transferQty,
        );
        productIdsForSite.add(transfer.productId);
      }

      if (context.destinationSiteId === supplier.id) {
        transferDeltasByProduct.set(
          transfer.productId,
          (transferDeltasByProduct.get(transfer.productId) ?? 0) + transferQty,
        );
        productIdsForSite.add(transfer.productId);
      }
    }

    if (productIdsForSite.size > 0) {
      products = await prisma.product.findMany({
        where: {
          id: { in: Array.from(productIdsForSite) },
          ...(isAdmin || isDemoSupplier ? {} : { userId }),
        },
        include: {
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
          },
        },
      });
    } else {
      products = [];
    }

    const visibleProducts = products.filter((product) => {
      const baseQuantity =
        product.supplierId === supplier.id ? Number(product.quantity) : 0;
      const delta = transferDeltasByProduct.get(product.id) ?? 0;
      const adjustedQuantity = Math.max(baseQuantity + delta, 0);
      const adjustedReservedQuantity =
        product.supplierId === supplier.id
          ? Number(product.reservedQuantity ?? 0)
          : 0;

      siteStockMap.set(product.id, {
        quantity: adjustedQuantity,
        reservedQuantity: adjustedReservedQuantity,
      });

      return adjustedQuantity > 0 || product.supplierId === supplier.id;
    });

    products = visibleProducts;

    // Calculate statistics from products and their order items
    const totalProducts = products.length;
    const totalQuantityAvailable = products.reduce((sum, product) => {
      const siteStock = siteStockMap.get(product.id);
      const quantityInSite = siteStock
        ? siteStock.quantity
        : Number(product.quantity);
      return sum + quantityInSite;
    }, 0);
    const totalUsedProducts = products.reduce(
      (sum, product) => {
        const siteStock = siteStockMap.get(product.id);
        const quantityInSite = siteStock
          ? siteStock.quantity
          : Number(product.quantity);
        const reservedInSite = siteStock
          ? siteStock.reservedQuantity
          : Number(product.reservedQuantity ?? 0);
        return (
        sum +
        Math.min(
          reservedInSite,
          quantityInSite
        )
        );
      },
      0
    );
    const totalUnusedProducts = Math.max(
      totalQuantityAvailable - totalUsedProducts,
      0
    );
    let totalQuantitySold = 0;
    let totalRevenue = 0;
    const orderMap = new Map<string, { orderNumber: string; status: string; total: number; createdAt: Date }>();

    products.forEach((product) => {
      product.orderItems?.forEach((item) => {
        totalQuantitySold += item.quantity;
        const order = item.order as { subtotal?: number; total: number };
        const orderSubtotal = order.subtotal ?? 0;
        const share =
          orderSubtotal > 0
            ? (item.subtotal / orderSubtotal) * order.total
            : item.subtotal;
        totalRevenue += share;
        // Track unique orders
        if (item.order && !orderMap.has(item.order.id)) {
          orderMap.set(item.order.id, {
            orderNumber: item.order.orderNumber,
            status: item.order.status,
            total: item.order.total,
            createdAt: item.order.createdAt,
          });
        }
      });
    });

    // Calculate total value of all products from this supplier
    const totalValue = products.reduce((sum, product) => {
      const siteStock = siteStockMap.get(product.id);
      const quantityInSite = siteStock
        ? siteStock.quantity
        : Number(product.quantity);
      return sum + Number(product.price) * quantityInSite;
    }, 0);
    const usedValue = products.reduce(
      (sum, product) => {
        const siteStock = siteStockMap.get(product.id);
        const quantityInSite = siteStock
          ? siteStock.quantity
          : Number(product.quantity);
        const reservedInSite = siteStock
          ? siteStock.reservedQuantity
          : Number(product.reservedQuantity ?? 0);
        return (
        sum +
        Number(product.price) *
          Math.min(
            reservedInSite,
            quantityInSite
          )
        );
      },
      0
    );
    const unusedValue = Math.max(totalValue - usedValue, 0);

    // Fetch creator and updater user details (for email)
    const [creatorUser, updaterUser] = await Promise.all([
      supplier.createdBy
        ? prisma.user.findUnique({
            where: { id: supplier.createdBy },
            select: { id: true, email: true, name: true },
          })
        : null,
      supplier.updatedBy
        ? prisma.user.findUnique({
            where: { id: supplier.updatedBy },
            select: { id: true, email: true, name: true },
          })
        : null,
    ]);

    // Get recent order items from products of this supplier
    const allOrderItems = products.flatMap((product) =>
      (product.orderItems || []).map((item) => {
        const order = item.order as { subtotal?: number; total: number } | null;
        const orderSubtotal = order?.subtotal ?? 0;
        const orderTotal = order?.total ?? 0;
        const proportionalAmount =
          orderSubtotal > 0
            ? (item.subtotal / orderSubtotal) * orderTotal
            : item.subtotal;
        return {
          id: item.id,
          orderId: item.order?.id || "",
          orderNumber: item.order?.orderNumber || "",
          orderStatus: item.order?.status || "",
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          quantity: item.quantity,
          price: item.price,
          subtotal: item.subtotal,
          proportionalAmount,
          orderTotal,
          orderDate: item.order?.createdAt || item.createdAt,
          createdAt: item.createdAt,
        };
      })
    );

    // Sort by order date (most recent first) and take top 10
    const recentOrders = allOrderItems
      .sort((a, b) => {
        const dateA = new Date(a.orderDate).getTime();
        const dateB = new Date(b.orderDate).getTime();
        return dateB - dateA;
      })
      .slice(0, 10);

    // Transform supplier for response
    const transformedSupplier = {
      id: supplier.id,
      name: supplier.name,
      status: supplier.status,
      description: supplier.description || null,
      notes: supplier.notes || null,
      warehouseId:
        (supplier as unknown as { warehouseId?: string | null }).warehouseId ??
        warehouseFallback.warehouseId ??
        null,
      warehouse:
        (supplier as unknown as { warehouse?: { id: string; name: string } | null }).warehouse ??
        warehouseFallback.warehouse,
      userId: supplier.userId,
      createdBy: supplier.createdBy,
      updatedBy: supplier.updatedBy || null,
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
      createdAt: supplier.createdAt.toISOString(),
      updatedAt: supplier.updatedAt?.toISOString() || null,
      // Statistics
      statistics: {
        totalProducts,
        totalQuantityAvailable,
        totalUsedProducts,
        totalUnusedProducts,
        totalQuantitySold,
        totalRevenue,
        uniqueOrders: orderMap.size,
        totalValue, // Current stock value of all products from this supplier
        usedValue,
        unusedValue,
      },
      // Products from this supplier
      products: products.map((product) => ({
        ...(siteStockMap.has(product.id)
          ? {
              reservedQuantity:
                siteStockMap.get(product.id)?.reservedQuantity ?? 0,
            }
          : {}),
        id: product.id,
        name: product.name,
        sku: product.sku,
        price: Number(product.price),
        quantity: siteStockMap.has(product.id)
          ? siteStockMap.get(product.id)?.quantity ?? 0
          : Number(product.quantity),
        status: product.status,
        imageUrl: product.imageUrl || null,
      })),
      // Recent orders containing products from this supplier
      recentOrders,
      transferRemarks,
      // Global demo supplier: admins cannot edit/duplicate/delete
      isGlobalDemo: isDemoSupplier,
    };

    // Cache the result for 5 minutes
    await setCache(cacheKey, transformedSupplier, 300);

    return NextResponse.json(transformedSupplier);
  } catch (error) {
    logger.error("Error fetching supplier:", error);
    const message =
      error instanceof Error && process.env.NODE_ENV !== "production"
        ? error.message
        : "Failed to fetch supplier";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}