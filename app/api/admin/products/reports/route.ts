import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSessionFromRequest } from "@/utils/auth";
import { prisma } from "@/prisma/client";
import { logger } from "@/lib/logger";

/**
 * GET /api/admin/products/reports
 * Export product usage report as Excel (.xlsx)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const products = await prisma.product.findMany({
      where: { userId: session.id },
      include: {
        supplier: {
          select: { id: true, name: true },
        },
        receiptItems: {
          include: {
            receipt: {
              select: {
                receiptNumber: true,
                status: true,
              },
            },
          },
        },
        orderItems: {
          include: {
            order: {
              select: {
                orderNumber: true,
                status: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const productIds = products.map((p) => p.id);
    const allocations =
      productIds.length > 0
        ? await prisma.stockAllocation.findMany({
            where: {
              productId: { in: productIds },
              userId: session.id,
            },
            select: {
              productId: true,
              warehouseId: true,
              quantity: true,
            },
          })
        : [];

    const warehouseIds = [...new Set(allocations.map((a) => a.warehouseId))];
    const warehouses =
      warehouseIds.length > 0
        ? await prisma.warehouse.findMany({
            where: { id: { in: warehouseIds } },
            select: { id: true, name: true },
          })
        : [];

    const warehouseMap = new Map(warehouses.map((w) => [w.id, w.name]));

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Product Usage Report");

    worksheet.columns = [
      { header: "Product Name", key: "productName", width: 28 },
      { header: "SKU", key: "sku", width: 18 },
      { header: "Site", key: "site", width: 24 },
      { header: "Purchased Qty", key: "purchasedQty", width: 16 },
      { header: "Used Qty", key: "usedQty", width: 12 },
      { header: "Unused Qty", key: "unusedQty", width: 12 },
      { header: "Used Valuation", key: "usedValuation", width: 14 },
      { header: "Used In Orders", key: "usedInOrders", width: 38 },
      { header: "Current Storage Locations", key: "storageLocations", width: 38 },
    ];

    worksheet.getRow(1).font = { bold: true };

    for (const product of products) {
      const purchasedQty = product.receiptItems.reduce((sum, item) => {
        if (item.receipt.status === "cancelled") return sum;
        const qty = item.receivedQty > 0 ? item.receivedQty : item.quantity;
        return sum + qty;
      }, 0);

      const usedItems = product.orderItems.filter(
        (item) => item.order.status !== "cancelled",
      );
      const usedQty = usedItems.reduce((sum, item) => sum + item.quantity, 0);
      const usedValuation = usedQty * Number(product.price);

      const usedInOrders = [
        ...new Set(usedItems.map((item) => item.order.orderNumber)),
      ].join(", ");

      const productAllocations = allocations.filter((a) => a.productId === product.id);
      const storageLocations = productAllocations
        .filter((a) => a.quantity > 0)
        .map((a) => warehouseMap.get(a.warehouseId))
        .filter(Boolean)
        .join(", ");

      worksheet.addRow({
        productName: product.name,
        sku: product.sku,
        site: product.supplier?.name ?? "-",
        purchasedQty,
        usedQty,
        unusedQty: product.quantity,
        usedValuation: Number(usedValuation.toFixed(2)),
        usedInOrders: usedInOrders || "Not used yet",
        storageLocations: storageLocations || "Not allocated",
      });
    }

    const excelBuffer = await workbook.xlsx.writeBuffer();
    const fileBytes =
      excelBuffer instanceof Uint8Array
        ? excelBuffer
        : new Uint8Array(excelBuffer as ArrayBuffer);

    const dateStamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(fileBytes, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="product-usage-report-${dateStamp}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    logger.error("Failed to generate product usage report", error);
    return NextResponse.json(
      { error: "Failed to generate product usage report" },
      { status: 500 },
    );
  }
}
