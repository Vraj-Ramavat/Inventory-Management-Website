import { prisma } from "@/prisma/client";

const ORDER_NUMBER_PREFIX = "ADM";
const INVOICE_NUMBER_PREFIX = "ADM";

function uniqueOrderNumber(base: string, targetUserId: string, index: number): string {
  const suffix = `${ORDER_NUMBER_PREFIX}-${targetUserId.slice(-6)}-${index + 1}`;
  return `${base}-${suffix}`;
}

function uniqueInvoiceNumber(base: string, targetUserId: string, index: number): string {
  const suffix = `${INVOICE_NUMBER_PREFIX}-${targetUserId.slice(-6)}-${index + 1}`;
  return `${base}-${suffix}`;
}

export async function bootstrapAdminDataFromSource(params: {
  sourceUserId: string;
  targetUserId: string;
}) {
  const { sourceUserId, targetUserId } = params;

  if (!sourceUserId || !targetUserId || sourceUserId === targetUserId) {
    return;
  }

  const [
    existingTargetCategories,
    existingTargetSuppliers,
    existingTargetProducts,
    existingTargetWarehouses,
  ] = await Promise.all([
    prisma.category.count({ where: { userId: targetUserId } }),
    prisma.supplier.count({ where: { userId: targetUserId } }),
    prisma.product.count({ where: { userId: targetUserId } }),
    prisma.warehouse.count({ where: { userId: targetUserId } }),
  ]);

  // If target admin already has data, do not clone to avoid overriding existing work.
  if (
    existingTargetCategories > 0 ||
    existingTargetSuppliers > 0 ||
    existingTargetProducts > 0 ||
    existingTargetWarehouses > 0
  ) {
    return;
  }

  const [sourceCategories, sourceWarehouses, sourceSuppliers, sourceProducts, sourceOrders, sourceInvoices] =
    await Promise.all([
      prisma.category.findMany({ where: { userId: sourceUserId } }),
      prisma.warehouse.findMany({ where: { userId: sourceUserId } }),
      prisma.supplier.findMany({ where: { userId: sourceUserId } }),
      prisma.product.findMany({ where: { userId: sourceUserId } }),
      prisma.order.findMany({ where: { userId: sourceUserId } }),
      prisma.invoice.findMany({ where: { userId: sourceUserId } }),
    ]);

  const sourceOrderIds = sourceOrders.map((o) => o.id);
  const sourceOrderItems =
    sourceOrderIds.length > 0
      ? await prisma.orderItem.findMany({ where: { orderId: { in: sourceOrderIds } } })
      : [];

  await prisma.$transaction(async (tx) => {
    const categoryMap = new Map<string, string>();
    const warehouseMap = new Map<string, string>();
    const supplierMap = new Map<string, string>();
    const productMap = new Map<string, string>();
    const orderMap = new Map<string, string>();

    for (const category of sourceCategories) {
      const created = await tx.category.create({
        data: {
          name: category.name,
          userId: targetUserId,
          status: category.status,
          description: category.description,
          notes: category.notes,
          createdBy: targetUserId,
          updatedBy: targetUserId,
        },
        select: { id: true },
      });
      categoryMap.set(category.id, created.id);
    }

    for (const warehouse of sourceWarehouses) {
      const created = await tx.warehouse.create({
        data: {
          name: warehouse.name,
          address: warehouse.address,
          type: warehouse.type,
          status: warehouse.status,
          notes: warehouse.notes,
          userId: targetUserId,
          createdBy: targetUserId,
          updatedBy: targetUserId,
        },
        select: { id: true },
      });
      warehouseMap.set(warehouse.id, created.id);
    }

    for (const supplier of sourceSuppliers) {
      const created = await tx.supplier.create({
        data: {
          name: supplier.name,
          userId: targetUserId,
          warehouseId: supplier.warehouseId
            ? (warehouseMap.get(supplier.warehouseId) ?? null)
            : null,
          status: supplier.status,
          description: supplier.description,
          notes: supplier.notes,
          createdBy: targetUserId,
          updatedBy: targetUserId,
        },
        select: { id: true },
      });
      supplierMap.set(supplier.id, created.id);
    }

    for (const product of sourceProducts) {
      const mappedCategoryId = categoryMap.get(product.categoryId);
      const mappedSupplierId = supplierMap.get(product.supplierId);
      if (!mappedCategoryId || !mappedSupplierId) continue;

      const created = await tx.product.create({
        data: {
          name: product.name,
          sku: product.sku,
          price: Number(product.price),
          quantity: product.quantity,
          reservedQuantity: product.reservedQuantity,
          unitOfMeasure: product.unitOfMeasure,
          initialStock: product.initialStock,
          status: product.status,
          imageUrl: product.imageUrl,
          imageFileId: product.imageFileId,
          qrCodeUrl: product.qrCodeUrl,
          qrCodeFileId: product.qrCodeFileId,
          expirationDate: product.expirationDate,
          categoryId: mappedCategoryId,
          supplierId: mappedSupplierId,
          userId: targetUserId,
          createdBy: targetUserId,
          updatedBy: targetUserId,
        },
        select: { id: true },
      });
      productMap.set(product.id, created.id);
    }

    const orderItemsByOrderId = new Map<string, typeof sourceOrderItems>();
    for (const item of sourceOrderItems) {
      if (!orderItemsByOrderId.has(item.orderId)) {
        orderItemsByOrderId.set(item.orderId, []);
      }
      orderItemsByOrderId.get(item.orderId)?.push(item);
    }

    let copiedOrderIndex = 0;
    for (const order of sourceOrders) {
      const items = orderItemsByOrderId.get(order.id) ?? [];
      if (items.length === 0) continue;

      const canMapAllItems = items.every((i) => productMap.has(i.productId));
      if (!canMapAllItems) continue;

      const createdOrder = await tx.order.create({
        data: {
          orderNumber: uniqueOrderNumber(order.orderNumber, targetUserId, copiedOrderIndex),
          userId: targetUserId,
          clientId: order.clientId,
          status: order.status,
          paymentStatus: order.paymentStatus,
          subtotal: Number(order.subtotal),
          tax: order.tax,
          shipping: order.shipping,
          discount: order.discount,
          total: Number(order.total),
          shippingAddress: order.shippingAddress,
          billingAddress: order.billingAddress,
          trackingNumber: order.trackingNumber,
          trackingCarrier: order.trackingCarrier,
          trackingUrl: order.trackingUrl,
          labelUrl: order.labelUrl,
          estimatedDelivery: order.estimatedDelivery,
          shippedAt: order.shippedAt,
          deliveredAt: order.deliveredAt,
          cancelledAt: order.cancelledAt,
          notes: order.notes,
          createdBy: targetUserId,
          updatedBy: targetUserId,
          stripePaymentIntentId: order.stripePaymentIntentId,
        },
        select: { id: true },
      });

      copiedOrderIndex += 1;
      orderMap.set(order.id, createdOrder.id);

      await tx.orderItem.createMany({
        data: items.map((item) => ({
          orderId: createdOrder.id,
          productId: productMap.get(item.productId) as string,
          productName: item.productName,
          sku: item.sku,
          quantity: item.quantity,
          price: Number(item.price),
          subtotal: Number(item.subtotal),
          createdAt: item.createdAt,
        })),
      });
    }

    let copiedInvoiceIndex = 0;
    for (const invoice of sourceInvoices) {
      const mappedOrderId = orderMap.get(invoice.orderId);
      if (!mappedOrderId) continue;

      await tx.invoice.create({
        data: {
          invoiceNumber: uniqueInvoiceNumber(invoice.invoiceNumber, targetUserId, copiedInvoiceIndex),
          orderId: mappedOrderId,
          userId: targetUserId,
          clientId: invoice.clientId,
          status: invoice.status,
          subtotal: Number(invoice.subtotal),
          tax: invoice.tax,
          shipping: invoice.shipping,
          discount: invoice.discount,
          total: Number(invoice.total),
          amountPaid: Number(invoice.amountPaid),
          amountDue: Number(invoice.amountDue),
          billingAddress: invoice.billingAddress,
          shippingAddress: invoice.shippingAddress,
          notes: invoice.notes,
          dueDate: invoice.dueDate,
          issuedAt: invoice.issuedAt,
          paidAt: invoice.paidAt,
          sentAt: invoice.sentAt,
          cancelledAt: invoice.cancelledAt,
          paymentLink: invoice.paymentLink,
          stripePaymentIntentId: invoice.stripePaymentIntentId,
          createdBy: targetUserId,
          updatedBy: targetUserId,
        },
      });
      copiedInvoiceIndex += 1;
    }
  });
}

