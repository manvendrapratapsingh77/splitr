# Splitr Architecture

## High-Level Design
Splitr is built as a production-grade monolithic API using Fastify + Kysely, with a Next.js 14 frontend.
The core tenet of the architecture is strict data integrity:
- Expenses are immutable once created (updates to amounts require soft-delete and recreate).
- Balances are NEVER stored. They are computed dynamically from `expense_splits` and `settlements`.
- All monetary math uses `ROUND_HALF_UP` to two decimal places, with penny-correction assigning the remainder to the payer.

## Database Schema
The system uses PostgreSQL 16. The schema is highly normalized:
- `users`: Core identity and auth credentials (bcrypt).
- `groups` & `group_memberships`: Enforces access control and time-bounded memberships (`joined_at`, `left_at`).
- `exchange_rates`: Caches daily FX rates fetched from Open Exchange Rates.
- `expenses`: The core transaction record.
- `expense_splits`: Denormalized breakdown of how an expense is shared.
- `settlements`: P2P payments resolving outstanding debts.
- `import_sessions` & `import_anomalies`: Tracks state of bulk CSV imports for human-in-the-loop review.
- `audit_log`: Append-only ledger of all structural changes.

## Request Flow
1. **Client** makes request with `access_token` cookie.
2. **Rate Limit Middleware** ensures usage is within tier bounds.
3. **Auth Middleware** verifies JWT, attaches `user` to request.
4. **Group Auth Middleware** verifies user is an active member of the requested `groupId`.
5. **Controller** parses and validates input via Zod.
6. **Service** executes core logic, utilizing the Kysely `db` instance (often wrapping inserts in `db.transaction`).
7. **Error Handler** catches any thrown errors (Zod, domain errors, DB constraints) and formats them into a standard JSON response.

## Import Pipeline (7-Phase Workflow)
1. **Upload & Parse**: CSV file uploaded, parsed using `csv-parse` with BOM detection.
2. **Normalization**: Row values sanitized (trimming, comma stripping, uppercase currency).
3. **Anomaly Detection**: 17 ordered heuristics scan rows for issues (Missing Date, Comma in Amount, Exact/Fuzzy Duplicate, Settlement Misclassified, etc.).
4. **Staging**: Data inserted into `import_sessions` (awaiting_review) and `import_anomalies`.
5. **User Review**: Frontend displays anomalies. User hits endpoints to approve auto-fixes, reject rows, or apply custom resolutions (e.g. mapping an ambiguous name).
6. **Commit**: If all blocking errors are resolved, the pipeline commits valid rows into `expenses` and `settlements`, applying FX conversion where needed.
7. **Report**: Generates a summary payload for the UI.

## Debt Simplification Algorithm
To resolve balances with the minimum number of transactions, we use a greedy two-pointer algorithm:
1. Calculate Net Balances per user.
2. Separate users into `Creditors` (balance > 0) and `Debtors` (balance < 0).
3. Sort both arrays descending by absolute balance.
4. Pop the largest creditor and largest debtor.
5. Create a settlement edge for `min(creditor.balance, debtor.balance)`.
6. Decrement both balances by the settled amount.
7. Repeat until all balances are near-zero (epsilon = 0.01).
