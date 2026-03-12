import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from 'react-hot-toast';

export const metadata: Metadata = {
  title: 'Poker Tournament Manager',
  description: 'Professional poker tournament management platform',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt">
      <body className="bg-felt-900 text-gray-100 min-h-screen">
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: { background: '#0f2510', color: '#e8e8e8', border: '1px solid #1a3a1b' },
            success: { iconTheme: { primary: '#f5c842', secondary: '#000' } },
          }}
        />
      </body>
    </html>
  );
}
