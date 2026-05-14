/**
 * Invites API Route Handler (admin)
 * GET /api/invites — list invites (admin-only)
 * POST /api/invites — create pending invite (admin-only)
 */

import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { getSessionFromRequest } from "@/utils/auth";
import { logger } from "@/lib/logger";
import { withRateLimit, defaultRateLimits } from "@/lib/api/rate-limit";
import { getCache, setCache, cacheKeys } from "@/lib/cache";
import { createAuditLog } from "@/prisma/audit-log";
import { createInviteSchema } from "@/lib/validations/invite";
import {
  createInvite,
  getInvites,
  revokePendingInvites,
  updateInviteEmailResult,
} from "@/prisma/invite";
import { sendEmailViaBrevo, isBrevoConfigured } from "@/lib/email";
import type { InviteForAdmin } from "@/types";
import { prisma } from "@/prisma/client";

function transform(
  invite: Awaited<ReturnType<typeof getInvites>>[number],
  origin: string,
): InviteForAdmin {
  const now = Date.now();
  const isExpired = invite.status === "pending" && invite.expiresAt.getTime() < now;
  const status = isExpired ? "expired" : invite.status;

  return {
    id: invite.id,
    email: invite.email,
    role: invite.role as InviteForAdmin["role"],
    status: status as InviteForAdmin["status"],
    emailSent: !!invite.emailSentAt,
    emailSentAt: invite.emailSentAt?.toISOString() ?? null,
    emailError: invite.emailError ?? null,
    invitedById: invite.invitedById,
    expiresAt: invite.expiresAt.toISOString(),
    acceptedAt: invite.acceptedAt?.toISOString() ?? null,
    revokedAt: invite.revokedAt?.toISOString() ?? null,
    createdAt: invite.createdAt.toISOString(),
    updatedAt: invite.updatedAt?.toISOString() ?? null,
    inviteLink: `${origin}/register?invite=${invite.token}`,
  };
}

