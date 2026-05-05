# OdooXIndus Deployment Checklist

Use this checklist when preparing the app for live company use. Follow the steps in order unless a step explicitly says it depends on another.Running TypeScript  .Failed to compile.

./prisma/system-config.ts:13:17
Type error: Property 'systemConfig' does not exist on type 'PrismaClient<PrismaClientOptions, never, DefaultArgs>'.

  11 |  */
  12 | export async function getAllSystemConfigs() {
> 13 |   return prisma.systemConfig.findMany({
     |                 ^
  14 |     orderBy: [{ category: "asc" }, { key: "asc" }],
  15 |   });
  16 | }
Next.js build worker exited with code: 1 and signal: null

## 1. Pre-Deployment Decisions
- [x] Confirm the app is ready for production, not just demo use.
- [x] Confirm the final production domain/URL for this standalone website. (gkvinventory.com)
- [x] Decide whether to do a fresh production setup or migrate existing data. (Fresh start)
- [x] Use Vercel for the Next.js app hosting.
- [ ] Set up DNS records to point your domain to the Vercel deployment.
- [x] Use a managed PostgreSQL provider for production database hosting. (Vercel Postgres)
- [x] Decide who will own production support after launch. (yourself)
- [ ] Plan announcement/communication for launching this new website.

## 2. Production Database Setup
- [ ] Create a managed PostgreSQL database for production.
- [ ] Create a separate PostgreSQL database for staging if staging will be used.
- [ ] Keep production and staging databases separate from local development.
- [ ] Export or back up any important local data before changing database systems.
- [ ] Confirm the production database connection string is available and saved securely.
- [ ] Copy the production PostgreSQL connection string into Vercel as `DATABASE_URL`.
- [ ] Keep the local `.env.local` SQLite value only for development until the app is fully migrated.

## 3. Prisma and Schema Preparation
- [ ] Review `prisma/schema.prisma` for any fields required by auth or production flows.
- [ ] Change the Prisma datasource from SQLite to PostgreSQL.
- [ ] Update the datasource block to use the production `DATABASE_URL`.
- [ ] Keep the model definitions unchanged unless production testing reveals a missing field.
- [ ] Run Prisma client generation locally after schema changes.
- [ ] Create a Prisma migration from the final PostgreSQL schema.
- [ ] Apply the migration locally first, then on staging, then on production.
- [ ] Do not rely on `prisma db push` for the live production database unless this is a one-time fresh start.

## 4. Environment Variables
- [ ] In Vercel Project Settings, add `DATABASE_URL` with the production PostgreSQL connection string.
- [ ] In Vercel Project Settings, add `JWT_SECRET` with a long random production secret.
- [ ] In Vercel Project Settings, add `NEXT_PUBLIC_API_URL` with the final live app URL.
- [ ] If used, add `NEXT_PUBLIC_APP_URL` with the final live app URL.
- [ ] If used, add Google OAuth, Stripe, Shippo, ImageKit, Brevo, and Sentry production values.
- [ ] Verify that no development-only secrets are reused in production.

## 5. Staging Deployment
- [ ] Create a staging environment before production.
- [ ] Point staging to its own database.
- [ ] Deploy the app to staging.
- [ ] Add the redirect button to the staging version of the company website (or staging equivalent).
- [ ] Confirm the button opens the staging app URL in the intended tab/window behavior.
- [ ] Confirm login works on staging.
- [ ] Confirm role redirects work on staging.
- [ ] Confirm admin portal pages load correctly.
- [ ] Confirm site manager pages load correctly.
- [ ] Confirm finance portal pages load correctly.
- [ ] Confirm product usage flows work correctly.
- [ ] Confirm invoices, orders, and reports render correctly.
- [ ] Confirm file uploads, email flows, and payments work if enabled.
- [ ] Confirm staging uses the same Vercel project settings pattern as production except for staging-specific env vars and database.

## 6. Production Deployment
- [ ] Merge only approved code into the main branch.
- [ ] Deploy the main branch to production hosting.
- [ ] Apply database migrations to the production database.
- [ ] In Vercel, set the project to the `main` branch for production deployments.
- [ ] In Vercel, keep the Framework Preset as `Next.js`.
- [ ] In Vercel, use the default Root Directory unless the repository is moved into a subfolder.
- [ ] In Vercel, set the Build Command to `npm run build`.
- [ ] In Vercel, set the Install Command to `npm install`.
- [ ] In Vercel, leave the Output Directory as Vercel's default for Next.js.
- [ ] In Vercel, set the Node.js runtime to a current LTS version that matches the project, preferably Node 20.x.
- [ ] Configure your domain/subdomain DNS to point to Vercel.
- [ ] Enable HTTPS/SSL in Vercel for your custom domain.
- [ ] Confirm the live app loads over HTTPS at your production domain.
- [ ] Confirm all major routes respond as expected.
- [ ] Confirm admin login works.
- [ ] Confirm site manager login works.
- [ ] Confirm finance login works.
- [ ] Confirm logout works.
- [ ] Confirm the finance portal shows correct totals and activity.

