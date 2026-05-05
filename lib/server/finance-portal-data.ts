import { prisma } from "@/prisma/client";
import type { FinancePortalData } from "@/types";

function toText(value: unknown): string {
  if (value == null) return "";
  return String(value).trim();
}

function getSummary(details: unknown): string {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return "";
  }

  const d = details as Record<string, unknown> & {
    message?: string;
    summary?: string;
    productName?: string;
    orderNumber?: string;
    invoiceNumber?: string;
    subject?: string;
    quantity?: number | string;
    note?: string;
    remark?: string;
    action?: string;
  };

  return (
    toText(d.summary) ||
    toText(d.message) ||
    toText(d.productName) ||
    toText(d.orderNumber) ||
    toText(d.invoiceNumber) ||
    toText(d.subject) ||
    toText(d.note) ||
    toText(d.remark) ||
    (d.quantity != null ? `Quantity ${d.quantity}` : "") ||
    toText(d.action)
  );
}

export async function getFinancePortalData(): Promise<FinancePortalData> {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
  });
  const products = await prisma.product.findMany({
    select: {
      id: true,
      name: true,
      supplierId: true,
      price: true,
      quantity: true,
      reservedQuantity: true,
      supplier: {
        select: {
          name: true,
          warehouseId: true,
          warehouse: {
            select: { name: true },
          },
        },
      },
    },
  });
  const usedAdjustments = await prisma.stockAdjustment.findMany({
    where: { reason: "product_used" },
    orderBy: { createdAt: "desc" },
    select: {
      difference: true,
      warehouseId: true,
      createdAt: true,
      product: {
        select: {
          id: true,
          name: true,
          supplierId: true,
          price: true,
          supplier: {
            select: {
              name: true,
              warehouseId: true,
              warehouse: {
                select: { name: true },
              },
            },
          },
        },
      },
    },
  });
  const currentStock = await prisma.stockAllocation.findMany({
    select: {
      productId: true,
      warehouseId: true,
      quantity: true,
    },
  });
  const userIds = [...new Set(logs.map((log) => log.userId))];
  const users =
    userIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true, email: true, role: true },
        })
      : [];
  const userMap = new Map(users.map((user) => [user.id, user]));

  const financeLogs = logs
    .map((log) => {
      const user = userMap.get(log.userId);
      if (!user) return null;
      if (user.role !== "admin" && user.role !== "supplier") return null;

      const details =
        log.details && typeof log.details === "string"
          ? (() => {
              try {
                return JSON.parse(log.details) as unknown;
              } catch {
                return null;
              }
            })()
          : (log.details as unknown);

      const summary = getSummary(details) || `${log.action} ${log.entityType}`;

      return {
        id: log.id,
        createdAt: log.createdAt.toISOString(),
        actorName: user.name?.trim() || user.email,
        actorEmail: user.email,
        actorRole: user.role || "user",
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId ?? null,
        summary,
      };
    })
    .filter(Boolean);

  const activities = financeLogs.slice(0, 20) as FinancePortalData["activities"];

  const usedProductAdjustments = usedAdjustments.length;

  const usedProductsValue = usedAdjustments.reduce((sum, adjustment) => {
    const usedQuantity = Math.max(0, -(Number(adjustment.difference) || 0));
    return sum + usedQuantity * Number(adjustment.product.price);
  }, 0);

  const unusedProductsValue = products.reduce((sum, product) => {
    const availableQuantity = Math.max(
      Number(product.quantity) - Number(product.reservedQuantity ?? 0),
      0,
    );
    return sum + availableQuantity * Number(product.price);
  }, 0);

  const stats = {
    totalEvents: financeLogs.length,
    adminEvents: financeLogs.filter((log) => log?.actorRole === "admin").length,
    siteManagerEvents: financeLogs.filter((log) => log?.actorRole === "supplier").length,
    usedProductAdjustments,
    usedProductsValue,
    unusedProductsValue,
    invoiceEvents: financeLogs.filter((log) => log?.entityType === "invoice").length,
    orderEvents: financeLogs.filter((log) => log?.entityType === "order").length,
  };

  const siteUnusedValueMap = new Map<string, number>();
  const siteLabelMap = new Map<string, string>();
  const warehouseUnusedValueMap = new Map<string, number>();
  const warehouseLabelMap = new Map<string, string>();

  for (const product of products) {
    const availableQuantity = Math.max(
      Number(product.quantity) - Number(product.reservedQuantity ?? 0),
      0,
    );
    const value = availableQuantity * Number(product.price);
    const siteId = product.supplierId;
    const siteLabel = product.supplier?.name || siteId;
    siteLabelMap.set(siteId, siteLabel);
    siteUnusedValueMap.set(siteId, (siteUnusedValueMap.get(siteId) || 0) + value);

    const warehouseId = product.supplier?.warehouseId;
    if (warehouseId) {
      const warehouseLabel = product.supplier?.warehouse?.name || warehouseId;
      warehouseLabelMap.set(warehouseId, warehouseLabel);
      warehouseUnusedValueMap.set(
        warehouseId,
        (warehouseUnusedValueMap.get(warehouseId) || 0) + value,
      );
    }
  }

  const siteUsedValueMap = new Map<string, number>();
  const warehouseUsedValueMap = new Map<string, number>();
  const siteQuantityChangedMap = new Map<string, number>();
  const warehouseQuantityChangedMap = new Map<string, number>();

  for (const adjustment of usedAdjustments) {
    const quantityChanged = Math.max(0, -(Number(adjustment.difference) || 0));
    const changedValue = quantityChanged * Number(adjustment.product.price || 0);
    const siteId = adjustment.product.supplierId;
    siteUsedValueMap.set(siteId, (siteUsedValueMap.get(siteId) || 0) + changedValue);
    siteQuantityChangedMap.set(siteId, (siteQuantityChangedMap.get(siteId) || 0) + quantityChanged);
    const siteLabel = adjustment.product.supplier?.name || siteId;
    siteLabelMap.set(siteId, siteLabel);

    const warehouseId = adjustment.warehouseId || adjustment.product.supplier?.warehouseId;
    if (warehouseId) {
      const warehouseLabel = adjustment.product.supplier?.warehouse?.name || warehouseId;
      warehouseLabelMap.set(warehouseId, warehouseLabel);
      warehouseUsedValueMap.set(
        warehouseId,
        (warehouseUsedValueMap.get(warehouseId) || 0) + changedValue,
      );
      warehouseQuantityChangedMap.set(warehouseId, (warehouseQuantityChangedMap.get(warehouseId) || 0) + quantityChanged);
    }
  }

  // Ensure we include all known warehouses (even if no adjustments reference them directly)
  const allWarehouses = await prisma.warehouse.findMany({ select: { id: true, name: true } });
  const warehouseSummaryRows = allWarehouses.map((w) => ({
    label: w.name,
    date: "",
    productName: "",
    quantityChanged: warehouseQuantityChangedMap.get(w.id) || 0,
    changedValue: warehouseUsedValueMap.get(w.id) || 0,
    usedValue: warehouseUsedValueMap.get(w.id) || 0,
    unusedValue: warehouseUnusedValueMap.get(w.id) || 0,
    isSummary: true,
  }));

  // Fetch warehouse names for adjustments
  const adjustmentWarehouseIds = [...new Set(
    usedAdjustments
      .map((adj) => adj.warehouseId)
      .filter(Boolean)
  )];
  const warehouseNameMap = new Map<string, string>();
  if (adjustmentWarehouseIds.length > 0) {
    const warehouses = await prisma.warehouse.findMany({
      where: { id: { in: adjustmentWarehouseIds } },
      select: { id: true, name: true },
    });
    warehouses.forEach((w) => warehouseNameMap.set(w.id, w.name));
  }

  const adjustmentWarehouseRows = usedAdjustments
    .map((adjustment) => {
      const warehouseId = adjustment.warehouseId;
      if (!warehouseId) return null;
      // Use warehouse name from database lookup
      const warehouseName = warehouseNameMap.get(warehouseId) || warehouseLabelMap.get(warehouseId) || warehouseId;
      const quantityChanged = Math.max(0, -(Number(adjustment.difference) || 0));
      const changedValue = quantityChanged * Number(adjustment.product.price || 0);
      return {
        label: warehouseName,
        date: adjustment.createdAt.toISOString(),
        productName: adjustment.product.name,
        quantityChanged,
        changedValue,
        usedValue: warehouseUsedValueMap.get(warehouseId) || 0,
        unusedValue: warehouseUnusedValueMap.get(warehouseId) || 0,
        isSummary: false,
        type: "usage_history" as const,
      };
    })
    .filter(Boolean) as NonNullable<FinancePortalData["usedByWarehouse"]>;

  // Build current stock rows for warehouses
  const currentStockWarehouseRows = currentStock
    .map((allocation) => {
      const warehouseId = allocation.warehouseId;
      if (!warehouseId) return null;
      
      // Get product details from the products array
      const product = products.find((p) => p.id === allocation.productId);
      if (!product) return null;
      
      // Get warehouse name
      const warehouse = allWarehouses.find((w) => w.id === warehouseId);
      const warehouseName = warehouse?.name || warehouseId;
      
      const quantity = Number(allocation.quantity) || 0;
      const price = Number(product.price) || 0;
      const value = quantity * price;

      return {
        label: warehouseName,
        date: "", // Current stock has no date
        productName: product.name,
        quantityChanged: quantity,
        changedValue: value,
        usedValue: 0,
        unusedValue: value,
        isSummary: false,
        type: "current_stock" as const,
      };
    })
    .filter(Boolean) as NonNullable<FinancePortalData["usedByWarehouse"]>;

  const usedByWarehouse = [...warehouseSummaryRows, ...adjustmentWarehouseRows, ...currentStockWarehouseRows];

  // Ensure we include all known sites (suppliers) as summary rows as well
  const allSuppliers = await prisma.supplier.findMany({ select: { id: true, name: true } });
  const supplierSummaryRows = allSuppliers.map((s) => ({
    label: s.name,
    date: "",
    productName: "",
    quantityChanged: siteQuantityChangedMap.get(s.id) || 0,
    changedValue: siteUsedValueMap.get(s.id) || 0,
    usedValue: siteUsedValueMap.get(s.id) || 0,
    unusedValue: siteUnusedValueMap.get(s.id) || 0,
    isSummary: true,
  }));

  const adjustmentSiteRows = usedAdjustments.map((adjustment) => {
    const siteId = adjustment.product.supplierId;
    // Use supplier name from product relationship (already fetched)
    const siteName = adjustment.product.supplier?.name || siteLabelMap.get(siteId) || siteId;
    const quantityChanged = Math.max(0, -(Number(adjustment.difference) || 0));
    const changedValue = quantityChanged * Number(adjustment.product.price || 0);
    return {
      label: siteName,
      date: adjustment.createdAt.toISOString(),
      productName: adjustment.product.name,
      quantityChanged,
      changedValue,
      usedValue: siteUsedValueMap.get(siteId) || 0,
      unusedValue: siteUnusedValueMap.get(siteId) || 0,
      isSummary: false,
      type: "usage_history" as const,
    };
  });

  // Build current stock rows for sites (suppliers)
  const currentStockSiteRows = currentStock
    .map((allocation) => {
      // Get product details from the products array
      const product = products.find((p) => p.id === allocation.productId);
      if (!product) return null;
      
      const supplierId = product.supplierId;
      if (!supplierId) return null;
      
      // Get supplier name
      const supplier = allSuppliers.find((s) => s.id === supplierId);
      const supplierName = supplier?.name || supplierId;
      
      const quantity = Number(allocation.quantity) || 0;
      const price = Number(product.price) || 0;
      const value = quantity * price;

      return {
        label: supplierName,
        date: "", // Current stock has no date
        productName: product.name,
        quantityChanged: quantity,
        changedValue: value,
        usedValue: 0,
        unusedValue: value,
        isSummary: false,
        type: "current_stock" as const,
      };
    })
    .filter(Boolean) as NonNullable<FinancePortalData["usedBySite"]>;

  const usedBySite = [...supplierSummaryRows, ...adjustmentSiteRows, ...currentStockSiteRows];

  return { stats, activities, usedByWarehouse, usedBySite };
}
