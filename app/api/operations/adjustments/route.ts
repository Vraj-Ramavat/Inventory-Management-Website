import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/utils/auth";
import { prisma } from "@/prisma/client";
import { logger } from "@/lib/logger";
import { createAuditLog } from "@/prisma/audit-log";
import { invalidateOnProductChange } from "@/lib/cache";
import { calculateProductStatus } from "@/lib/validations/product";

/**
 * POST /api/operations/adjustments
 * Adjust stock manually
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { productId, warehouseId, adjustedQty, reason, mode } = body;

    if (!productId || !warehouseId || adjustedQty === undefined) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const parsedAdjustedQty = Number(adjustedQty);
    if (!Number.isFinite(parsedAdjustedQty) || parsedAdjustedQty < 0) {
      return NextResponse.json(
        { error: "adjustedQty must be a non-negative number" },
        { status: 400 },
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, name: true, quantity: true },
    });
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const existingAllocation = await prisma.stockAllocation.findFirst({
      where: { productId, warehouseId },
      select: { id: true, quantity: true },
    });

    const previousQty = Number(existingAllocation?.quantity ?? 0);
    const difference = parsedAdjustedQty - previousQty;
    const normalizedReason =
      typeof reason === "string" && reason.trim().length > 0
        ? reason.trim()
        : mode === "cycle_count"
          ? "cycle_count"
          : null;

    await prisma.$transaction(async (tx) => {
      // 1. Update or create the warehouse allocation
      if (existingAllocation) {
        await tx.stockAllocation.update({
          where: { id: existingAllocation.id },
          data: { quantity: parsedAdjustedQty, updatedAt: new Date() },
        });
      } else {
        await tx.stockAllocation.create({
          data: {
            productId,
            warehouseId,
            quantity: parsedAdjustedQty,
            userId: session.id,
          },
        });
      }

      // 2. Recompute total stock for the product across all warehouses
      const allocationTotals = await tx.stockAllocation.findMany({
        where: { productId },
        select: { quantity: true },
      });
      const recalculatedTotal = allocationTotals.reduce(
        (sum, allocation) => sum + Number(allocation.quantity),
        0,
      );

      await tx.product.update({
        where: { id: productId },
        data: {
          quantity: recalculatedTotal,
          status: calculateProductStatus(recalculatedTotal),
          updatedAt: new Date(),
        },
      });

      // 3. Create adjustment record for this warehouse cycle count
      await tx.stockAdjustment.create({
        data: {
          productId,
          warehouseId,
          previousQty,
          adjustedQty: parsedAdjustedQty,
          difference,
          reason: normalizedReason,
          userId: session.id
        }
      });
    });

    createAuditLog({
      userId: session.id,
      action: "adjust",
      entityType: "product",
      entityId: productId,
      details: {
        productName: product.name,
        difference,
        previousQty,
        adjustedQty: parsedAdjustedQty,
        reason: normalizedReason,
        mode: mode ?? "manual",
      },
    }).catch(() => {});

    await invalidateOnProductChange().catch(() => {});

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Error adjusting stock:", error);
    return NextResponse.json({ error: "Failed to adjust stock" }, { status: 500 });
  }
}

/**
 * GET /api/operations/adjustments
 * List all adjustments
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const criticalOnly = searchParams.get("criticalOnly") === "true";

    if (criticalOnly) {
      // Critical SKU queue for cycle counts: stock low/out products first.
      const criticalProducts = await prisma.product.findMany({
        where: {
          userId: session.id,
          OR: [
            { status: "Stock Low" },
            { status: "Stock Out" },
            { quantity: { lte: 0 } },
          ],
        },
        select: {
          id: true,
          name: true,
          sku: true,
          quantity: true,
          status: true,
          updatedAt: true,
        },
        orderBy: [
          { quantity: "asc" },
          { updatedAt: "asc" },
        ],
      });

      return NextResponse.json({
        items: criticalProducts,
        total: criticalProducts.length,
      });
    }

    const adjustments = await prisma.stockAdjustment.findMany({
      where: { userId: session.id },
      include: { product: true },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json(adjustments);
  } catch (error) {
    logger.error("Error fetching adjustments:", error);
    return NextResponse.json({ error: "Failed to fetch adjustments" }, { status: 500 });
  }
}
