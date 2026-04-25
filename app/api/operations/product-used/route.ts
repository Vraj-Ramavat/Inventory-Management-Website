import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest } from "@/utils/auth";
import { prisma } from "@/prisma/client";
import { logger } from "@/lib/logger";
import { createAuditLog } from "@/prisma/audit-log";
import { invalidateOnProductChange } from "@/lib/cache";
import { calculateProductStatus } from "@/lib/validations/product";
import { getSupplierByUserId } from "@/prisma/supplier";

/**
 * POST /api/operations/product-used
 * Record product usage for the signed-in site manager and reduce stock in the assigned site warehouse.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.role !== "supplier") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const productId = typeof body.productId === "string" ? body.productId : "";
    const usedQuantity = Number(body.usedQuantity ?? body.quantityUsed ?? body.quantity);
    const note = typeof body.note === "string" ? body.note.trim() : "";

    if (!productId || !Number.isFinite(usedQuantity) || usedQuantity <= 0) {
      return NextResponse.json(
        { error: "productId and a positive usedQuantity are required" },
        { status: 400 },
      );
    }

    if (!Number.isInteger(usedQuantity)) {
      return NextResponse.json(
        { error: "usedQuantity must be an integer" },
        { status: 400 },
      );
    }

    const supplierRef = await getSupplierByUserId(session.id);
    if (!supplierRef) {
      return NextResponse.json(
        { error: "No site is assigned to this account" },
        { status: 404 },
      );
    }

    const supplier = await prisma.supplier.findUnique({
      where: { id: supplierRef.id },
      select: { id: true, name: true, warehouseId: true },
    });

    if (!supplier) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, supplierId: supplier.id },
      select: {
        id: true,
        name: true,
        quantity: true,
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const existingAllocation = supplier.warehouseId
      ? await prisma.stockAllocation.findFirst({
          where: { productId, warehouseId: supplier.warehouseId },
          select: { id: true, quantity: true },
        })
      : null;

    const currentQty = Number(existingAllocation?.quantity ?? product.quantity ?? 0);

    if (usedQuantity > currentQty) {
      return NextResponse.json(
        { error: "Used quantity cannot be greater than the current stock" },
        { status: 400 },
      );
    }

    const adjustedQty = currentQty - usedQuantity;

    await prisma.$transaction(async (tx) => {
      if (supplier.warehouseId) {
        if (existingAllocation) {
          await tx.stockAllocation.update({
            where: { id: existingAllocation.id },
            data: { quantity: adjustedQty, updatedAt: new Date() },
          });
        } else {
          await tx.stockAllocation.create({
            data: {
              productId,
              warehouseId: supplier.warehouseId,
              quantity: adjustedQty,
              userId: session.id,
            },
          });
        }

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

        await tx.stockAdjustment.create({
          data: {
            productId,
            warehouseId: supplier.warehouseId,
            previousQty: currentQty,
            adjustedQty,
            difference: adjustedQty - currentQty,
            reason: "product_used",
            userId: session.id,
          },
        });
        return;
      }

      await tx.product.update({
        where: { id: productId },
        data: {
          quantity: adjustedQty,
          status: calculateProductStatus(adjustedQty),
          updatedAt: new Date(),
        },
      });

      // Record adjustment even without warehouse (use placeholder warehouseId)
      await tx.stockAdjustment.create({
        data: {
          productId,
          warehouseId: "no-warehouse",
          previousQty: currentQty,
          adjustedQty,
          difference: adjustedQty - currentQty,
          reason: "product_used",
          userId: session.id,
        },
      });
    });

    createAuditLog({
      userId: session.id,
      action: "adjust",
      entityType: "product",
      entityId: productId,
      details: {
        action: "product_used",
        productName: product.name,
        siteName: supplier.name,
        warehouseId: supplier.warehouseId ?? null,
        usedQuantity,
        previousQty: currentQty,
        adjustedQty,
        note: note || null,
      },
    }).catch(() => {});

    await invalidateOnProductChange().catch(() => {});

    return NextResponse.json({
      success: true,
      productId,
      usedQuantity,
      adjustedQty,
      siteId: supplier.id,
      warehouseId: supplier.warehouseId ?? null,
    });
  } catch (error) {
    logger.error("Error recording product usage:", error);
    return NextResponse.json(
      { error: "Failed to record product usage" },
      { status: 500 },
    );
  }
}