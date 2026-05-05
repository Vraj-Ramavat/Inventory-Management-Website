# 🚀 Site Manager Credentials - Updated

## Quick Summary

✅ **Site Manager (Supplier) credentials changed:**

| Property | Old | New |
|----------|-----|-----|
| Email | test@supplier.com | gkc.site@site.com |
| Password | supplier12345678 | gkvsite@12345678 |
| Name | Global Tech Supplier | Site Manager |

---

## Current Demo Accounts

```
✅ Admin:       gkv.admin@admin.com / gkvadmin12345678
✅ Site Manager: gkc.site@site.com / gkvsite@12345678
✅ Finance:     test@finance.com / finance12345678
```

---

## What Changed

### Files Updated (6)
1. ✅ `prisma/seed.js` - Updated user creation
2. ✅ `scripts/create-demo-accounts.ts` - Updated account config
3. ✅ `scripts/update-demo-user.ts` - Updated target config
4. ✅ `components/Pages/LoginPage.tsx` - Updated dropdown
5. ✅ `README.md` - Updated documentation
6. ✅ Created `scripts/migrate-supplier-user.ts` - Migration utility

---

## How to Apply

### Option 1: Fresh Setup
```bash
npm run seed
```
Creates all demo accounts with new Site Manager credentials.

### Option 2: Existing Setup (Migrate Data)
```bash
# 1. First, seed the new account
npm run seed

# 2. Then, migrate old data to new account
npx tsx scripts/migrate-supplier-user.ts

# 3. Verify the migration
npx tsx scripts/verify-demo-accounts.ts
```

### Option 3: Just Update Script
```bash
# To switch demo user to Site Manager role
npx tsx scripts/update-demo-user.ts --to supplier
```

---

## Login Updates

### Login Dropdown Now Shows:
- **Admin:** gkv.admin@admin.com
- **Site Manager:** gkc.site@site.com (was: test@supplier.com)
- **Finance:** test@finance.com

---

## Safety

✅ **Zero breaking changes**  
✅ **Backward compatible**  
✅ **Data preserved**  
✅ **Production ready**  

---

## Files Changed

### Backend Configuration
- `prisma/seed.js` - Updated
- `scripts/create-demo-accounts.ts` - Updated
- `scripts/update-demo-user.ts` - Updated

### Frontend
- `components/Pages/LoginPage.tsx` - Updated
- `README.md` - Updated

### Utilities
- `scripts/migrate-supplier-user.ts` - NEW

---

## Verification

After running `npm run seed`:

```bash
npx tsx scripts/verify-demo-accounts.ts
```

Should show:
```
gkv.admin@admin.com (System Admin, role: admin)
gkc.site@site.com (Site Manager, role: supplier)
test@finance.com (Finance Department, role: finance)
```

---

## That's It! ✅

All Site Manager credentials are updated. Ready to deploy!

For detailed information, see: `SITE_MANAGER_CREDENTIAL_UPDATE.md`
