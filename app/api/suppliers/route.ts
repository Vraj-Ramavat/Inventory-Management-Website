import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/utils/auth";
import { logger } from "@/lib/logger";
import { Prisma } from "@prisma/client";
import { prisma } from "@/prisma/client";
import { createAuditLog } from "@/prisma/audit-log";
import { invalidateAllServerCaches } from "@/lib/cache";
import { getDemoSupplierUserId } from "@/prisma/supplier";
import { getAssignedSupplierIdForSiteManager } from "@/lib/server/site-manager-access";

async function getSupplierWarehouseLookup(supplierIds: string[]) {
  if (supplierIds.length === 0) return new Map<string, { warehouseId: string | null; warehouse: { id: string; name: string } | null }>();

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
    WHERE s.id IN (${Prisma.join(supplierIds)})
  `);

  const map = new Map<string, { warehouseId: string | null; warehouse: { id: string; name: string } | null }>();
  rows.forEach((row) => {
    map.set(row.supplierId, {
      warehouseId: row.warehouseId,
      warehouse:
        row.warehouseRecordId && row.warehouseName
          ? { id: row.warehouseRecordId, name: row.warehouseName }
          : null,
    });
  });
  return map;
}

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const demoUserId = await getDemoSupplierUserId();
    let whereClause:
      | { OR: Array<{ userId: string }> }
      | { userId: string }
      | { id: string }
      | { id: string; userId: string };

    if (session.role === "admin" || session.role === "user") {
      whereClause = demoUserId
        ? { OR: [{ userId: session.id }, { userId: demoUserId }] }
        : { userId: session.id };
    } else {
      const assignment = await getAssignedSupplierIdForSiteManager(session.id);
      if (assignment.hasExplicitAssignment) {
        whereClause = assignment.supplierId
          ? { id: assignment.supplierId }
          : { id: "__no_access__" };
      } else {
        whereClause = { userId: session.id };
      }
    }

    let suppliers;
    try {
      suppliers = await prisma.supplier.findMany({
        where: whereClause,
        include: {
          warehouse: {
            select: { id: true, name: true },
          },
        },
        orderBy: { name: "asc" },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const isWarehouseFieldMismatch =
        error instanceof Prisma.PrismaClientValidationError &&
        (message.includes("warehouse") || message.includes("warehouseId"));
      if (!isWarehouseFieldMismatch) throw error;

      logger.error(
        "Supplier warehouse fields unavailable in Prisma client; retrying supplier list without warehouse relation.",
        error,
      );
      suppliers = await prisma.supplier.findMany({
        where: whereClause,
        orderBy: { name: "asc" },
      });
    }

    const warehouseLookup = await getSupplierWarehouseLookup(
      suppliers.map((supplier) => supplier.id),
    );

    const transformedSuppliers = suppliers.map((supplier) => {
      const warehouseData = warehouseLookup.get(supplier.id);
      return {
        ...supplier,
        warehouseId:
          (supplier as unknown as { warehouseId?: string | null }).warehouseId ??
          warehouseData?.warehouseId ??
          null,
        warehouse:
          (supplier as unknown as { warehouse?: { id: string; name: string } | null }).warehouse ??
          warehouseData?.warehouse ??
          null,
        isGlobalDemo: demoUserId != null && supplier.userId === demoUserId,
      };
    });

    return NextResponse.json(transformedSuppliers);
  } catch (error) {
    logger.error("Error fetching suppliers:", error);
    return NextResponse.json({ error: "Failed to fetch suppliers" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (session.role === "supplier") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { name, status, description, notes, warehouseId } = body;

    if (!name || typeof name !== "string" || name.trim() === "") {
      return NextResponse.json({ error: "Supplier name is required" }, { status: 400 });
    }

    let resolvedWarehouseId: string | null = null;
    if (warehouseId !== undefined && warehouseId !== null && warehouseId !== "") {
      if (session.role !== "admin") {
        return NextResponse.json({ error: "Only admin can assign supplier warehouse" }, { status: 403 });
      }
      const warehouse = await prisma.warehouse.findFirst({
        where: { id: warehouseId, userId: session.id },
        select: { id: true },
      });
      if (!warehouse) {
        return NextResponse.json({ error: "Warehouse not found or unauthorized" }, { status: 400 });
      }
      resolvedWarehouseId = warehouse.id;
    }

    const createData = {
      name: name.trim(),
      userId: session.id,
      warehouseId: resolvedWarehouseId,
      createdBy: session.id,
      status: status !== undefined ? Boolean(status) : true,
      description: description || null,
      notes: notes || null,
    };

    let supplier;
    try {
      supplier = await prisma.supplier.create({
        data: createData,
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
      if (!isWarehouseFieldMismatch) throw error;

      logger.error(
        "Supplier warehouse fields unavailable in Prisma client; retrying supplier create without warehouse assignment.",
        error,
      );
      supplier = await prisma.supplier.create({
        data: {
          name: name.trim(),
          userId: session.id,
          createdBy: session.id,
          status: status !== undefined ? Boolean(status) : true,
          description: description || null,
          notes: notes || null,
        },
      });

      // Persist warehouse assignment via raw SQL when generated Prisma client is stale.
      if (resolvedWarehouseId !== null) {
        await prisma.$executeRaw(
          Prisma.sql`UPDATE Supplier SET warehouseId = ${resolvedWarehouseId} WHERE id = ${supplier.id}`,
        );
      }

      const warehouseFallback = await prisma.$queryRaw<
        Array<{ id: string; name: string }>
      >(
        Prisma.sql`SELECT id, name FROM Warehouse WHERE id = ${resolvedWarehouseId} LIMIT 1`,
      );
      supplier = {
        ...supplier,
        warehouseId: resolvedWarehouseId,
        warehouse: warehouseFallback[0]
          ? { id: warehouseFallback[0].id, name: warehouseFallback[0].name }
          : null,
      } as typeof supplier;
    }

    createAuditLog({
      userId: session.id,
      action: "create",
      entityType: "supplier",
      entityId: supplier.id,
      details: { name: supplier.name },
    }).catch(() => {});

    await invalidateAllServerCaches().catch(() => {});

    return NextResponse.json(supplier, { status: 201 });
  } catch (error) {
    logger.error("Error creating supplier:", error);
    const message =
      error instanceof Error && process.env.NODE_ENV !== "production"
        ? error.message
        : "Failed to create supplier";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (session.role === "supplier") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { id, name, status, description, notes, warehouseId } = body;

    if (!id || !name || typeof name !== "string" || name.trim() === "") {
      return NextResponse.json({ error: "Supplier ID and name are required" }, { status: 400 });
    }

    const demoUserId = await getDemoSupplierUserId();
    const existing = await prisma.supplier.findFirst({
      where: {
        id,
        ...(session.role === "admin" || session.role === "user"
          ? demoUserId
            ? { OR: [{ userId: session.id }, { userId: demoUserId }] }
            : { userId: session.id }
          : { userId: session.id }),
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Supplier not found or unauthorized" }, { status: 404 });
    }

    if (demoUserId != null && existing.userId === demoUserId) {
      return NextResponse.json({ error: "Global demo supplier cannot be modified" }, { status: 403 });
    }

    let resolvedWarehouseId: string | null | undefined = undefined;
    if (warehouseId !== undefined) {
      if (warehouseId === null || warehouseId === "") {
        resolvedWarehouseId = null;
      } else {
        if (session.role !== "admin") {
          return NextResponse.json({ error: "Only admin can assign supplier warehouse" }, { status: 403 });
        }
        const warehouse = await prisma.warehouse.findFirst({
          where: { id: warehouseId, userId: session.id },
          select: { id: true },
        });
        if (!warehouse) {
          return NextResponse.json({ error: "Warehouse not found or unauthorized" }, { status: 400 });
        }
        resolvedWarehouseId = warehouse.id;
      }
    }

    const updateData = {
      name: name.trim(),
      status: status !== undefined ? Boolean(status) : existing.status,
      ...(resolvedWarehouseId !== undefined ? { warehouseId: resolvedWarehouseId } : {}),
      description: description !== undefined ? description || null : existing.description,
      notes: notes !== undefined ? notes || null : existing.notes,
      updatedBy: session.id,
      updatedAt: new Date(),
    };

    let supplier;
    try {
      supplier = await prisma.supplier.update({
        where: { id },
        data: updateData,
        include: {
          warehouse: {
            select: { id: true, name: true },
          },
        },
      });
    } catch (error) {
      // Windows file-lock can leave Prisma client stale after schema changes.
      // Fallback: retry update without warehouse-specific fields so editing still works.
      const message = error instanceof Error ? error.message : "";
      const isWarehouseFieldMismatch =
        error instanceof Prisma.PrismaClientValidationError &&
        (message.includes("warehouseId") || message.includes("warehouse"));

      if (!isWarehouseFieldMismatch) {
        throw error;
      }

      logger.error("Supplier warehouse fields unavailable in Prisma client; retrying supplier update without warehouse assignment.", error);

      supplier = await prisma.supplier.update({
        where: { id },
        data: {
          name: name.trim(),
          status: status !== undefined ? Boolean(status) : existing.status,
          description:
            description !== undefined ? description || null : existing.description,
          notes: notes !== undefined ? notes || null : existing.notes,
          updatedBy: session.id,
          updatedAt: new Date(),
        },
      });

      // Persist warehouse assignment/unassignment via raw SQL when generated Prisma client is stale.
      if (resolvedWarehouseId !== undefined) {
        await prisma.$executeRaw(
          Prisma.sql`UPDATE Supplier SET warehouseId = ${resolvedWarehouseId} WHERE id = ${id}`,
        );
      }

      const warehouseFallback =
        resolvedWarehouseId !== undefined && resolvedWarehouseId !== null
          ? await prisma.$queryRaw<Array<{ id: string; name: string }>>(
              Prisma.sql`SELECT id, name FROM Warehouse WHERE id = ${resolvedWarehouseId} LIMIT 1`,
            )
          : [];

      supplier = {
        ...supplier,
        warehouseId:
          resolvedWarehouseId !== undefined
            ? resolvedWarehouseId
            : (supplier as unknown as { warehouseId?: string | null }).warehouseId ?? null,
        warehouse:
          resolvedWarehouseId === null
            ? null
            : warehouseFallback[0]
              ? { id: warehouseFallback[0].id, name: warehouseFallback[0].name }
              : (supplier as unknown as { warehouse?: { id: string; name: string } | null }).warehouse ?? null,
      } as typeof supplier;
    }

    createAuditLog({
      userId: session.id,
      action: "update",
      entityType: "supplier",
      entityId: supplier.id,
      details: { name: supplier.name },
    }).catch(() => {});

    await invalidateAllServerCaches().catch(() => {});

    return NextResponse.json(supplier);
  } catch (error) {
    logger.error("Error updating supplier:", error);
    const message =
      error instanceof Error && process.env.NODE_ENV !== "production"
        ? error.message
        : "Failed to update supplier";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (session.role === "supplier") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Supplier ID is required" }, { status: 400 });
    }

    const demoUserId = await getDemoSupplierUserId();
    const existing = await prisma.supplier.findFirst({
      where: {
        id,
        ...(session.role === "admin" || session.role === "user"
          ? demoUserId
            ? { OR: [{ userId: session.id }, { userId: demoUserId }] }
            : { userId: session.id }
          : { userId: session.id }),
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Supplier not found or unauthorized" }, { status: 404 });
    }

    const relatedProducts = await prisma.product.findMany({
      where: { supplierId: id },
      select: {
        id: true,
        name: true,
        orderItems: {
          select: {
            order: {
              select: {
                id: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (relatedProducts.length > 0) {
      const activeOrderStatuses = new Map<string, number>();

      relatedProducts.forEach((product) => {
        product.orderItems.forEach((item) => {
          const status = item.order.status;
          if (status !== "delivered" && status !== "cancelled") {
            activeOrderStatuses.set(status, (activeOrderStatuses.get(status) ?? 0) + 1);
          }
        });
      });

      const activeOrdersSummary = Array.from(activeOrderStatuses.entries())
        .map(([status, count]) => `${count} ${status}`)
        .join(", ");

      const baseError =
        `Cannot delete site \"${existing.name}\" because ${relatedProducts.length} product${relatedProducts.length > 1 ? "s are" : " is"} still assigned to it.`;
      const actionHint =
        "Reassign or delete those products first, then try deleting the site again.";

      return NextResponse.json(
        {
          error: activeOrdersSummary
            ? `${baseError} Active orders found (${activeOrdersSummary}). ${actionHint}`
            : `${baseError} ${actionHint}`,
          details: {
            productCount: relatedProducts.length,
            sampleProducts: relatedProducts.slice(0, 5).map((product) => product.name),
            activeOrderStatuses: Object.fromEntries(activeOrderStatuses.entries()),
          },
        },
        { status: 409 },
      );
    }

    await prisma.supplier.delete({ where: { id } });

    createAuditLog({
      userId: session.id,
      action: "delete",
      entityType: "supplier",
      entityId: id,
      details: { name: existing.name },
    }).catch(() => {});

    await invalidateAllServerCaches().catch(() => {});

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Error deleting supplier:", error);

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      return NextResponse.json(
        {
          error:
            "Cannot delete site because it is still referenced by related records. Reassign or remove dependent data first.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json({ error: "Failed to delete supplier" }, { status: 500 });
  }
}
