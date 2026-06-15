# AI_USAGE.md

## AI Tools Used
- **Antigravity (Google Gemini 3.1 Pro)**: Integrated AI coding assistant utilized for full-stack pair programming, system architecture, database design, and debugging.

## Key Prompts Used
1. *"I have a CSV of flatmate expenses containing edge cases like multi-currency, percentages, guests, and duplicates. Design a resilient PostgreSQL schema to handle this."*
2. *"Build a Next.js frontend with a luxury, premium dark mode UI (vibrant colors, glassmorphism) to display these expenses and a dashboard."*
3. *"Create an import pipeline using Fastify that detects anomalies (like duplicate dinners or math that doesn't sum up perfectly) and flags them for review."*

## Concrete Cases of AI Mistakes & Corrections

### 1. TypeScript Validation Failure on Database Seeding
- **What went wrong:** Kysely strictly maps PostgreSQL `NUMERIC` columns to TypeScript `string` types to prevent JavaScript floating-point precision loss. The AI wrote a seed script passing standard JavaScript `number` types into the database queries.
- **How it was caught:** During the Render deployment, the build failed with a strict compilation error: `Type 'number' is not assignable to type 'ValueExpression<Database, "expenses", string>'`.
- **How it was changed:** I instructed the AI to rewrite the database insertion logic, enforcing `.toString()` conversions on all monetary values (e.g., `share.toString()`) before passing them to the Kysely query builder.

### 2. CORS Wildcard Crash
- **What went wrong:** The AI initially provided an environment variable configuration instructing me to set `CORS_ORIGIN: *` to make frontend connectivity easy. However, the Fastify backend was configured with `credentials: true` to support secure HTTP-only cookies.
- **How it was caught:** When attempting to log in on the Vercel frontend, the API request failed with a `500 Internal Server Error`. The Fastify `@fastify/cors` plugin crashed because the official CORS specification strictly forbids combining wildcards (`*`) with credentials.
- **How it was changed:** We caught the error by analyzing the failing POST request and immediately updated the Render environment variables to explicitly allow the exact Vercel URL (`https://splitr-splitr-frontend.vercel.app`) instead of a wildcard.

### 3. Missing Database Tables (Deployment Order)
- **What went wrong:** When deploying to Render, the AI provided a build command string: `npm run build && npx tsx src/db/migrate.ts && npx tsx src/db/seed-expenses.ts`. It forgot that `seed-expenses.ts` relies on the "Flatmates Group" existing in the database.
- **How it was caught:** The Render deployment failed with a `NoResultError: no result` on line 9 of the expenses seed script, because it queried the database for a group that didn't exist yet.
- **How it was changed:** We reviewed the `src/db/` directory, realized `seed-flatmates.ts` was missing from the pipeline, and updated the Render build command to: `... && npx tsx src/db/seed-flatmates.ts && npx tsx src/db/seed-expenses.ts`.
