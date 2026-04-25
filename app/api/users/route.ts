/**
 * Users API Route Handler (admin User Management)
 * GET /api/users — list all users (admin-only)
 * POST /api/users — create new user (admin-only)
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getSessionFromRequest } from "@/utils/auth";
import { logger } from "@/lib/logger";
import {
  getAllUsers,
  createUserAdmin,
} from "@/prisma/user-admin";
import { getCache, setCache, cacheKeys } from "@/lib/cache";
import { createAuditLog } from "@/prisma/audit-log";
import { withRateLimit, defaultRateLimits } from "@/lib/api/rate-limit";
import { createUserAdminSchema } from "@/lib/validations/user-management";
import type { UserForAdmin } from "@/types";
import { prisma } from "@/prisma/client";
import {
  bootstrapAdminDataFromSource,
  resolveAdminBootstrapSourceUserId,
} from "@/lib/server/admin-onboarding";

function transform(
  r: Awaited<ReturnType<typeof getAllUsers>>[number],
): UserForAdmin {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    role: r.role as UserForAdmin["role"],
    image: r.image,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt?.toISOString() ?? null,
  };
}

/**
 * GET /api/users
 * Fetch all users (admin-only). Uses cache when no filters.
 */
export async function GET(request: NextRequest) {
  try {
    const rateLimitResponse = await withRateLimit(
      request,
      defaultRateLimits.standard,
    );
    if (rateLimitResponse) return rateLimitResponse;

    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const cacheKey = cacheKeys.userManagement.list({});
    const cached = await getCache<UserForAdmin[]>(cacheKey);
    if (cached) return NextResponse.json(cached);

    const records = await getAllUsers();
    const result = records.map(transform);
    await setCache(cacheKey, result, 300);
    return NextResponse.json(result);
  } catch (error) {
    logger.error("Error fetching users:", error);
    return NextResponse.json(
      { error: "Failed to fetch users" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/users
 * Create a new user (admin-only)
 */
export async function POST(request: NextRequest) {
  try {
    const rateLimitResponse = await withRateLimit(
      request,
      defaultRateLimits.standard,
    );
    if (rateLimitResponse) return rateLimitResponse;

    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const validation = createUserAdminSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: validation.error.errors },
        { status: 400 },
      );
    }

    const data = validation.data;

    // Admin onboarding supports upsert-by-email to avoid invite failures on existing accounts.
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
      select: {
        id: true,
        role: true,
        name: true,
      },
    });

    let result: UserForAdmin;
    let finalRole: string | null = null;

    if (existingUser) {
      const hashedPassword = await bcrypt.hash(data.password, 10);
      finalRole = (data.role as string) || existingUser.role || "user";
      const updated = await prisma.user.update({
        where: { email: data.email },
        data: {
          name: data.name,
          role: finalRole,
          password: hashedPassword,
          updatedAt: new Date(),
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          image: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      result = transform(updated);

      createAuditLog({
        userId: session.id,
        action: "update",
        entityType: "user",
        entityId: updated.id,
      }).catch(() => {});
    } else {
      const created = await createUserAdmin(data);
      result = transform(created);
      finalRole = (created.role as string) || null;

      createAuditLog({
        userId: session.id,
        action: "create",
        entityType: "user",
        entityId: created.id,
      }).catch(() => {});
    }

    // When an admin creates another admin, clone baseline owner-scoped data
    // so the new admin sees the same operational pages immediately.
    if (finalRole === "admin" && result.id !== session.id) {
      const sourceUserId = await resolveAdminBootstrapSourceUserId({
        preferredUserId: session.id,
        excludeUserId: result.id,
      });

      if (sourceUserId) {
        await bootstrapAdminDataFromSource({
          sourceUserId,
          targetUserId: result.id,
        }).catch((error) => {
          logger.error("Failed to bootstrap data for new admin", {
            sourceUserId,
            targetUserId: result.id,
            error,
          });
        });
      }
    }

    const { invalidateAllServerCaches } = await import("@/lib/cache");
    await invalidateAllServerCaches().catch(() => {});

    return NextResponse.json(result, { status: existingUser ? 200 : 201 });
  } catch (error) {
    logger.error("Error creating user:", error);
    return NextResponse.json(
      { error: "Failed to create user" },
      { status: 500 },
    );
  }
}
