import type { Metadata } from 'next';
import { Inter, JetBrains_Mono, Rajdhani } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/Navbar';

const rajdhani = Rajdhani({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-rajdhani',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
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
      className={`${rajdhani.variable} ${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen bg-obsidian font-sans text-slate-100 antialiased selection:bg-blueGlow/30 selection:text-white">
        <div className="arena-grid-bg fixed inset-0 -z-10 pointer-events-none" />
        <Navbar />
        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
          {children}
        </main>
      </body>
    </html>
  );
}
