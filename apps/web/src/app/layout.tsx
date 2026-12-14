import type { Metadata } from 'next';
import { Barlow, Barlow_Condensed, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/Navbar';

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-barlow-condensed',
});

const barlow = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-barlow',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: 'DraftArena — MLBB Real-Time Draft Pick & Counter Analyzer',
  description:
    'Esports-grade 5v5 Mobile Legends Draft Pick simulator with live WebSocket multiplayer, server-authoritative turn timers, and real-time counter & synergy analysis.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${barlowCondensed.variable} ${barlow.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen bg-[#0A0B0E] font-sans text-[#F4F6FA] antialiased selection:bg-[#E5A93C]/28 selection:text-white">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-[4px] focus:bg-[#E5A93C] focus:px-3.5 focus:py-2 focus:text-xs focus:font-bold focus:text-[#0A0B0E]"
        >
          Skip to main content
        </a>
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-[#2E7CF6]/80 via-white/10 to-[#E5484D]/80"
        />
        <Navbar />
        <main
          id="main-content"
          className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6"
        >
          {children}
        </main>
      </body>
    </html>
  );
}
