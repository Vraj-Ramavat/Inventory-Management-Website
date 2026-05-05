# Admin User Migration Guide

## Overview
This guide explains how to migrate all data from `test@admin.com` to `gkv.admin@admin.com` and delete the old account.

## What Gets Migrated
The migration script updates **all** records associated with the old admin account:

- ✅ **Categories** - All product categories
- ✅ **Products** - All inventory products
- ✅ **Suppliers** - All supplier records
- ✅ **Warehouses** - All warehouse locations
- ✅ **Receipts** - All incoming goods receipts
- ✅ **Stock Adjustments** - All stock adjustment records
- ✅ **Orders** - All customer orders
- ✅ **Invoices** - All invoices

## Step-by-Step Instructions

### Step 1: Create the New Admin Account
First, ensure `gkv.admin@admin.com` exists in the database:

```bash
# Option A: Run the seed script (creates demo accounts)
node prisma/seed.js

# Option B: Run the create demo accounts script
npx tsx scripts/create-demo-accounts.ts
```

### Step 2: Run the Migration Script
Once the new account exists, run the migration:

```bash
npx tsx scripts/migrate-admin-user.ts
```

### Expected Output
You should see something like:
```
🔄 Migrating admin user data from test@admin.com to gkv.admin@admin.com

   Found old admin: test@admin.com (ID: xxxxx)
   Found new admin: gkv.admin@admin.com (ID: yyyyy)

   ✅ Data migration summary:
      • Categories: 5 updated
      • Products: 12 updated
      • Suppliers: 3 updated
      • Warehouses: 2 updated
      • Receipts: 8 updated
      • Stock Adjustments: 15 updated
      • Orders: 20 updated
      • Invoices: 20 updated

   ✅ Deleted old admin user: test@admin.com

   ✅ Migration complete! All data from test@admin.com is now associated with gkv.admin@admin.com
```

## After Migration

✅ **What happens:**
- All data is transferred to `gkv.admin@admin.com`
- The `test@admin.com` account is permanently deleted
- All foreign key relationships are updated
- No data is lost

✅ **What to do next:**
1. Login with: `gkv.admin@admin.com` / `gkvadmin12345678`
2. Verify your data is intact
3. Update any bookmarks/documentation to use the new email

## Rollback (If Needed)

If you need to undo this migration:
1. Restore your database from a backup
2. Do NOT run this script again

To prevent accidental re-runs, the script checks if both users exist before proceeding.

## Troubleshooting

**Error: "test@admin.com does not exist"**
- The old account was already deleted or doesn't exist
- Nothing to migrate - you're good!

**Error: "gkv.admin@admin.com does not exist"**
- Run the seed script first to create the new admin account
- Then run the migration script

**No count numbers shown**
- Your database may not have any data yet
- This is normal if you just set up the application
- Migration will still complete successfully

---

**Questions?** Check the logs in the script output for detailed information about what was migrated.
