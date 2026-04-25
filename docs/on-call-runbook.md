# CoreInventory On-Call Runbook

This runbook is for the first responder handling production or staging incidents in CoreInventory IMS.

## Fast Triage

1. Confirm whether the issue is isolated to one user, one workflow, or the whole system.
2. Check the app and API health endpoints first.
3. Review the latest server logs and browser console errors.
4. Validate database access before changing application code.
5. Prefer rollback or feature disablement over risky hot fixes.

## Core Checks

- App availability: open the home page and admin login.
- API health: `GET /api/health`.
- Database health: confirm Prisma can read `prisma/dev.db`.
- Email health: verify Brevo configuration and queue processing.
- Inventory consistency: compare stock counts after order or adjustment flows.

## Top 10 Failure Scenarios

### 1. Login fails or sessions do not persist

Symptoms:
- Users are bounced back to `/login`.
- Auth context keeps clearing after refresh.

What to check:
- `JWT_SECRET` is configured.
- `session_id` cookie is being set.
- `/api/auth/session` returns the current user.

Recovery:
- Restart the dev or app server if the auth route is stale.
- Clear browser cookies for the site if an old session token is causing rejection.

### 2. Emails are not sent

Symptoms:
- Order, invoice, or alert emails never arrive.
- Email queue items stay unprocessed.

What to check:
- Brevo API key and sender configuration.
- `/api/health` email status.
- Queue processor route for email jobs.

Recovery:
- Fix env vars first.
- Re-run the email queue processor after confirming credentials.

### 3. Backup verification fails

Symptoms:
- Backup drill reports a restore error or count mismatch.

What to check:
- `prisma/dev.db` exists and is readable.
- Temporary restore file can be opened by Prisma.
- The backup script is using the expected project-relative SQLite path.

Recovery:
- Re-run `npm run script:verify-backup-restore`.
- If it still fails, inspect file permissions and database lock state.

### 4. Inventory counts look wrong

Symptoms:
- Product quantities do not match warehouse reality.
- Stock shows low or out of stock unexpectedly.

What to check:
- Receipt validation completed.
- Cycle count adjustment records exist.
- Stock allocations and cancellations restored stock correctly.

Recovery:
- Re-run the cycle count workflow for the affected SKU.
- Compare `Product`, `StockAllocation`, and `StockAdjustment` records.

### 5. Order cancellation or return does not restore stock

Symptoms:
- Cancelled or returned orders still consume inventory.

What to check:
- Order status before and after the change.
- `cancelOrder` or `returnOrder` path executed.
- Related invoice and payment records updated.

Recovery:
- Use the order recovery workflow only once.
- Verify the stock ledger before manually adjusting quantities.

### 6. Payment webhook failures

Symptoms:
- Paid orders stay unpaid or refund status never updates.

What to check:
- Stripe webhook secret.
- Delivery of `app/api/payments/webhook` events.
- Refund path restored stock for paid orders.

Recovery:
- Replay the webhook from Stripe if the payload was missed.
- Check the order and invoice state after replay.

### 7. Shipping label or tracking generation fails

Symptoms:
- Label creation errors.
- Tracking number stays blank.

What to check:
- Shippo credentials.
- Shipping rate request and label routes.
- Order shipping address completeness.

Recovery:
- Regenerate the label after fixing credentials or address data.

### 8. Product import or export fails

Symptoms:
- CSV import does not finish.
- Export files are incomplete or corrupt.

What to check:
- Import history records.
- Validation errors from the import parser.
- File size and delimiter format.

Recovery:
- Re-run the import with a smaller sample file.
- Fix invalid rows before retrying the full batch.

### 9. Database or Prisma errors appear after deployment

Symptoms:
- API routes fail with Prisma initialization or query errors.
- The app cannot start cleanly.

What to check:
- `DATABASE_URL` and local SQLite file path.
- Prisma client generation status.
- Recent migration or schema changes.

Recovery:
- Run `npm run prisma:generate`.
- Confirm the database file exists and is not locked.
- If needed, restart the app process after clearing stale `.next` output.

### 10. Cache or dashboard data looks stale

Symptoms:
- Admin dashboard numbers do not update after a successful action.
- Lists still show old values after edits.

What to check:
- Cache invalidation ran after the change.
- React Query keys were invalidated.
- Server-side cache layer is not retaining stale entries.

Recovery:
- Refresh the page once after the server confirms success.
- Re-run the operation if the mutation completed but the UI did not refresh.

## Recovery Commands

Use these when the incident needs data validation or a fresh local restart:

```bash
npm run dev
npm run lint
npm run script:check-all-data
npm run script:check-order-stock
npm run script:verify-backup-restore
npm run prisma:generate
```

## Escalation Rules

- Escalate immediately if there is data loss, repeated payment failure, or a restore mismatch.
- Escalate if stock counts cannot be reconciled after one controlled correction attempt.
- Escalate if database access is failing and the cause is unclear after checking the local file and Prisma client.

## Post-Incident

1. Record the symptom, root cause, and exact fix.
2. Add a small regression check or validation script if the issue was not already covered.
3. Update this runbook if the failure mode was not already listed.
