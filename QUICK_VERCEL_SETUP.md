# Immediate Actions: Get Your Site Running on Vercel

Do these steps in order. This will take about 10-15 minutes.

## ✅ Action Checklist

### 1. Generate JWT_SECRET (2 min)
Run this command in your terminal:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Copy the output (it's a long hex string). You'll need it in 5 minutes.

### 2. Prepare Your Database URL (2 min)
Get your PostgreSQL connection string from your database provider (e.g., Vercel Postgres, AWS RDS, etc.).
It should look like:
```
postgresql://user:password@host:5432/database?sslmode=require
```
Copy it.

### 3. Go to Vercel and Add Environment Variables (3 min)
1. Open https://vercel.com/dashboard
2. Click your project name
3. Go to **Settings** → **Environment Variables**
4. Add THREE variables for **Production** only:

**First variable:**
- Name: `DATABASE_URL`
- Value: (paste your PostgreSQL connection string from step 2)
- Environment: **Production** (not Preview, not Development)
- Click **Save**

**Second variable:**
- Name: `JWT_SECRET`
- Value: (paste the long string from step 1)
- Environment: **Production**
- Click **Save**

**Third variable:**
- Name: `NEXT_PUBLIC_API_URL`
- Value: `https://gkv-inventory.vercel.app` (replace `gkv-inventory` with your actual Vercel project name)
- Environment: **Production**
- Click **Save**

### 4. Deploy to Production (2 min)
1. In Vercel, go to **Deployments**
2. Find your latest deployment
3. If it says "Preview", click the three dots → **Promote to Production**
4. Wait for deployment to finish (watch the logs)

### 5. Apply Prisma Schema to Production Database (3 min)
Run this command locally (replace with your actual DATABASE_URL from Vercel):
```bash
DATABASE_URL="postgresql://user:password@host:5432/database?sslmode=require" npx prisma db push
```

Press `y` when prompted. This creates all the database tables.

### 6. Test Login (2 min)
1. Open https://gkv-inventory.vercel.app (replace with your actual URL)
2. Try to log in:
   - Email: `test@admin.com`
   - Password: `12345678`
3. If you see the admin dashboard, **you're done!** ✅
4. If you see a 500 error, go to Vercel **Deployments** → **Logs** and check the error message

### 7. (Optional) Set Up Custom Domain
Once login works:
1. In Vercel Settings → **Domains**, add your custom domain
2. Follow Vercel's DNS instructions to point it
3. Vercel will auto-enable HTTPS

---

## Common Issues & Fixes

**"500 error on login"**
→ Check Vercel logs. Most likely: `JWT_SECRET` or `DATABASE_URL` is missing/wrong.

**"Unknown database"**
→ Run step 5 again: `DATABASE_URL="..." npx prisma db push`

**"Deployment failed during build"**
→ Check Vercel build logs. Likely a TypeScript or environment variable issue.

---

## Done?
Once login works, your site is live! See [VERCEL_PRODUCTION_SETUP.md](./VERCEL_PRODUCTION_SETUP.md) for post-launch tasks and monitoring.
