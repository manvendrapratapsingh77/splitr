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
- [Node.js](https://nodejs.org/) & [Express](https://expressjs.com/)
- [PostgreSQL](https://www.postgresql.org/) (Database)
- [Drizzle ORM](https://orm.drizzle.team/)

## 💻 Getting Started

### Prerequisites
- Node.js (v18+)
- PostgreSQL (v15+)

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
npm install
# Copy the example environment variables
cp .env.example .env
# Start the development server
npm run dev
```

### 4. Frontend Setup
```bash
cd ../splitr-frontend
npm install
# Start the Next.js frontend
npm run dev
```

The frontend will be available at `http://localhost:3000` (or whichever port Next.js assigns, e.g. `3006`) and the backend API runs at `http://localhost:3000/api`.

---

### License
This project is open-source and available under the MIT License.
