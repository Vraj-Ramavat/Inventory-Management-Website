/**
 * Diagnostic script to check orders and product stock.
 * Prints key fields and uses formatCurrency (₹) for amounts.
 * Usage: npx tsx scripts/check-order-product-stock.ts
 */

import { PrismaClient } from "@prisma/client";
import { formatCurrency } from "../lib/currency";

const prisma = new PrismaClient();

async function main() {
  try {
    console.log("\n🔍 Checking orders and products...\n");

    const products = await prisma.product.findMany({
      select: { id: true, name: true, sku: true, quantity: true, price: true, status: true },
      orderBy: { name: "asc" },
    });

    console.log(`Products: ${products.length}`);
    for (const p of products) {
      console.log(`- ${p.name} (SKU: ${p.sku}) — Qty: ${p.quantity}, Price: ${formatCurrency(Number(p.price))}, Status: ${p.status}`);
    }

    const orders = await prisma.order.findMany({
      include: { items: { include: { product: { select: { id: true, name: true, sku: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    console.log(`\nRecent Orders (showing up to 20): ${orders.length}`);
    for (const o of orders) {
      console.log(`\nOrder ${o.orderNumber} — Status: ${o.status}, Payment: ${o.paymentStatus}, Total: ${formatCurrency(o.total)}`);
      for (const it of o.items) {
        console.log(`  • ${it.quantity}x ${it.product?.name ?? 'Unknown'} (SKU: ${it.product?.sku ?? 'N/A'}) — Unit: ${formatCurrency(it.price)}, Subtotal: ${formatCurrency(it.subtotal)}`);
      }
    }

  } catch (err) {
    console.error("Error:", err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
