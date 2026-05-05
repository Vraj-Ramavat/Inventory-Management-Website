/**
 * Invite and onboarding types
 */

export type InviteRole = "admin" | "supplier" | "finance";

export type InviteStatus = "pending" | "accepted" | "revoked" | "expired";

export interface InviteForAdmin {
  id: string;
  email: string;
  role: InviteRole;
  status: InviteStatus;
  emailSent: boolean;
  emailSentAt: string | null;
  emailError: string | null;
  invitedById: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
  inviteLink: string;
}

export interface CreateInviteInput {
  email: string;
  role: InviteRole;
  expiresInDays?: number;
  password?: string;
}

export interface InviteFilters {
  status?: InviteStatus | InviteStatus[];
}