export async function resolveAdminBootstrapSourceUserId(params: {
  preferredUserId: string;
  excludeUserId: string;
}): Promise<string | null> {
  const { preferredUserId, excludeUserId } = params;

  const adminUsers = await prisma.user.findMany({
    where: {
      role: "admin",
      id: { not: excludeUserId },
    },
    select: {
      id: true,
    },
  });

  if (adminUsers.length === 0) return null;

  const scores = await Promise.all(
    adminUsers.map(async (admin) => {
      const [categories, suppliers, products, warehouses, orders, invoices] =
        await Promise.all([
          prisma.category.count({ where: { userId: admin.id } }),
          prisma.supplier.count({ where: { userId: admin.id } }),
          prisma.product.count({ where: { userId: admin.id } }),
          prisma.warehouse.count({ where: { userId: admin.id } }),
          prisma.order.count({ where: { userId: admin.id } }),
          prisma.invoice.count({ where: { userId: admin.id } }),
        ]);

      return {
        id: admin.id,
        score:
          categories + suppliers + products + warehouses + orders + invoices,
      };
    }),
  );

  const preferred = scores.find((s) => s.id === preferredUserId);
  if (preferred && preferred.score > 0) {
    return preferred.id;
  }

  const best = scores
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)[0];

  return best?.id ?? null;
}
