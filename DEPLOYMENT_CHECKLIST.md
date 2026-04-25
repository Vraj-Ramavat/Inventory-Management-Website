# OdooXIndus Deployment Checklist

Use this checklist when preparing the app for live company use. Follow the steps in order unless a step explicitly says it depends on another.

## 1. Pre-Deployment Decisions
- [ ] Confirm the app is ready for production, not just demo use.
- [ ] Confirm the existing company website will stay in place and only a redirect button will be added.
- [ ] Decide whether to do a fresh production setup or migrate existing data.
- [ ] Decide the production hosting platform for the Next.js app.
- [ ] Decide the exact company website page where the new button will be placed.
- [ ] Decide the button label text and final redirect URL to this app.
- [ ] Decide the production database provider.
- [ ] Decide who will own production support after launch.

## 2. Production Database Setup
- [ ] Create a managed PostgreSQL database for production.
- [ ] Create a separate PostgreSQL database for staging if staging will be used.
- [ ] Keep production and staging databases separate from local development.
- [ ] Export or back up any important local data before changing database systems.
- [ ] Confirm the production database connection string is available and saved securely.

## 3. Prisma and Schema Preparation
- [ ] Review `prisma/schema.prisma` for any fields required by auth or production flows.
- [ ] Add any missing fields required by the current codebase before deployment.
- [ ] Change the Prisma datasource to PostgreSQL for production.
- [ ] Run Prisma client generation locally after schema changes.
- [ ] If using migrations, create them from the final schema state.
- [ ] If starting fresh and no data needs preserving, a schema push can be used once, but migrations are preferred for production.

## 4. Environment Variables
- [ ] Create a production `DATABASE_URL`.
- [ ] Create a strong production `JWT_SECRET`.
- [ ] Set `NEXT_PUBLIC_API_URL` to the live domain.
- [ ] Add production values for Google OAuth if used.
- [ ] Add production values for Stripe if used.
- [ ] Add production values for Shippo if used.
- [ ] Add production values for ImageKit if used.
- [ ] Add production values for Brevo or email service if used.
- [ ] Add production values for Sentry or monitoring if used.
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

## 6. Production Deployment
- [ ] Merge only approved code into the main branch.
- [ ] Deploy the main branch to production hosting.
- [ ] Apply database migrations to the production database.
- [ ] Add/publish the redirect button on the live company website with the production app URL.
- [ ] Confirm the company website button redirects correctly over HTTPS.
- [ ] Confirm the live app loads over HTTPS.
- [ ] Confirm all major routes respond as expected.
- [ ] Confirm admin login works.
- [ ] Confirm site manager login works.
- [ ] Confirm finance login works.
- [ ] Confirm logout works.
- [ ] Confirm the finance portal shows correct totals and activity.

## 7. Go-Live Smoke Tests
- [ ] Click the new button on the live company website and confirm it opens this app correctly.
- [ ] Log in as admin and open the admin home/dashboard.
- [ ] Log in as site manager and open the site portal.
- [ ] Log in as finance and open the finance portal.
- [ ] Create or edit a product and confirm the change saves.
- [ ] Record product used and confirm stock updates.
- [ ] Open activity/history pages and confirm records appear.
- [ ] Open adjustment pages and confirm stock adjustments appear.
- [ ] Open invoice and order pages and confirm data loads.
- [ ] Verify all summary cards still show correct values.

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
- [ ] Keep the existing company website and add a single redirect button to this app.
- [ ] Move from SQLite to PostgreSQL.
- [ ] Use Prisma migrations for production.
- [ ] Deploy the Next.js app to Vercel.
- [ ] Use staging before production.
- [ ] Run role-based smoke tests before go-live.
- [ ] Enable backups and monitoring immediately.

## Notes
- [ ] Use this checklist as the source of truth whenever deployment work is resumed.
- [ ] If the deployment plan changes later, update this file first so the checklist stays current.
