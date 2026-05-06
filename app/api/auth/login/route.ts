/**
 * Login API Route Handler
 * POST /api/auth/login: validates email/password with Zod, checks user in DB, compares password
 * with bcrypt, then issues a JWT and sets it in a cookie (session_id) for subsequent requests.
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { generateToken } from "@/utils/auth";
import { loginSchema } from "@/lib/validations";
import { createCorsHeaders, handleCorsPreflight } from "@/lib/api/cors";
import { withRateLimit, defaultRateLimits } from "@/lib/api/rate-limit";
import { logger } from "@/lib/logger";
import { prisma } from "@/prisma/client";

/**
 * POST /api/auth/login
 * Authenticate user and create session
 */
export async function POST(request: NextRequest) {
  try {
    // Handle CORS
    const responseHeaders = createCorsHeaders(request);

    // Brute-force protection for login attempts
    const rateLimitResponse = await withRateLimit(request, defaultRateLimits.auth);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    // Parse and validate request body
    const body = await request.json();

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400, headers: responseHeaders },
      );
    }

    const normalizeDemoEmail = (value: string) => {
      const demoAliases: Record<string, string> = {
        "test@supplier": "test@supplier.com",
        "test@finance": "test@finance.com",
      };

      return demoAliases[value.trim().toLowerCase()] ?? value.trim();
    };

    // Validate with Zod schema
    const parsedBody = loginSchema.parse({
      ...body,
      email: normalizeDemoEmail(body.email),
    });

    const { email, password } = parsedBody;

    const demoAccounts: Record<
      string,
      { name: string; role: string; googleId: string }
    > = {
      "gkv.admin@admin.com": {
        name: "System Admin",
        role: "admin",
        googleId: "demo-admin",
      },
      "test@supplier.com": {
        name: "Global Tech Supplier",
        role: "supplier",
        googleId: "demo-supplier",
      },
      "test@finance.com": {
        name: "Finance Department",
        role: "finance",
        googleId: "demo-finance",
      },
    };

    const demoAccount = demoAccounts[email];
    const demoPasswordHash = demoAccount
      ? await bcrypt.hash("gkvadmin12345678", 10)
      : null;
    let user = demoAccount
      ? await prisma.user.upsert({
          where: { email },
          update: {
            password: demoPasswordHash ?? undefined,
            name: demoAccount.name,
            role: demoAccount.role,
            googleId: demoAccount.googleId,
          },
          create: {
            email,
            name: demoAccount.name,
            password: demoPasswordHash ?? "",
            role: demoAccount.role,
            googleId: demoAccount.googleId,
          },
          select: {
            id: true,
            email: true,
            password: true,
            name: true,
            role: true,
            sessionVersion: true,
          },
        })
      : await prisma.user.findFirst({
          where: { email },
          select: {
            id: true,
            email: true,
            password: true,
            name: true,
            role: true,
            sessionVersion: true,
          },
        });

    // Find user
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401, headers: responseHeaders },
      );
    }

    if (!user.password) {
      return NextResponse.json(
        { error: "User data corrupted: password missing" },
        { status: 500, headers: responseHeaders },
      );
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401, headers: responseHeaders },
      );
    }

    if (!user.id) {
      return NextResponse.json(
        { error: "User data corrupted: id missing" },
        { status: 500, headers: responseHeaders },
      );
    }

    // Generate token
    const token = generateToken(user.id, user.sessionVersion ?? 0);

    if (!token) {
      return NextResponse.json(
        { error: "Failed to generate session token" },
        { status: 500, headers: responseHeaders },
      );
    }

    // Determine if connection is secure
    const isSecure =
      request.headers.get("x-forwarded-proto") === "https" ||
      process.env.NODE_ENV !== "development";

    // Create response
    const response = NextResponse.json(
      {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role ?? "user",
        sessionId: token,
      },
      { status: 200, headers: responseHeaders },
    );

    response.cookies.set("session_id", token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: "lax",
      maxAge: 60 * 60, // 1 hour (in seconds)
      path: "/",
    });

    return response;
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Invalid email or password format" },
        { status: 400 },
      );
    }

    logger.error("Login error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

/**
 * OPTIONS /api/auth/login
 * Handle CORS preflight requests
 */
/**
 * OPTIONS /api/auth/login
 * Handle CORS preflight requests
 */
export async function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
}
