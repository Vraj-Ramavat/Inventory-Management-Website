# Vercel Production Setup Guide

Follow these steps in order to get your site running on Vercel with a production database.

## Step 1: Prepare Required Secrets

You need three required environment variables. Have these ready before going to Vercel:

### 1a. Generate JWT_SECRET
Run this command locally to generate a secure secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Save the output—you'll paste it into Vercel as `JWT_SECRET`.

Example output: `a3f8e2c1d9b4f7e6a5c3d8b1e4f7a9c2d5e8b1f4a7c0d3e6f9a2b5c8e1d4f7`

### 1b. DATABASE_URL
You need a production PostgreSQL database. Use one of:
- **Vercel Postgres** (easiest): https://vercel.com/docs/storage/vercel-postgres
- **AWS RDS**, **Azure**, **Google Cloud SQL**, or any PostgreSQL provider

The connection string looks like:
```
postgresql://user:password@host:5432/dbname?sslmode=require
```

Copy the full connection string from your database provider.

### 1c. NEXT_PUBLIC_API_URL
This is the public URL of your app. Use:
```
https://gkv-inventory.vercel.app
```
(Replace `gkv-inventory` with your actual Vercel project name)

If you're using a custom domain (e.g., `gkvinventory.com`), use that instead once DNS is pointed.

---

## Step 2: Add Environment Variables to Vercel

1. Go to your Vercel project dashboard: https://vercel.com/dashboard
2. Click **Settings** → **Environment Variables**
3. Add three new variables for **Production** environment:

| Name | Value | Example |
|------|-------|---------|
| `DATABASE_URL` | Your PostgreSQL connection string | `postgresql://user:pass@host/db?sslmode=require` |
| `JWT_SECRET` | The secret from Step 1a | `a3f8e2c1d9b4f7e6a5c3d8b1e4f7a9c2...` |
| `NEXT_PUBLIC_API_URL` | Your app's public URL | `https://gkv-inventory.vercel.app` |

**Important:** 
- Click **"Production"** when adding each variable (not "Preview" or "Development")
- Copy-paste carefully; typos will break login

---

## Step 3: Verify the Production Database

Before deploying, confirm your PostgreSQL database is accessible and empty (or ready for a fresh start).

### Test the connection locally (optional):
```bash
# Install psql if you don't have it, then:
psql "postgresql://user:password@host:5432/dbname?sslmode=require" -c "SELECT 1;"
```

If it returns `1`, the connection works.

---

## Step 4: Deploy to Production

1. In Vercel, click **Deployments**
2. Find the latest commit from your `main` branch
3. Click the three dots → **Promote to Production**
   - (Or just push to `main` and Vercel will auto-deploy)

Wait for the build and deployment to complete.

---

## Step 5: Verify Prisma Schema on Production Database

Once deployed, Vercel will run `npm run build` which includes `npx prisma generate`. However, the Prisma schema itself must exist on the production database.

### Option A: Fresh Start (Recommended)
If you're starting with an empty database, run this once locally to apply the schema to production:

```bash
DATABASE_URL="your-production-connection-string" npx prisma db push
```

Replace `your-production-connection-string` with the actual PostgreSQL URL from Step 1b.

### Option B: Using Migrations (Production Best Practice)
If you plan to migrate existing data, use:

```bash
DATABASE_URL="your-production-connection-string" npx prisma migrate deploy
```

---

## Step 6: Test the Production Site

Open your Vercel URL in a browser: https://gkv-inventory.vercel.app

### Test these flows:
1. **Login as Admin**
   - Email: `test@admin.com`
   - Password: `12345678`
   - Should see the admin dashboard

2. **Login as Site Manager**
   - Email: `test@supplier.com`
   - Password: `12345678`
   - Should see the site manager portal

3. **Login as Finance**
   - Email: `test@finance.com`
   - Password: `12345678`
   - Should see the finance portal

4. **Logout**
   - Click logout and confirm you're redirected to login

5. **Basic operations**
   - Create or edit a product
   - Check that the change saves
   - Verify the page loads correctly

### If login returns 500:
- Check Vercel logs: https://vercel.com/dashboard → your project → **Deployments** → latest → **Logs**
- Most common causes:
  - `JWT_SECRET` is missing or empty
  - `DATABASE_URL` doesn't work
  - Prisma schema not applied to production database

---

## Step 7: Point Your Domain (After Login Works)

Once login is working on `gkv-inventory.vercel.app`, set up your custom domain:

1. In Vercel, go to **Settings** → **Domains**
2. Add `gkvinventory.com` (or your custom domain)
3. Follow Vercel's DNS instructions to point your domain registrar to Vercel
4. Vercel will auto-enable HTTPS/SSL

---

## Troubleshooting

### Login returns 500
- Check Vercel function logs for the actual error
- Confirm `JWT_SECRET` and `DATABASE_URL` are set (not empty strings)
- Confirm Prisma schema is applied to the production database

### Pages load but database is empty
- Run `DATABASE_URL="..." npx prisma db push` to apply the schema
- Optionally seed demo data if you have a seed script

### 404 or deployment failed
- Check Vercel build logs for TypeScript or Next.js errors
- Confirm the `main` branch is selected for production

---

## After Go-Live

Once the site works in production:
1. Update `NEXT_PUBLIC_API_URL` to your custom domain when DNS is live
2. Enable database backups
3. Set up monitoring and error alerts
4. Review the [DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md) for post-launch tasks
