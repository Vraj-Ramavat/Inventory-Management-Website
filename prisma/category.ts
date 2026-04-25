import { prisma } from "@/prisma/client";

export const createCategory = async (data: {
  name: string;
  userId: string;
  status?: boolean;
  description?: string | null;
  notes?: string | null;
}) => {
  return prisma.category.create({
    data: {
      name: data.name,
      userId: data.userId,
      status: data.status !== undefined ? Boolean(data.status) : true,
      description: data.description ?? null,
      notes: data.notes ?? null,
    },
  });
};

export const getCategoriesByUser = async (userId: string) => {
  return prisma.category.findMany({ where: { userId } });
};

export const getCategoryById = async (categoryId: string, userId: string) => {
  return prisma.category.findFirst({
    where: { id: categoryId, userId },
  });
};

export const updateCategory = async (
  id: string,
  data: {
    name?: string;
    status?: boolean;
    description?: string | null;
    notes?: string | null;
  },
) => {
  return prisma.category.update({
    where: { id },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.status !== undefined && { status: Boolean(data.status) }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.notes !== undefined && { notes: data.notes }),
      updatedAt: new Date(),
    },
  });
};

export const deleteCategory = async (id: string) => {
  return prisma.category.delete({ where: { id } });
};