function getInviteEmailContent(params: {
  inviteLink: string;
  role: string;
  expiresAtIso: string;
}) {
  const roleLabel = params.role.charAt(0).toUpperCase() + params.role.slice(1);
  const expiresAt = new Date(params.expiresAtIso).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });

  const subject = `You're invited as ${roleLabel} - Stock Inventory`;
  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Invitation</title>
  </head>
  <body style="margin:0;padding:0;background:#f6f7fb;font-family:Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f6f7fb;">
      <tr>
        <td align="center" style="padding:24px;">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e5e7eb;">
            <tr>
              <td style="padding:24px;">
                <h2 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;color:#111827;">You have been invited</h2>
                <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#374151;">
                  An administrator invited you to join Stock Inventory with the <strong>${roleLabel}</strong> role.
                </p>
                <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#4b5563;">
                  This invitation expires on <strong>${expiresAt}</strong>.
                </p>
                <p style="margin:0 0 24px 0;">
                  <a href="${params.inviteLink}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:600;">Accept Invitation</a>
                </p>
                <p style="margin:0 0 8px 0;font-size:13px;color:#6b7280;word-break:break-all;">
                  If the button does not work, copy and paste this link:
                </p>
                <p style="margin:0;font-size:13px;color:#2563eb;word-break:break-all;">${params.inviteLink}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
  `.trim();

  const textContent = [
    "You have been invited",
    "",
    `Role: ${roleLabel}`,
    `Expires: ${expiresAt}`,
    "",
    `Accept invitation: ${params.inviteLink}`,
  ].join("\n");

  return { subject, htmlContent, textContent };
}

/**
 * GET /api/invites
 * List invites for admin portal.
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

    const status = request.nextUrl.searchParams.get("status") ?? "pending";
    const cacheKey = cacheKeys.userManagement.list({ invitesStatus: status });
    const cached = await getCache<InviteForAdmin[]>(cacheKey);
    if (cached) return NextResponse.json(cached);

    const rows = await getInvites({ status });
    const result = rows.map((row) => transform(row, request.nextUrl.origin));
    await setCache(cacheKey, result, 120);
    return NextResponse.json(result);
  } catch (error) {
    logger.error("Error fetching invites:", error);
    return NextResponse.json(
      { error: "Failed to fetch invites" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/invites
 * Create pending invite (admin-only).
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
    const validation = createInviteSchema.safeParse(body);
    if (!validation.success) {
      const passwordIssue = validation.error.errors.find(
        (error) => error.path[0] === "password",
      );
      return NextResponse.json(
        {
          error: passwordIssue
            ? "Password is required and must be at least 6 characters"
            : "Invalid request body",
          details: validation.error.errors,
        },
        { status: 400 },
      );
    }

    const data = validation.data;

    // Optional direct user creation path:
    // If password is provided, create/update the user immediately with the selected role.
    // Existing invite-only behavior remains unchanged when password is omitted.
    if (data.password) {
      const existingUser = await prisma.user.findUnique({
        where: { email: data.email },
        select: {
          id: true,
          name: true,
          role: true,
        },
      });

      const hashedPassword = await bcrypt.hash(data.password, 10);
      const derivedName =
        data.email.split("@")[0]?.trim() || `${data.role}-user`;

      const user = existingUser
        ? await prisma.user.update({
            where: { email: data.email },
            data: {
              role: data.role,
              password: hashedPassword,
              name: existingUser.name?.trim() || derivedName,
              updatedAt: new Date(),
            },
            select: { id: true, email: true, role: true },
          })
        : await prisma.user.create({
            data: {
              email: data.email,
              name: derivedName,
              role: data.role,
              password: hashedPassword,
            },
            select: { id: true, email: true, role: true },
          });

      createAuditLog({
        userId: session.id,
        action: existingUser ? "update" : "create",
        entityType: "user",
        entityId: user.id,
        details: {
          type: "direct_user_create",
          role: user.role,
          email: user.email,
        },
      }).catch(() => {});

      const { invalidateAllServerCaches } = await import("@/lib/cache");
      await invalidateAllServerCaches().catch(() => {});

      return NextResponse.json(
        {
          directUserCreated: true,
          email: user.email,
          role: user.role,
          emailSent: false,
          emailWarning: "User account created directly. No invite email was sent.",
        },
        { status: existingUser ? 200 : 201 },
      );
    }

    // Keep only one pending invite per email-role pair by revoking older entries.
    await revokePendingInvites(data.email, data.role);

    const created = await createInvite({
      ...data,
      token: randomBytes(32).toString("hex"),
      invitedById: session.id,
    });

    let inviteRow = created;
    let transformed = transform(inviteRow, request.nextUrl.origin);
    let emailSent = false;
    let emailWarning: string | undefined;

    if (isBrevoConfigured()) {
      const emailContent = getInviteEmailContent({
        inviteLink: transformed.inviteLink,
        role: transformed.role,
        expiresAtIso: transformed.expiresAt,
      });

      const emailResult = await sendEmailViaBrevo({
        to: {
          email: transformed.email,
          name: transformed.email,
        },
        subject: emailContent.subject,
        htmlContent: emailContent.htmlContent,
        textContent: emailContent.textContent,
        tags: ["invite", `invite_${transformed.role}`],
      });

      emailSent = emailResult.success;
      inviteRow = await updateInviteEmailResult(created.id, {
        success: emailResult.success,
        error: emailResult.error,
      });
      transformed = transform(inviteRow, request.nextUrl.origin);
      if (!emailResult.success) {
        emailWarning = emailResult.error || "Invite created but email failed to send";
      }
    } else {
      emailWarning = "Invite created but email service is not configured";
      inviteRow = await updateInviteEmailResult(created.id, {
        success: false,
        error: emailWarning,
      });
      transformed = transform(inviteRow, request.nextUrl.origin);
    }

    createAuditLog({
      userId: session.id,
      action: "create",
      entityType: "user",
      entityId: created.id,
      details: {
        type: "invite",
        role: created.role,
        email: created.email,
      },
    }).catch(() => {});

    const { invalidateAllServerCaches } = await import("@/lib/cache");
    await invalidateAllServerCaches().catch(() => {});

    return NextResponse.json(
      {
        ...transformed,
        emailSent,
        ...(emailWarning ? { emailWarning } : {}),
      },
      { status: 201 },
    );
  } catch (error) {
    logger.error("Error creating invite:", error);
    return NextResponse.json(
      { error: "Failed to create invite" },
      { status: 500 },
    );
  }
}
