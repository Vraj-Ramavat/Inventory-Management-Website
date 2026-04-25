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
      price: true,
      quantity: true,
      reservedQuantity: true,
    },
  });
  const usedAdjustments = await prisma.stockAdjustment.findMany({
    where: { reason: "product_used" },
    select: {
      difference: true,
      product: {
        select: {
          price: true,
        },
      },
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
    adminEvents: financeLogs.filter((log) => log.actorRole === "admin").length,
    siteManagerEvents: financeLogs.filter((log) => log.actorRole === "supplier").length,
    usedProductAdjustments,
    usedProductsValue,
    unusedProductsValue,
    invoiceEvents: financeLogs.filter((log) => log.entityType === "invoice").length,
    orderEvents: financeLogs.filter((log) => log.entityType === "order").length,
  };

  return { stats, activities };
}
