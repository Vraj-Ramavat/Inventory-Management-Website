import { getCache, setCache, cacheKeys } from "@/lib/cache";
import { prisma } from "@/prisma/client";
import type {
  DashboardStats,
  DashboardCounts,
  DashboardTrendPoint,
  DashboardRecent,
  DashboardRecentOrder,
  DashboardRecentTicket,
  DashboardRecentReview,
  DashboardRecentImport,
  DashboardProductStatusBreakdown,
  DashboardUserRoleBreakdown,
  DashboardSupplierStatusBreakdown,
  DashboardCategoryStatusBreakdown,
  DashboardTicketStatusBreakdown,
  DashboardReviewStatusBreakdown,
  DashboardSelfOthersBreakdown,
} from "@/types";

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function getLast12Months() {
  const now = new Date();
  const out = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const key = `${y}-${String(m).padStart(2, "0")}`;
    const label = `${MONTH_LABELS[m - 1]} ${String(y).slice(2)}`;
    out.push({ year: y, month: m, key, label });
  }
  return out;
}

export async function getDashboardForAdmin(userId: string): Promise<DashboardStats> {
  const cacheKey = cacheKeys.dashboard.overview(userId);
  const cached = await getCache<DashboardStats>(cacheKey);
  if (cached) return cached;

  // Owner-scoped base entities
  const [
    products,
    suppliers,
    categories,
    personalOrders,
    warehouses,
    pendingReceipts,
    scheduledTransfers,
    users,
  ] = await Promise.all([
    prisma.product.findMany({ where: { userId } }),
    prisma.supplier.findMany({ where: { userId } }),
    prisma.category.findMany({ where: { userId } }),
    prisma.order.findMany({ where: { userId } }),
    prisma.warehouse.findMany({ where: { userId } }),
    prisma.receipt.count({ where: { userId, status: { in: ["draft", "waiting", "ready"] } } }),
    prisma.stockTransfer.count({ where: { userId, status: "pending" } }),
    prisma.user.findMany(),
  ]);

  // Orders that contain owner's products (client + others)
  const ownerOrderRows = await prisma.orderItem.findMany({
    where: { product: { userId } },
    select: { orderId: true },
    distinct: ["orderId"],
  });
  const ownerOrderIds = ownerOrderRows.map((r) => r.orderId);
  const ownerRelatedOrders =
    ownerOrderIds.length > 0
      ? await prisma.order.findMany({ where: { id: { in: ownerOrderIds } } })
      : [];

  const orderMap = new Map<string, (typeof personalOrders)[number]>();
  [...ownerRelatedOrders, ...personalOrders].forEach((o) => orderMap.set(o.id, o));
  const combinedOrders = Array.from(orderMap.values());
  const combinedOrderIds = combinedOrders.map((o) => o.id);

  // Invoices for own orders + invoices for orders containing owner's products
  const relatedInvoices = await prisma.invoice.findMany({
    where:
      combinedOrderIds.length > 0
        ? { OR: [{ userId }, { orderId: { in: combinedOrderIds } }] }
        : { userId },
  });

  const pendingDeliveries = combinedOrders.filter((o) => o.status === "pending").length;

  const counts: DashboardCounts = {
    products: products.length,
    users: users.length,
    suppliers: suppliers.length,
    categories: categories.length,
    orders: combinedOrders.length,
    invoices: relatedInvoices.length,
    warehouses: warehouses.length,
    tickets: 0,
    reviews: 0,
    pendingReceipts,
    pendingDeliveries,
    scheduledTransfers,
  };

  // Product status breakdown
  const productStatusBreakdown: DashboardProductStatusBreakdown = {
    available: products.filter(p => p.status === "Available").length,
    stockLow: products.filter(p => p.status === "Stock Low").length,
    stockOut: products.filter(p => p.status === "Stock Out").length,
  };

  const userRoleBreakdown: DashboardUserRoleBreakdown = {
    admin: users.filter(u => u.role === "admin").length,
    client: users.filter(u => u.role === "client").length,
    supplier: users.filter(u => u.role === "supplier").length,
  };

  const supplierStatusBreakdown: DashboardSupplierStatusBreakdown = {
    active: suppliers.filter((s) => s.status).length,
    inactive: suppliers.filter((s) => !s.status).length,
  };

  const categoryStatusBreakdown: DashboardCategoryStatusBreakdown = {
    active: categories.filter((c) => c.status).length,
    inactive: categories.filter((c) => !c.status).length,
  };

  const ticketStatusBreakdown: DashboardTicketStatusBreakdown = {
    open: 0,
    in_progress: 0,
    resolved: 0,
    closed: 0,
  };

  const reviewStatusBreakdown: DashboardReviewStatusBreakdown = {
    pending: 0,
    approved: 0,
    rejected: 0,
  };

  const totalInventoryValue = products.reduce(
    (sum, p) => sum + Number(p.price) * Number(p.quantity),
    0,
  );

  const orderStatusDistribution = {
    pending: combinedOrders.filter((o) => o.status === "pending").length,
    confirmed: combinedOrders.filter((o) => o.status === "confirmed").length,
    processing: combinedOrders.filter((o) => o.status === "processing").length,
    shipped: combinedOrders.filter((o) => o.status === "shipped").length,
    delivered: combinedOrders.filter((o) => o.status === "delivered").length,
    cancelled: combinedOrders.filter((o) => o.status === "cancelled").length,
  };

  const totalRevenueExcludingCancelled = combinedOrders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + Number(o.total), 0);
  const cancelledOrderAmount = combinedOrders
    .filter((o) => o.status === "cancelled")
    .reduce((sum, o) => sum + Number(o.total), 0);
  const paidOrderAmount = combinedOrders
    .filter((o) => o.status !== "cancelled" && o.paymentStatus === "paid")
    .reduce((sum, o) => sum + Number(o.total), 0);
  const pendingOrderAmount = combinedOrders
    .filter(
      (o) =>
        o.status !== "cancelled" &&
        (o.paymentStatus === "unpaid" || o.paymentStatus === "partial"),
    )
    .reduce((sum, o) => sum + Number(o.total), 0);
  const refundedAmount = combinedOrders
    .filter((o) => o.paymentStatus === "refunded")
    .reduce((sum, o) => sum + Number(o.total), 0);
  const refundedCount = combinedOrders.filter(
    (o) => o.paymentStatus === "refunded",
  ).length;

  const invoiceStatusDistribution = {
    draft: relatedInvoices.filter((i) => i.status === "draft").length,
    sent: relatedInvoices.filter((i) => i.status === "sent").length,
    paid: relatedInvoices.filter((i) => i.status === "paid").length,
    overdue: relatedInvoices.filter((i) => i.status === "overdue").length,
    cancelled: relatedInvoices.filter((i) => i.status === "cancelled").length,
  };
  const invoiceTotalExcludingCancelled = relatedInvoices
    .filter((i) => i.status !== "cancelled")
    .reduce((sum, i) => sum + Number(i.total), 0);
  const invoiceCancelledSum = relatedInvoices
    .filter((i) => i.status === "cancelled")
    .reduce((sum, i) => sum + Number(i.total), 0);
  const outstandingAmount = relatedInvoices
    .filter((i) => i.status !== "cancelled")
    .reduce((sum, i) => sum + Number(i.amountDue ?? 0), 0);
  const overdueAmount = relatedInvoices
    .filter((i) => i.status === "overdue")
    .reduce((sum, i) => sum + Number(i.amountDue ?? 0), 0);
  const paidInvoiceRevenue = relatedInvoices
    .filter((i) => i.status === "paid")
    .reduce((sum, i) => sum + Number(i.amountPaid ?? i.total), 0);

  const selfOrders = combinedOrders.filter((o) => o.userId === userId);
  const otherOrders = combinedOrders.filter((o) => o.userId !== userId);
  const selfOrderIds = new Set(selfOrders.map((o) => o.id));
  const selfInvoices = relatedInvoices.filter((i) => selfOrderIds.has(i.orderId));
  const otherInvoices = relatedInvoices.filter((i) => !selfOrderIds.has(i.orderId));
  const selfOthersBreakdown: DashboardSelfOthersBreakdown = {
    orderSelfCount: selfOrders.length,
    orderOthersCount: otherOrders.length,
    invoiceSelfCount: selfInvoices.length,
    invoiceOthersCount: otherInvoices.length,
    revenueSelf: selfOrders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + Number(o.total), 0),
    revenueOthers: otherOrders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + Number(o.total), 0),
  };

  const trendsMap = new Map<string, DashboardTrendPoint>();
  getLast12Months().forEach((m) => {
    trendsMap.set(m.key, {
      month: m.key,
      label: m.label,
      orders: 0,
      revenue: 0,
      products: 0,
      invoices: 0,
    });
  });
  combinedOrders.forEach((o) => {
    const key = `${o.createdAt.getFullYear()}-${String(o.createdAt.getMonth() + 1).padStart(2, "0")}`;
    const row = trendsMap.get(key);
    if (!row) return;
    row.orders += 1;
    if (o.status !== "cancelled") row.revenue += Number(o.total);
  });
  relatedInvoices.forEach((i) => {
    const key = `${i.createdAt.getFullYear()}-${String(i.createdAt.getMonth() + 1).padStart(2, "0")}`;
    const row = trendsMap.get(key);
    if (!row) return;
    row.invoices += 1;
  });
  const trends: DashboardTrendPoint[] = Array.from(trendsMap.values());

  const recentOrders = [...combinedOrders]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 5)
    .map((o): DashboardRecentOrder => ({
      id: o.id,
      orderNumber: o.orderNumber,
      total: Number(o.total),
      status: o.status,
      createdAt: o.createdAt.toISOString(),
    }));
  const recent: DashboardRecent = {
    orders: recentOrders,
    tickets: [] as DashboardRecentTicket[],
    reviews: [] as DashboardRecentReview[],
    imports: [] as DashboardRecentImport[],
  };

  const result: DashboardStats = {
    counts,
    revenue: {
      fromOrders: totalRevenueExcludingCancelled,
      fromInvoices: invoiceTotalExcludingCancelled,
    },
    productStatusBreakdown,
    userRoleBreakdown,
    supplierStatusBreakdown,
    categoryStatusBreakdown,
    ticketStatusBreakdown,
    reviewStatusBreakdown,
    totalInventoryValue,
    selfOthersBreakdown,
    trends,
    recent,
    orderAnalytics: {
      statusDistribution: orderStatusDistribution,
      topProducts: [],
      averageOrderValue:
        combinedOrders.length > 0
          ? combinedOrders.reduce((sum, o) => sum + Number(o.total), 0) /
            combinedOrders.length
          : 0,
      totalRevenue: combinedOrders.reduce((sum, o) => sum + Number(o.total), 0),
      totalRevenueExcludingCancelled,
      pendingOrderAmount,
      paidOrderAmount,
      refundedAmount,
      refundedCount,
      cancelledOrderAmount,
    },
    invoiceAnalytics: {
      statusDistribution: invoiceStatusDistribution,
      totalRevenue: relatedInvoices.reduce((sum, i) => sum + Number(i.total), 0),
      totalExcludingCancelled: invoiceTotalExcludingCancelled,
      cancelledInvoiceSum: invoiceCancelledSum,
      paidRevenue: paidInvoiceRevenue,
      outstandingAmount,
      overdueAmount,
      averageInvoiceValue:
        relatedInvoices.length > 0
          ? relatedInvoices.reduce((sum, i) => sum + Number(i.total), 0) /
            relatedInvoices.length
          : 0,
      averageInvoiceValueExcludingCancelled:
        relatedInvoices.filter((i) => i.status !== "cancelled").length > 0
          ? invoiceTotalExcludingCancelled /
            relatedInvoices.filter((i) => i.status !== "cancelled").length
          : 0,
    },
    warehouseAnalytics: {
      totalWarehouses: warehouses.length,
      activeWarehouses: warehouses.filter((w) => w.status !== false).length,
      inactiveWarehouses: warehouses.filter((w) => w.status === false).length,
      typeDistribution: [],
    },
  };

  await setCache(cacheKey, result, 300);
  return result;
}
