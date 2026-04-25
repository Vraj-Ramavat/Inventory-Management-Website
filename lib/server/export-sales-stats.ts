import { prisma } from "@/prisma/client";

export type ProductExportStat = {
  id: string;
  totalQuantitySold: number;
  usedProductsValuation: number;
};

export type CategoryExportStat = {
  id: string;
  totalProducts: number;
  totalQuantitySold: number;
  usedProductsValuation: number;
  totalValue: number;
};

export type SupplierExportStat = {
  id: string;
  totalProducts: number;
  totalQuantityAvailable: number;
  totalQuantitySold: number;
  usedProductsValuation: number;
  totalValue: number;
};

export type WarehouseExportStat = {
  id: string;
  totalProducts: number;
  totalQuantityAvailable: number;
  totalReservedQuantity: number;
  totalQuantitySold: number;
  usedProductsValuation: number;
  totalValue: number;
};

export async function getProductExportStats(userId: string, productIds: string[]): Promise<Map<string, ProductExportStat>> {
  if (productIds.length === 0) return new Map();

  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, userId },
    select: {
      id: true,
      price: true,
      orderItems: {
        where: { order: { status: { not: "cancelled" } } },
        include: {
          order: {
            select: {
              id: true,
              subtotal: true,
              total: true,
            },
          },
        },
      },
    },
  });

  const result = new Map<string, ProductExportStat>();
  for (const product of products) {
    let totalQuantitySold = 0;

    for (const item of product.orderItems) {
      totalQuantitySold += Number(item.quantity);
    }

    const usedProductsValuation = Number(product.price) * totalQuantitySold;

    result.set(product.id, {
      id: product.id,
      totalQuantitySold,
      usedProductsValuation,
    });
  }

  return result;
}

export async function getCategoryExportStats(userId: string, categoryIds: string[]): Promise<Map<string, CategoryExportStat>> {
  if (categoryIds.length === 0) return new Map();

  const categories = await prisma.category.findMany({
    where: { id: { in: categoryIds }, userId },
    select: {
      id: true,
      products: {
        select: {
          id: true,
          price: true,
          quantity: true,
          orderItems: {
            where: { order: { status: { not: "cancelled" } } },
            include: {
              order: {
                select: {
                  id: true,
                  subtotal: true,
                  total: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const result = new Map<string, CategoryExportStat>();
  for (const category of categories) {
    let totalQuantitySold = 0;
    let usedProductsValuation = 0;
    let totalValue = 0;

    for (const product of category.products) {
      totalValue += Number(product.price) * Number(product.quantity);
      for (const item of product.orderItems) {
        totalQuantitySold += Number(item.quantity);
        usedProductsValuation += Number(product.price) * Number(item.quantity);
      }
    }

    result.set(category.id, {
      id: category.id,
      totalProducts: category.products.length,
      totalQuantitySold,
      usedProductsValuation,
      totalValue,
    });
  }

  return result;
}

export async function getSupplierExportStats(userId: string, supplierIds: string[]): Promise<Map<string, SupplierExportStat>> {
  if (supplierIds.length === 0) return new Map();

  const suppliers = await prisma.supplier.findMany({
    where: { id: { in: supplierIds }, userId },
    select: {
      id: true,
      products: {
        select: {
          id: true,
          price: true,
          quantity: true,
          orderItems: {
            where: { order: { status: { not: "cancelled" } } },
            include: {
              order: {
                select: {
                  id: true,
                  subtotal: true,
                  total: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const result = new Map<string, SupplierExportStat>();
  for (const supplier of suppliers) {
    let totalQuantitySold = 0;
    let usedProductsValuation = 0;
    let totalValue = 0;
    let totalQuantityAvailable = 0;

    for (const product of supplier.products) {
      totalQuantityAvailable += Number(product.quantity);
      totalValue += Number(product.price) * Number(product.quantity);
      for (const item of product.orderItems) {
        totalQuantitySold += Number(item.quantity);
        usedProductsValuation += Number(product.price) * Number(item.quantity);
      }
    }

    result.set(supplier.id, {
      id: supplier.id,
      totalProducts: supplier.products.length,
      totalQuantityAvailable,
      totalQuantitySold,
      usedProductsValuation,
      totalValue,
    });
  }

  return result;
}

export async function getWarehouseExportStats(userId: string, warehouseIds: string[]): Promise<Map<string, WarehouseExportStat>> {
  if (warehouseIds.length === 0) return new Map();

  const allocations = await prisma.stockAllocation.findMany({
    where: { warehouseId: { in: warehouseIds }, userId },
    select: {
      warehouseId: true,
      productId: true,
      quantity: true,
      reservedQuantity: true,
    },
  });

  const productIds = [...new Set(allocations.map((allocation) => allocation.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, userId },
    select: {
      id: true,
      price: true,
      quantity: true,
      orderItems: {
        where: { order: { status: { not: "cancelled" } } },
        include: {
          order: {
            select: {
              id: true,
              subtotal: true,
              total: true,
            },
          },
        },
      },
    },
  });

  const productMap = new Map(products.map((product) => [product.id, product]));
  const result = new Map<string, WarehouseExportStat>();

  for (const warehouseId of warehouseIds) {
    const warehouseAllocations = allocations.filter((allocation) => allocation.warehouseId === warehouseId);
    const uniqueProducts = new Set(warehouseAllocations.map((allocation) => allocation.productId));

    let totalQuantityAvailable = 0;
    let totalReservedQuantity = 0;
    let totalQuantitySold = 0;
    let usedProductsValuation = 0;
    let totalValue = 0;

    for (const allocation of warehouseAllocations) {
      totalQuantityAvailable += Number(allocation.quantity);
      totalReservedQuantity += Number(allocation.reservedQuantity);
      const product = productMap.get(allocation.productId);
      if (!product) continue;

      totalValue += Number(product.price) * Number(allocation.quantity);
      for (const item of product.orderItems) {
        totalQuantitySold += Number(item.quantity);
        usedProductsValuation += Number(product.price) * Number(item.quantity);
      }
    }

    result.set(warehouseId, {
      id: warehouseId,
      totalProducts: uniqueProducts.size,
      totalQuantityAvailable,
      totalReservedQuantity,
      totalQuantitySold,
      usedProductsValuation,
      totalValue,
    });
  }

  return result;
}
