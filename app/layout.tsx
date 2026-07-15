import type { Metadata } from 'next';
import { Cormorant_Garamond, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '600'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'resume-builder',
  description: 'Live markdown resume previewer with hot-reload, zoom controls, and PDF export.',
  keywords: ['resume', 'markdown', 'preview', 'builder', 'live', 'pdf'],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Auth.js is used server-side (auth()/signIn/signOut) — no client provider needed.
  return (
    <html lang="en" className={`${cormorant.variable} ${jetbrains.variable}`}>
      <body>{children}</body>
    </html>
  );
}
