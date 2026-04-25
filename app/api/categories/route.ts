import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/utils/auth";
import { logger } from "@/lib/logger";
import { prisma } from "@/prisma/client";
import { createAuditLog } from "@/prisma/audit-log";
import { invalidateAllServerCaches } from "@/lib/cache";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const categories = await prisma.category.findMany({
      where: { userId: session.id },
    });

    return NextResponse.json(categories);
  } catch (error) {
    logger.error("Error fetching categories:", error);
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { name, status, description, notes } = body;

    const category = await prisma.category.create({
      data: {
        name,
        userId: session.id,
        status: status !== undefined ? Boolean(status) : true,
        description: description || null,
        notes: notes || null,
      },
    });

    createAuditLog({
      userId: session.id,
      action: "create",
      entityType: "category",
      entityId: category.id,
      details: { name: category.name },
    }).catch(() => {});

    await invalidateAllServerCaches().catch(() => {});

    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    logger.error("Error creating category:", error);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { id, name, status, description, notes } = body;

    if (!id || !name || typeof name !== "string" || name.trim() === "") {
      return NextResponse.json({ error: "Category ID and name are required" }, { status: 400 });
    }

    const existing = await prisma.category.findFirst({
      where: { id, userId: session.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Category not found or unauthorized" }, { status: 404 });
    }

    const category = await prisma.category.update({
      where: { id },
      data: {
        name: name.trim(),
        status: status !== undefined ? Boolean(status) : existing.status,
        description: description !== undefined ? description || null : existing.description,
        notes: notes !== undefined ? notes || null : existing.notes,
        updatedBy: session.id,
        updatedAt: new Date(),
      },
    });

    createAuditLog({
      userId: session.id,
      action: "update",
      entityType: "category",
      entityId: category.id,
      details: { name: category.name },
    }).catch(() => {});

    await invalidateAllServerCaches().catch(() => {});

    return NextResponse.json(category);
  } catch (error) {
    logger.error("Error updating category:", error);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Category ID is required" }, { status: 400 });
    }

    const existing = await prisma.category.findFirst({
      where: { id, userId: session.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Category not found or unauthorized" }, { status: 404 });
    }

    await prisma.category.delete({ where: { id } });

    createAuditLog({
      userId: session.id,
      action: "delete",
      entityType: "category",
      entityId: id,
      details: { name: existing.name },
    }).catch(() => {});

    await invalidateAllServerCaches().catch(() => {});

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Error deleting category:", error);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
