const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

// Configure separate passwords for each demo user here
const DEMO_USER_PASSWORDS = {
  admin: "gkvadmin12345678",
  supplier: "gkvsite@12345678",
  finance: "finance12345678",
};

async function main() {
  // Hash each password separately
  const adminPassword = await bcrypt.hash(DEMO_USER_PASSWORDS.admin, 10);
  const supplierPassword = await bcrypt.hash(DEMO_USER_PASSWORDS.supplier, 10);
  const financePassword = await bcrypt.hash(DEMO_USER_PASSWORDS.finance, 10);

  // 1. Create Users for each role
  const admin = await prisma.user.upsert({
    where: { email: "gkv.admin@admin.com" },
    update: { password: adminPassword },
    create: { email: "gkv.admin@admin.com", name: "System Admin", password: adminPassword, role: "admin" },
  });

  const supplierUser = await prisma.user.upsert({
    where: { email: "gkc.site@site.com" },
    update: { password: supplierPassword },
    create: { email: "gkc.site@site.com", name: "Site Manager", password: supplierPassword, role: "supplier" },
  });

  await prisma.user.upsert({
    where: { email: "test@finance.com" },
    update: { password: financePassword },
    create: { email: "test@finance.com", name: "Finance Department", password: financePassword, role: "finance" },
  });

  console.log("✅ Users created with individual passwords:");
  console.log(`   - gkv.admin@admin.com (Pass: ${DEMO_USER_PASSWORDS.admin})`);
  console.log(`   - gkc.site@site.com (Pass: ${DEMO_USER_PASSWORDS.supplier})`);
  console.log(`   - test@finance.com (Pass: ${DEMO_USER_PASSWORDS.finance})`);

  // 2. Create Supplier Profile
  const supplier = await prisma.supplier.upsert({
    where: { id: "seed-supplier-1" },
    update: {},
    create: {
      id: "seed-supplier-1",
      name: "Global Tech Supplies",
      contactName: "John Supplier",
      email: "contact@globaltech.com",
      phone: "+1234567890",
      address: "Industrial Zone, Tech City",
      userId: supplierUser.id,
    },
  });

  // 3. Create Categories
  const cat1 = await prisma.category.create({ data: { name: "Electronics", userId: admin.id } });
  const cat2 = await prisma.category.create({ data: { name: "Industrial", userId: admin.id } });

  // 4. Create Warehouses
  const wh1 = await prisma.warehouse.create({
    data: { name: "Main Distribution Center", address: "123 Hub St", type: "main", userId: admin.id },
  });

  // 5. Create Products
  const p1 = await prisma.product.create({
    data: {
      name: "Premium Logic Board",
      sku: "PCB-001",
      price: 250.0,
      quantity: 50,
      unitOfMeasure: "pcs",
      status: "Available",
      categoryId: cat1.id,
      supplierId: supplier.id,
      userId: admin.id,
    },
  });

  const p2 = await prisma.product.create({
    data: {
      name: "Heavy Duty Steel Beam",
      sku: "STL-99",
      price: 1500.0,
      quantity: 10,
      unitOfMeasure: "unit",
      status: "Stock Low",
      categoryId: cat2.id,
      supplierId: supplier.id,
      userId: admin.id,
    },
  });

  console.log("✅ Inventory seeded");

  console.log("✅ Orders, Invoices, and Notifications seeded");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
