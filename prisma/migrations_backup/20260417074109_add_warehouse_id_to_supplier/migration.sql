-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "price" REAL NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "reservedQuantity" INTEGER NOT NULL DEFAULT 0,
    "unitOfMeasure" TEXT DEFAULT 'pcs',
    "initialStock" INTEGER DEFAULT 0,
    "status" TEXT NOT NULL,
    "imageUrl" TEXT,
    "imageFileId" TEXT,
    "qrCodeUrl" TEXT,
    "qrCodeFileId" TEXT,
    "expirationDate" DATETIME,
    "categoryId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Product_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Product" ("categoryId", "createdAt", "createdBy", "expirationDate", "id", "imageFileId", "imageUrl", "initialStock", "name", "price", "qrCodeFileId", "qrCodeUrl", "quantity", "reservedQuantity", "sku", "status", "supplierId", "unitOfMeasure", "updatedAt", "updatedBy", "userId") SELECT "categoryId", "createdAt", "createdBy", "expirationDate", "id", "imageFileId", "imageUrl", "initialStock", "name", "price", "qrCodeFileId", "qrCodeUrl", "quantity", "reservedQuantity", "sku", "status", "supplierId", "unitOfMeasure", "updatedAt", "updatedBy", "userId" FROM "Product";
DROP TABLE "Product";
ALTER TABLE "new_Product" RENAME TO "Product";
CREATE TABLE "new_StockTransfer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "fromWarehouseId" TEXT,
    "toWarehouseId" TEXT,
    "quantity" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "notes" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME
);
INSERT INTO "new_StockTransfer" ("completedAt", "createdAt", "fromWarehouseId", "id", "notes", "productId", "quantity", "status", "toWarehouseId", "userId") SELECT "completedAt", "createdAt", "fromWarehouseId", "id", "notes", "productId", "quantity", "status", "toWarehouseId", "userId" FROM "StockTransfer";
DROP TABLE "StockTransfer";
ALTER TABLE "new_StockTransfer" RENAME TO "StockTransfer";
CREATE TABLE "new_Supplier" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "warehouseId" TEXT,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "notes" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Supplier_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Supplier" ("createdAt", "createdBy", "description", "id", "name", "notes", "status", "updatedAt", "updatedBy", "userId") SELECT "createdAt", "createdBy", "description", "id", "name", "notes", "status", "updatedAt", "updatedBy", "userId" FROM "Supplier";
DROP TABLE "Supplier";
ALTER TABLE "new_Supplier" RENAME TO "Supplier";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
