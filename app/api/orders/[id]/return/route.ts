import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/utils/auth";
import { logger } from "@/lib/logger";
import { getOrderById, getOrderByIdForAdmin, getOrderByIdForProductOwner, returnOrder } from "@/prisma/order";
import { createOrderNotification } from "@/lib/notifications/in-app";
import { createAuditLog } from "@/prisma/audit-log";

/**
 * POST /api/orders/:id/return
 * Return a delivered order and reverse stock.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const userId = session.id;
    const isAdmin = session.role === "admin";

    let existingOrder: Awaited<ReturnType<typeof getOrderById>> | null;
    if (isAdmin) {
      existingOrder = await getOrderByIdForAdmin(id);
    } else {
      existingOrder = await getOrderById(id, userId);
      if (!existingOrder) {
        existingOrder = await getOrderByIdForProductOwner(id, userId);
      }
    }

    if (!existingOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const returnReason =
      typeof body?.reason === "string" && body.reason.trim().length > 0
        ? body.reason.trim()
        : "Customer return";

    const order = await returnOrder(id, isAdmin ? existingOrder.userId : userId);

    createAuditLog({
      userId,
      action: "update",
      entityType: "order",
      entityId: id,
      details: {
        orderNumber: existingOrder.orderNumber,
        summary: "Order returned and stock reversed",
        reason: returnReason,
      },
    }).catch(() => {});

    const { invalidateOnOrderChange } = await import("@/lib/cache");
    await invalidateOnOrderChange();

    createOrderNotification(
      "order_status_update",
      order.orderNumber,
      `Order ${order.orderNumber} was returned and stock was reversed`,
      userId,
      order.id,
    ).catch((error) => {
      logger.error("Failed to create in-app notification for order return:", error);
    });

    return NextResponse.json({
      id: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      clientId: order.clientId,
      status: order.status,
      paymentStatus: order.paymentStatus,
      subtotal: order.subtotal,
      tax: order.tax,
      shipping: order.shipping,
      discount: order.discount,
      total: order.total,
      shippingAddress: order.shippingAddress,
      billingAddress: order.billingAddress,
      notes: order.notes,
      trackingNumber: order.trackingNumber,
      trackingCarrier: order.trackingCarrier,
      trackingUrl: order.trackingUrl,
      labelUrl: order.labelUrl,
      estimatedDelivery: order.estimatedDelivery,
      shippedAt: order.shippedAt,
      deliveredAt: order.deliveredAt,
      cancelledAt: order.cancelledAt,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      createdBy: order.createdBy,
      updatedBy: order.updatedBy,
      items: order.items,
    });
  } catch (error) {
    logger.error("Error returning order:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to return order" },
      { status: 500 },
    );
  }
}