## 7. Go-Live Smoke Tests
- [ ] Access the website at your production domain and confirm it loads correctly.
- [ ] Verify HTTPS is working and no security warnings appear.
- [ ] Log in as admin and open the admin home/dashboard.
- [ ] Log in as site manager and open the site portal.
- [ ] Log in as finance and open the finance portal.
- [ ] Create or edit a product and confirm the change saves.
- [ ] Record product used and confirm stock updates.
- [ ] Open activity/history pages and confirm records appear.
- [ ] Open adjustment pages and confirm stock adjustments appear.
- [ ] Open invoice and order pages and confirm data loads.
- [ ] Verify all summary cards still show correct values.
- [ ] Confirm all auth redirects point to the correct production domain.

## 8. Data and Backup Safety
- [ ] Enable automated database backups.
- [ ] Verify backup retention settings.
- [ ] Test a restore once before or shortly after go-live.
- [ ] Keep an export or snapshot strategy for critical data.
- [ ] Document who can restore backups and when.

## 9. Monitoring and Alerts
- [ ] Enable uptime monitoring for the live domain.
- [ ] Enable error monitoring for runtime issues.
- [ ] Set alerts for login failures, API failures, and deployment failures.
- [ ] Review logs during the first few days after launch.
- [ ] Track any repeated production errors and patch them quickly.

## 10. Access Control and Operations
- [ ] Limit admin accounts to trusted company staff only.
- [ ] Use strong passwords for all production users.
- [ ] Rotate secrets on a schedule.
- [ ] Document who creates users, who reviews finance, and who manages site operations.
- [ ] Document how to onboard new staff into admin, site manager, and finance roles.
- [ ] Document how to remove access when a staff member leaves.

## 11. Release and Rollback Plan
- [ ] Keep the previous stable deployment available for rollback.
- [ ] Keep migration changes small and reviewable.
- [ ] Make database changes in a controlled order.
- [ ] Verify a rollback path before major releases.
- [ ] Schedule deployment windows during lower-activity periods when possible.

## 12. After Go-Live
- [ ] Monitor the app daily for the first week.
- [ ] Check finance totals, stock counts, and activity logs after real usage begins.
- [ ] Confirm users can complete their daily construction workflows.
- [ ] Collect feedback from admin, site manager, and finance users.
- [ ] Create follow-up fixes only after validating real usage behavior.

## Recommended Default Deployment Path
- [ ] Deploy this as your primary standalone website to your own domain.
- [ ] Move from SQLite to PostgreSQL before production.
- [ ] Use Prisma migrations for production.
- [ ] Deploy the Next.js app to Vercel.
- [ ] Use staging before production.
- [ ] Run role-based smoke tests before go-live.
- [ ] Enable backups and monitoring immediately.
- [ ] Plan user onboarding and communication for launch.

## Vercel Setup Checklist
- [ ] Import the Git repository into the Vercel project.
- [ ] Confirm the Framework Preset is `Next.js`.
- [ ] Confirm the Root Directory is the repository root.
- [ ] Confirm the Build Command is `npm run build`.
- [ ] Confirm the Install Command is `npm install`.
- [ ] Confirm the Output Directory is left at the default Next.js value.
- [ ] Add `DATABASE_URL` to Production and Preview environments.
- [ ] Add `JWT_SECRET` to Production and Preview environments.
- [ ] Add `NEXT_PUBLIC_API_URL` to Production and Preview environments.
- [ ] Add `NEXT_PUBLIC_APP_URL` if the app uses it for redirects or metadata.
- [ ] Add any optional feature env vars only for the features the company will actually use.
- [ ] Deploy a Preview build first and confirm it passes.
- [ ] Promote the working deployment to Production.

## Prisma/PostgreSQL Setup Checklist
- [ ] Update `prisma/schema.prisma` datasource provider from `sqlite` to `postgresql`.
- [ ] Change the datasource URL to `env("DATABASE_URL")`.
- [ ] Run `npx prisma generate` locally after the schema change.
- [ ] Create a migration with `npx prisma migrate dev --name init-postgres` or an equivalent final migration name.
- [ ] Test the migration against a staging PostgreSQL database.
- [ ] Confirm the app boots against PostgreSQL without Prisma errors.
- [ ] Only after staging is clean, apply the migration to production.

## Notes
- [ ] Use this checklist as the source of truth whenever deployment work is resumed.
- [ ] If the deployment plan changes later, update this file first so the checklist stays current.
