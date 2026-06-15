# DECISIONS.md

## 1. Monorepo Architecture vs. Separate Repositories
- **Options Considered:** 
  1. Two separate Git repositories for frontend and backend.
  2. A single Monorepo (using `pnpm` workspaces).
- **Decision:** Monorepo.
- **Why:** It allows for a single source of truth, easier unified deployments, and the ability to share TypeScript types between the API and the React frontend in the future.

## 2. Fastify + Kysely vs. Express + Prisma
- **Options Considered:**
  1. Express.js with Prisma ORM (standard, heavy).
  2. Fastify with Kysely Query Builder (lightweight, highly performant).
- **Decision:** Fastify + Kysely.
- **Why:** Fastify offers significantly higher throughput than Express. Kysely provides type-safe SQL without the heavy rust-based query engine of Prisma, making serverless and low-memory deployments (like Render's free tier) much more stable.

## 3. Handling Unregistered Users (The "Guest" Problem)
- **Options Considered:**
  1. Create dummy/stub rows in the `users` table for people like "Dev" or "Kabir".
  2. Add `paid_by_guest` string columns to the expense tables.
- **Decision:** Option 2 (Guest columns).
- **Why:** Creating dummy users pollutes the authentication table and breaks constraints if that user later tries to actually sign up with an email. By using a nullable `guest_name` column, the app maintains structural integrity while supporting dynamic outsiders.

## 4. Currency Normalization
- **Options Considered:**
  1. Store all ledgers strictly in INR and throw away the USD data.
  2. Store everything in original currency and convert dynamically on the frontend.
  3. Store both original currency/amount AND the computed `inr_equivalent`.
- **Decision:** Option 3.
- **Why:** Converting dynamically on the frontend risks currency exchange rates fluctuating, altering past debts. Storing both the original metadata and the locked-in INR equivalent ensures the audit trail is perfectly preserved and debts never shift unexpectedly.
