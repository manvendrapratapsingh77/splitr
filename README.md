# Splitr 💸

<div align="center">
  <h3>Every rupee, accounted for.</h3>
  <p>A beautiful, modern shared expense tracker built for flatmates, trips, and groups.</p>
</div>

---

## 🚀 Features

- **Multi-currency Support**: Handle expenses in INR, USD, EUR, etc. Auto-converted at live rates.
- **Flexible Splitting Options**: Split equally, unequally, by percentage, or by share.
- **Real-time Balances**: Always know exactly who owes what, instantly updated.
- **Debt Simplifier**: Smart algorithm to minimize the number of transactions needed to settle debts.
- **Stunning Dark Mode UI**: A luxury, premium dark theme design with glassmorphism and ambient glows.
- **Dashboard & Analytics**: Track your spending patterns and disputes over time.

## 🛠 Tech Stack

**Frontend:**
- [Next.js](https://nextjs.org/) (App Router)
- [React](https://reactjs.org/)
- [TailwindCSS](https://tailwindcss.com/) for styling

**Backend:**
- [Node.js](https://nodejs.org/) & [Fastify](https://fastify.dev/)
- [PostgreSQL](https://www.postgresql.org/) (Database)
- [Kysely](https://kysely.dev/) (Type-safe SQL query builder)

## 🤖 AI Used
This project was entirely generated and pair-programmed using **Antigravity (Google Gemini)** as an AI coding assistant. The AI was responsible for setting up the monorepo, designing the Next.js UI, creating the Fastify/Kysely API, generating the SQL migrations, and automating the deployment pipelines on Vercel and Render.

## 💻 Getting Started

### Prerequisites
- Node.js (v18+)
- PostgreSQL (v15+)
- `pnpm` (Package Manager)

### 1. Clone the repository
```bash
git clone https://github.com/manvendrapratapsingh77/splitr.git
cd splitr
```

### 2. Setup Database
Ensure PostgreSQL is running on your machine and create a database named `splitr`.

### 3. Backend Setup
```bash
cd splitr-backend
pnpm install
# Copy the example environment variables
cp .env.example .env
# Run database migrations and seed script
npx tsx src/db/migrate.ts
npx tsx src/db/seed-flatmates.ts
npx tsx src/db/seed-expenses.ts
# Start the development server
pnpm dev
```

### 4. Frontend Setup
```bash
cd ../splitr-frontend
pnpm install
# Start the Next.js frontend
pnpm dev
```

The frontend will be available at `http://localhost:3000` (or whichever port Next.js assigns, e.g. `3006`) and the backend API runs at `http://localhost:3000/api`.

## 🌐 Deployment Instructions

- **Frontend:** Hosted on [Vercel](https://vercel.com/). Connect the repository and set the root directory to `splitr-frontend`. Add the `NEXT_PUBLIC_API_URL` environment variable pointing to the backend.
- **Backend:** Hosted on [Render](https://render.com/). Create a PostgreSQL database, then create a Web Service pointing to `splitr-backend`.
  - **Language:** Node
  - **Build Command:** `npm install && npm run build && npx tsx src/db/migrate.ts && npx tsx src/db/seed-flatmates.ts && npx tsx src/db/seed-expenses.ts`
  - **Start Command:** `npm run start`

---

### License
This project is open-source and available under the MIT License.
