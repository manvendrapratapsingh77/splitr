import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Splitr — Every rupee, accounted for',
  description: 'Premium shared expense tracker with real-time analytics',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="h-full antialiased">
        {children}
      </body>
    </html>
  );
}
