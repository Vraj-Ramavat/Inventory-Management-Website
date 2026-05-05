import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/utils/auth";
import { prisma } from "@/prisma/client";
import { logger } from "@/lib/logger";
import { createAuditLog } from "@/prisma/audit-log";
import { invalidateOnProductChange } from "@/lib/cache";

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

function stripSiteTransferContext(notes?: string | null): string | null {
  if (!notes) return notes ?? null;
  const cleaned = notes
    .split("\n")
    .map((part) => part.trim())
    .filter((part) => part !== "" && !part.startsWith(SITE_CONTEXT_PREFIX))
    .join("\n");
  return cleaned || null;
}

function extractLocationsFromRemark(
  remark?: string | null,
): { from: string | null; to: string | null } {
  if (!remark) {
    return { from: null, to: null };
  }

  const normalized = remark.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return { from: null, to: null };
  }

  const match = normalized.match(/from\s+(.+?)\s+to\s+(.+?)(?:\s+by\s+|$)/i);
  if (!match) {
    return { from: null, to: null };
  }

  const from = match[1]?.trim() || null;
  const to = match[2]?.trim() || null;
  return { from, to };
}

/**
 * POST /api/operations/transfers
 * Execute an internal stock transfer
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const {
      productId,
      fromWarehouseId: requestedFromWarehouseId,
      toWarehouseId,
      quantity,
      notes,
      allowSameWarehouse,
      sourceType,
      targetType,
      sourceSiteId,
      destinationSiteId,
    } = body;

    const allowSameWarehouseTransfer = Boolean(allowSameWarehouse);
    const normalizedSourceType =
      sourceType === "site" || sourceType === "warehouse" ? sourceType : null;
    const normalizedTargetType =
      targetType === "site" || targetType === "warehouse" ? targetType : null;
    const normalizedSourceSiteId =
      normalizedSourceType === "site" && typeof sourceSiteId === "string" && sourceSiteId.trim()
        ? sourceSiteId.trim()
        : null;
    const normalizedDestinationSiteId =
      normalizedTargetType === "site" && typeof destinationSiteId === "string" && destinationSiteId.trim()
        ? destinationSiteId.trim()
        : null;

    const isSiteToSiteTransfer =
      normalizedSourceType === "site" && normalizedTargetType === "site";

    const siteIdsToResolve = [
      normalizedSourceSiteId,
      normalizedDestinationSiteId,
    ].filter((value): value is string => Boolean(value));

    const uniqueSiteIds = [...new Set(siteIdsToResolve)];
    const siteRecords = uniqueSiteIds.length
      ? await prisma.supplier.findMany({
          where: {
            id: { in: uniqueSiteIds },
            userId: session.id,
          },
          select: { id: true, name: true },
        })
      : [];
    const siteMap = new Map(siteRecords.map((site) => [site.id, site]));

    if (normalizedSourceSiteId && !siteMap.has(normalizedSourceSiteId)) {
      return NextResponse.json({ error: "Invalid source site" }, { status: 400 });
    }

    if (normalizedDestinationSiteId && !siteMap.has(normalizedDestinationSiteId)) {
      return NextResponse.json(
        { error: "Invalid destination site" },
        { status: 400 },
      );
    }

    if (
      isSiteToSiteTransfer &&
      normalizedSourceSiteId &&
      normalizedDestinationSiteId &&
      (!siteMap.has(normalizedSourceSiteId) || !siteMap.has(normalizedDestinationSiteId))
    ) {
      return NextResponse.json(
        { error: "Invalid source or destination site" },
        { status: 400 },
      );
    }

    // For site-to-site transfers, warehouse IDs are optional
    // For other transfers, they are required
    const isOptionalWarehouseTransfer =
      isSiteToSiteTransfer && normalizedSourceSiteId && normalizedDestinationSiteId;

    if (!productId || !quantity) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (!isOptionalWarehouseTransfer && !toWarehouseId) {
      return NextResponse.json(
        { error: "Missing required fields: destination warehouse required for non-site transfers" },
        { status: 400 },
      );
    }

    // For site-to-site transfers, toWarehouseId might be null
    // For other transfers, it's required, so validate it exists
    let destinationWarehouse: { id: string; name: string } | null = null;
    if (toWarehouseId) {
      destinationWarehouse = await prisma.warehouse.findFirst({
        where: { id: toWarehouseId, userId: session.id },
        select: { id: true, name: true },
      });

      if (!destinationWarehouse && !isOptionalWarehouseTransfer) {
        return NextResponse.json(
          { error: "Invalid destination warehouse" },
          { status: 400 },
        );
      }
    }

    const [product, productAllocations, ownedWarehouses] = await Promise.all([
      prisma.product.findFirst({
        where: { id: productId, userId: session.id },
        select: { id: true, name: true, quantity: true, reservedQuantity: true },
      }),
      prisma.stockAllocation.findMany({
        where: { productId, userId: session.id },
      }),
      prisma.warehouse.findMany({
        where: { userId: session.id },
        select: { id: true, name: true },
      }),
    ]);

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const warehouseMap = new Map(ownedWarehouses.map((w) => [w.id, w]));

    // Available stock across explicit allocations
    const allocationAvailabilities = productAllocations.map((allocation) => ({
      warehouseId: allocation.warehouseId,
      available: Math.max(
        Number(allocation.quantity) - Number(allocation.reservedQuantity),
        0,
      ),
    }));
    const totalAllocatedAvailable = allocationAvailabilities.reduce(
      (sum, item) => sum + item.available,
      0,
    );

    // Some older products can have stock only on product.quantity with no warehouse allocation yet.
    const productAvailable = Math.max(
      Number(product.quantity) - Number(product.reservedQuantity ?? 0),
      0,
    );
    const unallocatedAvailable = Math.max(
      productAvailable - totalAllocatedAvailable,
      0,
    );

    if (totalAllocatedAvailable + unallocatedAvailable < quantity) {
      return NextResponse.json(
        { error: "Insufficient stock in source warehouse" },
        { status: 400 },
      );
    }

    if (normalizedSourceType === "site" && normalizedSourceSiteId) {
      const [sourceOwnedProduct, siteTransfers] = await Promise.all([
        prisma.product.findFirst({
          where: {
            id: productId,
            supplierId: normalizedSourceSiteId,
            userId: session.id,
          },
          select: { quantity: true },
        }),
        prisma.stockTransfer.findMany({
          where: {
            productId,
            userId: session.id,
            status: "completed",
            OR: [
              { notes: { contains: `sourceSiteId=${normalizedSourceSiteId}|` } },
              { notes: { contains: `destinationSiteId=${normalizedSourceSiteId}|` } },
            ],
          },
          select: { quantity: true, notes: true },
        }),
      ]);

      let siteQuantity = Number(sourceOwnedProduct?.quantity ?? 0);

      for (const transfer of siteTransfers) {
        const context = parseSiteTransferContext(transfer.notes);
        if (context.sourceSiteId === normalizedSourceSiteId) {
          siteQuantity -= Number(transfer.quantity);
        }
        if (context.destinationSiteId === normalizedSourceSiteId) {
          siteQuantity += Number(transfer.quantity);
        }
      }

      if (siteQuantity < quantity) {
        return NextResponse.json(
          { error: "Insufficient stock in source site" },
          { status: 400 },
        );
      }
    }

    // For site-to-site transfers without assigned warehouses, skip warehouse-specific logic
    const isNoWarehouseTransfer = isOptionalWarehouseTransfer && !toWarehouseId && !requestedFromWarehouseId;

    let fromWarehouseId: string | null = null;
    let sourceWarehouse: { id: string; name: string } | null = null;

    if (!isNoWarehouseTransfer) {
      // Original warehouse selection logic for non-site transfers or site transfers with warehouses
      if (
        requestedFromWarehouseId &&
        (requestedFromWarehouseId !== toWarehouseId || allowSameWarehouseTransfer)
      ) {
        fromWarehouseId = requestedFromWarehouseId;
      } else {
        const bestAllocatedSource = allocationAvailabilities
          .filter(
            (a) =>
              allowSameWarehouseTransfer || a.warehouseId !== toWarehouseId,
          )
          .sort((a, b) => b.available - a.available)[0];

        fromWarehouseId =
          bestAllocatedSource?.warehouseId ??
          ownedWarehouses.find(
            (warehouse) =>
              allowSameWarehouseTransfer || warehouse.id !== toWarehouseId,
          )?.id ??
          null;
      }

      if (
        !fromWarehouseId ||
        (fromWarehouseId === toWarehouseId && !allowSameWarehouseTransfer)
      ) {
        return NextResponse.json(
          { error: "Source and destination warehouses must be different" },
          { status: 400 },
        );
      }

      sourceWarehouse = warehouseMap.get(fromWarehouseId) ?? null;
      if (!sourceWarehouse) {
        return NextResponse.json(
          { error: "Invalid source warehouse" },
          { status: 400 },
        );
      }
    }

    const warehousesForSiteInference = [fromWarehouseId, toWarehouseId].filter(
      (value): value is string => Boolean(value),
    );
    const inferredSites = warehousesForSiteInference.length
      ? await prisma.supplier.findMany({
          where: {
            userId: session.id,
            warehouseId: { in: warehousesForSiteInference },
          },
          select: { id: true, name: true, warehouseId: true },
        })
      : [];
    const inferredSiteByWarehouseId = new Map(
      inferredSites
        .filter((site) => Boolean(site.warehouseId))
        .map((site) => [site.warehouseId as string, site]),
    );

    const remarkSourceSiteId =
      normalizedSourceSiteId ??
      (fromWarehouseId
        ? inferredSiteByWarehouseId.get(fromWarehouseId)?.id ?? null
        : null);
    const remarkDestinationSiteId =
      normalizedDestinationSiteId ??
      (toWarehouseId
        ? inferredSiteByWarehouseId.get(toWarehouseId)?.id ?? null
        : null);

    const sourceSiteForRemark =
      (remarkSourceSiteId ? siteMap.get(remarkSourceSiteId) : null) ??
      (fromWarehouseId ? inferredSiteByWarehouseId.get(fromWarehouseId) : null);
    const destinationSiteForRemark =
      (remarkDestinationSiteId ? siteMap.get(remarkDestinationSiteId) : null) ??
      (toWarehouseId ? inferredSiteByWarehouseId.get(toWarehouseId) : null);

    // Build transfer remark based on what information we have
    const actorName = session.name?.trim() || session.email?.trim() || "Unknown user";
    const sourceSiteName = sourceSiteForRemark?.name || "Source";
    const destinationSiteName = destinationSiteForRemark?.name || "Destination";

    let transferRemark: string;
    if (isNoWarehouseTransfer) {
      // Site-to-site transfer without warehouses
      transferRemark = `Transferred ${quantity} unit(s) of ${product.name} from ${sourceSiteName} to ${destinationSiteName} by ${actorName}`;
    } else if (fromWarehouseId === toWarehouseId) {
      transferRemark = `Shifted between sites within ${destinationWarehouse?.name || "warehouse"}`;
    } else {
      transferRemark = `Shifted from ${sourceWarehouse?.name || "source"} to ${destinationWarehouse?.name || "destination"}`;
    }

    const transferTimestamp = new Date().toISOString();
    const sourceSiteRemark =
      remarkSourceSiteId
        ? `[${transferTimestamp}] Transfer out: ${quantity} unit(s) of ${product.name} to ${destinationSiteName} by ${actorName}`
        : null;
    const destinationSiteRemark =
      remarkDestinationSiteId
        ? `[${transferTimestamp}] Transfer in: ${quantity} unit(s) of ${product.name} from ${sourceSiteName} by ${actorName}`
        : null;

    const siteContextNote =
      normalizedSourceType || normalizedTargetType
        ? `${SITE_CONTEXT_PREFIX}sourceType=${normalizedSourceType ?? ""}|sourceSiteId=${normalizedSourceSiteId ?? ""}|targetType=${normalizedTargetType ?? ""}|destinationSiteId=${normalizedDestinationSiteId ?? ""}|`
        : "";

    const transferNotes = [
      notes?.trim() ? `${notes.trim()} | ${transferRemark}` : transferRemark,
      siteContextNote,
    ]
      .filter(Boolean)
      .join("\n");

    await prisma.$transaction(async (tx) => {
      // For site-to-site transfers without warehouses, use product-level stock tracking
      if (isNoWarehouseTransfer) {
        // Create the stock transfer record
        await tx.stockTransfer.create({
          data: {
            productId,
            fromWarehouseId: null,
            toWarehouseId: null,
            quantity: quantity,
            notes: transferNotes,
            status: "completed",
            userId: session.id,
          },
        });
      } else {
        // Original warehouse-based allocation logic
        if (!fromWarehouseId || !toWarehouseId) {
          throw new Error("Source and destination warehouses are required");
        }

        const sourceWarehouseId = fromWarehouseId;
        const destinationWarehouseId = toWarehouseId;

        const currentAllocations = await tx.stockAllocation.findMany({
          where: { productId, userId: session.id },
        });

        const currentAllocatedAvailable = currentAllocations.reduce(
          (sum, allocation) =>
            sum +
            Math.max(
              Number(allocation.quantity) - Number(allocation.reservedQuantity),
              0,
            ),
          0,
        );
        const currentUnallocatedAvailable = Math.max(
          productAvailable - currentAllocatedAvailable,
          0,
        );

        // 1. Decrease from source
        const sourceAllocation = await tx.stockAllocation.findFirst({
          where: { productId, warehouseId: sourceWarehouseId }
        });

        const sourceAvailable = sourceAllocation
          ? Math.max(
              Number(sourceAllocation.quantity) - Number(sourceAllocation.reservedQuantity),
              0,
            )
          : 0;
        const requiredTopUp = Math.max(quantity - sourceAvailable, 0);

        if (requiredTopUp > currentUnallocatedAvailable) {
          throw new Error("Insufficient stock in source warehouse");
        }

        if (!sourceAllocation) {
          await tx.stockAllocation.create({
            data: {
              productId,
              warehouseId: sourceWarehouseId,
              quantity: requiredTopUp,
              reservedQuantity: 0,
              userId: session.id,
            },
          });
        } else if (requiredTopUp > 0) {
          await tx.stockAllocation.update({
            where: { id: sourceAllocation.id },
            data: { quantity: { increment: requiredTopUp } },
          });
        }

        const updatedSourceAllocation = await tx.stockAllocation.findFirst({
          where: { productId, warehouseId: sourceWarehouseId },
        });

        if (!updatedSourceAllocation) {
          throw new Error("Insufficient stock in source warehouse");
        }

        await tx.stockAllocation.update({
          where: { id: updatedSourceAllocation.id },
          data: { quantity: { decrement: quantity } }
        });

        // 2. Increase in destination
        const destAllocation = await tx.stockAllocation.findFirst({
          where: { productId, warehouseId: destinationWarehouseId }
        });

        if (destAllocation) {
          await tx.stockAllocation.update({
            where: { id: destAllocation.id },
            data: { quantity: { increment: quantity } }
          });
        } else {
          await tx.stockAllocation.create({
            data: {
              productId,
              warehouseId: destinationWarehouseId,
              quantity: quantity,
              userId: session.id
            }
          });
        }

        await tx.stockTransfer.create({
          data: {
            productId,
            fromWarehouseId: sourceWarehouseId,
            toWarehouseId: destinationWarehouseId,
            quantity: quantity,
            status: "completed",
            notes: transferNotes,
            userId: session.id,
            completedAt: new Date()
          }
        });
      }

      if (sourceSiteRemark && remarkSourceSiteId) {
        const sourceSite = await tx.supplier.findFirst({
          where: { id: remarkSourceSiteId, userId: session.id },
          select: { id: true, notes: true },
        });

        if (sourceSite) {
          await tx.supplier.update({
            where: { id: sourceSite.id },
            data: {
              notes: sourceSite.notes
                ? `${sourceSite.notes}\n${sourceSiteRemark}`
                : sourceSiteRemark,
            },
          });
        }
      }

      if (
        destinationSiteRemark &&
        remarkDestinationSiteId &&
        remarkDestinationSiteId !== remarkSourceSiteId
      ) {
        const destinationSite = await tx.supplier.findFirst({
          where: { id: remarkDestinationSiteId, userId: session.id },
          select: { id: true, notes: true },
        });

        if (destinationSite) {
          await tx.supplier.update({
            where: { id: destinationSite.id },
            data: {
              notes: destinationSite.notes
                ? `${destinationSite.notes}\n${destinationSiteRemark}`
                : destinationSiteRemark,
            },
          });
        }
      }
    });

    createAuditLog({
      userId: session.id,
      action: "transfer",
      entityType: "product",
      entityId: productId,
      details: { quantity, fromWarehouseId, toWarehouseId, remark: transferRemark },
    }).catch(() => {});

    await invalidateOnProductChange().catch(() => {});

    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error("Error transferring stock:", error);
    return NextResponse.json({ error: error.message || "Failed to transfer stock" }, { status: 500 });
  }
}

/**
 * GET /api/operations/transfers
 * List all transfers
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const whereClause =
      session.role === "admin" ? {} : { userId: session.id };

    const transfers = await prisma.stockTransfer.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" }
    });

    const productIds = [...new Set(transfers.map((t) => t.productId))];
    const warehouseIds = [
      ...new Set(
        transfers.flatMap((t) => [t.fromWarehouseId, t.toWarehouseId]),
      ),
    ].filter((id): id is string => typeof id === "string" && id.trim().length > 0);

    const siteIds = [
      ...new Set(
        transfers.flatMap((transfer) => {
          const context = parseSiteTransferContext(transfer.notes);
          return [context.sourceSiteId, context.destinationSiteId];
        }),
      ),
    ].filter((id): id is string => typeof id === "string" && id.trim().length > 0);

    const [products, warehouses, sites] = await Promise.all([
      productIds.length
        ? prisma.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, name: true, sku: true },
          })
        : Promise.resolve([]),
      warehouseIds.length
        ? prisma.warehouse.findMany({
            where: { id: { in: warehouseIds } },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      siteIds.length
        ? prisma.supplier.findMany({
            where: { id: { in: siteIds } },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));
    const warehouseMap = new Map(warehouses.map((w) => [w.id, w]));
    const siteMap = new Map(sites.map((s) => [s.id, s]));

    const enrichedTransfers = transfers.map((transfer) => {
      const fromWarehouse = transfer.fromWarehouseId
        ? warehouseMap.get(transfer.fromWarehouseId) ?? null
        : null;
      const toWarehouse = transfer.toWarehouseId
        ? warehouseMap.get(transfer.toWarehouseId) ?? null
        : null;
      const context = parseSiteTransferContext(transfer.notes);
      const sourceSite = context.sourceSiteId
        ? siteMap.get(context.sourceSiteId)
        : null;
      const destinationSite = context.destinationSiteId
        ? siteMap.get(context.destinationSiteId)
        : null;
      const cleanedRemark = stripSiteTransferContext(transfer.notes);
      const fallbackRemark =
        fromWarehouse && toWarehouse
          ? `Shifted from ${fromWarehouse.name} to ${toWarehouse.name}`
          : "Stock moved between locations";
      const derivedLocations = extractLocationsFromRemark(cleanedRemark);

      const fromLocation =
        context.sourceType === "site"
          ? sourceSite?.name ?? "Site"
          : fromWarehouse?.name ?? derivedLocations.from ?? "-";
      const toLocation =
        context.targetType === "site"
          ? destinationSite?.name ?? "Site"
          : toWarehouse?.name ?? derivedLocations.to ?? "-";

      return {
        ...transfer,
        product: productMap.get(transfer.productId) ?? null,
        fromWarehouse: fromWarehouse ?? null,
        toWarehouse: toWarehouse ?? null,
        fromLocation,
        toLocation,
        remark: cleanedRemark ?? fallbackRemark,
      };
    });

    return NextResponse.json(enrichedTransfers);
  } catch (error) {
    logger.error("Error fetching transfers:", error);
    return NextResponse.json({ error: "Failed to fetch transfers" }, { status: 500 });
  }
}
