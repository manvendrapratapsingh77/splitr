import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Splitr — Every rupee, accounted for',
  description: 'Shared expenses for flatmates with changing membership. Split bills, track balances, settle debts.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-paper text-ink">
        {children}
      </body>
    </html>
  );
}
