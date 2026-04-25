/**
 * Invite Prisma helpers
 */

import { prisma } from "@/prisma/client";
import type { CreateInviteInput } from "@/types";

const INVITE_SELECT = {
  id: true,
  email: true,
  role: true,
  status: true,
  token: true,
  invitedById: true,
  expiresAt: true,
  emailSentAt: true,
  emailError: true,
  acceptedAt: true,
  revokedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function getInvites(filters?: { status?: string }) {
  const where: { status?: string } = {};
  if (filters?.status) {
    where.status = filters.status;
  }

  return prisma.invite.findMany({
    where,
    select: INVITE_SELECT,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

export async function revokePendingInvites(email: string, role: string) {
  return prisma.invite.updateMany({
    where: {
      email,
      role,
      status: "pending",
    },
    data: {
      status: "revoked",
      revokedAt: new Date(),
      updatedAt: new Date(),
    },
  });
}

export async function createInvite(data: CreateInviteInput & { token: string; invitedById: string }) {
  const expiresInDays = data.expiresInDays ?? 7;
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + expiresInDays);

  return prisma.invite.create({
    data: {
      email: data.email,
      role: data.role,
      token: data.token,
      invitedById: data.invitedById,
      expiresAt,
      status: "pending",
    },
    select: INVITE_SELECT,
  });
}

export async function updateInviteEmailResult(
  id: string,
  result: { success: boolean; error?: string },
) {
  return prisma.invite.update({
    where: { id },
    data: {
      emailSentAt: result.success ? new Date() : null,
      emailError: result.success ? null : result.error || "Unknown email delivery error",
      updatedAt: new Date(),
    },
    select: INVITE_SELECT,
  });
}
