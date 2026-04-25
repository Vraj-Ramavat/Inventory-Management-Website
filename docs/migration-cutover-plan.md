# GKV Inventory Migration Cutover and Rollback Plan

This document defines the operational path for moving data into GKV Inventory, validating the load, and rolling back safely if a cutover fails.

## Goal

Ship data migration with a controlled, repeatable process that protects inventory accuracy, order history, and master data integrity.

## Scope

- Product, category, supplier, warehouse, order, invoice, ticket, review, notification, import history, and audit data.
- SQLite-based local and staging deployments.
- One-time cutover from source data into the live application database.

## Owners

- Application owner: validates schema compatibility and API behavior.
- Data owner: verifies source extracts and mapping rules.
- Operator: executes backup, import, verification, and rollback steps.

## Pre-Cutover Requirements

1. Confirm the schema is finalized and Prisma client generation succeeds.
2. Confirm the backup verification drill passes.
3. Confirm the import parser and validator accept the source files.
4. Confirm demo or test data is removed from the target database.
5. Freeze writes in the source system during the final extract window.

## Migration Sequence

### 1. Snapshot the target database

- Run the backup verification process.
- Keep the generated backup copy as the rollback source.
- Record the backup hash and timestamp in the migration log.

### 2. Validate source files

- Parse the export files with the existing import parser.
- Run schema validation and mapping checks.
- Resolve missing required fields and duplicate keys before loading.

### 3. Dry-run the load

- Import a small sample into a scratch or staging database.
- Confirm the counts, relationships, and value transforms.
- Validate product stock, order totals, and invoice totals after sample load.

### 4. Execute the production cutover

- Take the final source export.
- Load data into the target database using the approved mapping.
- Preserve the import history entry for traceability.
- Recompute or verify derived stock and status fields after the load.

### 5. Post-cutover validation

- Run the data check script.
- Verify products, suppliers, categories, and reference integrity.
- Spot-check a small sample of orders, invoices, and stock movements.
- Confirm the dashboard and search pages reflect the new data.

## Rollback Criteria

Rollback immediately if any of the following occur:

- Critical product or supplier references are broken.
- Stock counts diverge from the expected load.
- Orders or invoices become unrecoverable or inconsistent.
- The app cannot read the database after cutover.
- Validation shows missing core records or duplicate identifiers that cannot be corrected quickly.

## Rollback Procedure

1. Stop all writes to the application.
2. Replace the target SQLite file with the pre-cutover backup copy.
3. Regenerate the Prisma client if schema or environment settings changed.
4. Restart the application process.
5. Re-run the backup verification and data check scripts.
6. Notify stakeholders that the cutover was reverted and capture the failure reason.

## Validation Commands

Use these commands before and after cutover:

```bash
npm run script:verify-backup-restore
npm run script:check-all-data
npm run script:check-order-stock
npm run prisma:generate
```

## Data Quality Rules

- Reject rows with missing required identifiers.
- Reject duplicate SKUs, order numbers, invoice numbers, or other unique keys.
- Preserve date and currency formatting.
- Confirm stock-relevant records are imported in dependency order.

## Migration Log Template

- Source system:
- Extract timestamp:
- Target database backup path:
- Backup hash:
- Import file set:
- Dry-run result:
- Final cutover result:
- Rollback required: yes/no
- Operator notes:

## Final Sign-Off

Do not declare the migration complete until:

- Backup verification passed.
- Cutover validation passed.
- No unresolved data mismatches remain.
- Stakeholders have acknowledged the load result.
