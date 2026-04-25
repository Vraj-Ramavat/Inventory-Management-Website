import { logger } from "@/lib/logger";
import { prisma } from "@/prisma/client";

const DEMO_SUPPLIER_EMAIL = "test@supplier.com";
const SITE_MANAGER_ASSIGNMENT_KEY = "siteManagerAssignedSupplierId";

type UserPrefsLike = Record<string, unknown>;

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

  return {
    hasExplicitAssignment: false,
    supplierId: null,
  };
}

export async function setAssignedSupplierIdForSiteManager(
  userId: string,
  supplierId: string | null,
  _actorUserId: string,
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

export async function getDemoSupplierUserId(): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { email: DEMO_SUPPLIER_EMAIL },
    select: { id: true },
  });
  return user?.id ?? null;
}

export async function getSuppliersForAdminIncludingDemo(userId: string) {
  const demoUserId = await getDemoSupplierUserId();
  const where = demoUserId != null ? { OR: [{ userId }, { userId: demoUserId }] } : { userId };
  return prisma.supplier.findMany({
    where,
    orderBy: { name: "asc" },
  });
}

export const createSupplier = async (data: { name: string; userId: string }) => {
  return prisma.supplier.create({
    data: {
      name: data.name,
      userId: data.userId,
    },
  });
};

export const getSuppliersByUser = async (userId: string) => {
  return prisma.supplier.findMany({ where: { userId } });
};

export async function getSupplierByUserId(userId: string) {
  const assigned = await getAssignedSupplierIdForSiteManager(userId);
  if (assigned.hasExplicitAssignment) {
    if (!assigned.supplierId) return null;
    return prisma.supplier.findFirst({
      where: { id: assigned.supplierId },
      select: { id: true, name: true },
    });
  }

  return prisma.supplier.findFirst({
    where: { userId },
    select: { id: true, name: true },
  });
}

export const updateSupplier = async (id: string, data: { name?: string }) => {
  return prisma.supplier.update({
    where: { id },
    data: {
      ...(data.name && { name: data.name }),
      updatedAt: new Date(),
    },
  });
};

export const deleteSupplier = async (id: string) => {
  return prisma.supplier.delete({ where: { id } });
};

export async function getSupplierById(supplierId: string, userId?: string) {
  return prisma.supplier.findFirst({
    where: {
      id: supplierId,
      ...(userId && { userId }),
    },
  });
}
