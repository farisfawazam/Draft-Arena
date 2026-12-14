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
      <body className="min-h-screen bg-[#0D0E10] font-sans text-[#F3F4F6] antialiased selection:bg-[#E5A93C]/25 selection:text-white">
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-[#2E7CF6]/80 via-white/10 to-[#E5484D]/80"
        />
        <Navbar />
        <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
          {children}
        </main>
      </body>
    </html>
  );
}
