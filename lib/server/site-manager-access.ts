import { prisma } from "@/prisma/client";
import { logger } from "@/lib/logger";

type UserPrefsLike = Record<string, unknown>;
const SITE_MANAGER_ASSIGNMENT_KEY = "siteManagerAssignedSupplierId";

async function getUserPrefs(userId: string): Promise<UserPrefsLike> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailPreferences: true },
  });

  if (!user?.emailPreferences) return {};

  try {
    const parsed = JSON.parse(user.emailPreferences) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as UserPrefsLike;
  } catch (error) {
    logger.error("Invalid user emailPreferences JSON", { userId, error });
    return {};
  }
}

export async function getAssignedSupplierIdForSiteManager(userId: string): Promise<{ hasExplicitAssignment: boolean; supplierId: string | null }> {
  const prefs = await getUserPrefs(userId);
  if (Object.prototype.hasOwnProperty.call(prefs, SITE_MANAGER_ASSIGNMENT_KEY)) {
    const raw = prefs[SITE_MANAGER_ASSIGNMENT_KEY];
    return {
      hasExplicitAssignment: true,
      supplierId: typeof raw === "string" ? raw : null,
    };
  }

  return { hasExplicitAssignment: false, supplierId: null };
}

export async function setAssignedSupplierIdForSiteManager(
  userId: string,
  supplierId: string | null,
  _actorUserId?: string,
) {
  const prefs = await getUserPrefs(userId);

  if (supplierId === null) {
    delete prefs[SITE_MANAGER_ASSIGNMENT_KEY];
  } else {
    prefs[SITE_MANAGER_ASSIGNMENT_KEY] = supplierId;
  }

  return prisma.user.update({
    where: { id: userId },
    data: {
      emailPreferences: JSON.stringify(prefs),
      updatedAt: new Date(),
    },
  });
}
