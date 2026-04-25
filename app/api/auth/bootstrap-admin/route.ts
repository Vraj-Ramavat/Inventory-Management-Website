import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/prisma/client";
import { withRateLimit, defaultRateLimits } from "@/lib/api/rate-limit";
import { logger } from "@/lib/logger";
import { createUserAdmin } from "@/prisma/user-admin";

const bootstrapSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  email: z.string().email("Valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  bootstrapToken: z.string().min(1, "Bootstrap token is required"),
});

/**
 * POST /api/auth/bootstrap-admin
 * One-time protected bootstrap for the first admin account.
 */
export async function POST(request: NextRequest) {
  try {
    const rateLimitResponse = await withRateLimit(
      request,
      defaultRateLimits.auth,
    );
    if (rateLimitResponse) return rateLimitResponse;

    const bootstrapToken = process.env.ADMIN_BOOTSTRAP_TOKEN?.trim();
    if (!bootstrapToken) {
      return NextResponse.json(
        { error: "Admin bootstrap is not configured" },
        { status: 503 },
      );
    }

    const body = await request.json();
    const parsed = bootstrapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.errors },
        { status: 400 },
      );
    }

    const { name, email, password, bootstrapToken: providedToken } =
      parsed.data;

    if (providedToken !== bootstrapToken) {
      return NextResponse.json(
        { error: "Invalid bootstrap token" },
        { status: 403 },
      );
    }

    const adminCount = await prisma.user.count({ where: { role: "admin" } });
    if (adminCount > 0) {
      return NextResponse.json(
        { error: "Admin account already exists" },
        { status: 409 },
      );
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: "A user with this email already exists" },
        { status: 409 },
      );
    }

    const createdUser = await createUserAdmin({
      name,
      email,
      password,
      role: "admin",
    });

    const { invalidateAllServerCaches } = await import("@/lib/cache");
    await invalidateAllServerCaches().catch(() => {});

    return NextResponse.json(
      {
        id: createdUser.id,
        name: createdUser.name,
        email: createdUser.email,
        role: createdUser.role,
      },
      { status: 201 },
    );
  } catch (error) {
    logger.error("Bootstrap admin error:", error);
    return NextResponse.json(
      { error: "Failed to bootstrap admin account" },
      { status: 500 },
    );
  }
}