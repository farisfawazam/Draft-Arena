'use client';

import { META_SNAPSHOT_INFO, type AuthUser } from '@draft-arena/shared';
import {
  BookOpen,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Swords,
  User,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getCurrentUser, getHealth, logoutUser } from '@/lib/api';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [storageMode, setStorageMode] = useState<string>('memory');
  const [patchVersion, setPatchVersion] = useState<string>(
    META_SNAPSHOT_INFO.patchVersion,
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const res = await getHealth();
        if (active) {
          setServerOnline(res.status === 'ok');
          setStorageMode(res.storageMode);
          if (res.patchVersion) {
            setPatchVersion(res.patchVersion);
          }
        }
      } catch {
        if (active) setServerOnline(false);
      }
    };
    void check();
    const id = setInterval(() => void check(), 20000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((u) => {
        if (active) setUser(u);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  async function handleLogout() {
    await logoutUser();
    setUser(null);
    setMobileMenuOpen(false);
    if (pathname.startsWith('/dashboard')) {
      router.push('/login');
    }
  }

  const isLobby = pathname === '/';
  const isHeroes = pathname.startsWith('/heroes');
  const isDashboard = pathname.startsWith('/dashboard');

  const statusText =
    serverOnline === null
      ? 'Connecting...'
      : serverOnline
        ? `Engine Live (${storageMode})`
        : 'Server Offline';

  const statusDotClass =
    serverOnline === null
      ? 'bg-[#8B92A0] animate-pulse'
      : serverOnline
        ? 'bg-[#2ECC71]'
        : 'bg-[#E5484D]';

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.09] bg-[#12141A]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-[54px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex h-full items-center gap-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-6 w-6 shrink-0"
              fill="none"
            >
              <polygon points="2,4 11,4 9,20 2,20" fill="#2E7CF6" />
              <polygon points="15,4 22,4 22,20 13,20" fill="#E5484D" />
              <rect x="11.2" y="2" width="1.6" height="20" fill="#E5A93C" />
            </svg>
            <div className="flex items-baseline gap-2 leading-none">
              <span className="font-display text-xl font-bold tracking-[0.04em] text-[#F4F6FA] transition-colors duration-150 group-hover:text-white">
                DRAFTARENA
              </span>
              <span className="hidden font-mono text-[11px] font-medium text-[#8B92A0] tabular-nums sm:inline">
                v{patchVersion}
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="hidden h-full items-center gap-1 md:flex">
            <Link
              href="/"
              aria-current={isLobby ? 'page' : undefined}
              className={`relative flex h-full items-center gap-1.5 px-3 text-sm font-medium transition-colors duration-150 ${
                isLobby
                  ? 'text-[#F4F6FA]'
                  : 'text-[#B4BAC6] hover:text-[#F4F6FA]'
              }`}
            >
              <Swords className="h-3.5 w-3.5" aria-hidden="true" />
              Arena Lobby
              {isLobby && (
                <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#E5A93C]" />
              )}
            </Link>
            <Link
              href="/heroes"
              aria-current={isHeroes ? 'page' : undefined}
              className={`relative flex h-full items-center gap-1.5 px-3 text-sm font-medium transition-colors duration-150 ${
                isHeroes
                  ? 'text-[#F4F6FA]'
                  : 'text-[#B4BAC6] hover:text-[#F4F6FA]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Heroes Meta
              {isHeroes && (
                <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#E5A93C]" />
              )}
            </Link>
            {user && (
              <Link
                href="/dashboard"
                aria-current={isDashboard ? 'page' : undefined}
                className={`relative flex h-full items-center gap-1.5 px-3 text-sm font-medium transition-colors duration-150 ${
                  isDashboard
                    ? 'text-[#F4F6FA]'
                    : 'text-[#B4BAC6] hover:text-[#F4F6FA]'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                Dashboard
                {isDashboard && (
                  <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#E5A93C]" />
                )}
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="hidden items-center gap-2 font-mono text-[11px] text-[#B4BAC6] md:flex">
            <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`} />
            <span>{statusText}</span>
          </div>

          <span className="hidden h-4 w-px bg-white/[0.09] md:inline-block" />

          {user ? (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.09] bg-[#1A1E27] px-2.5 py-1.5 text-xs font-medium text-[#F4F6FA] transition-colors duration-150 hover:border-white/[0.18]"
              >
                <User className="h-3.5 w-3.5 text-[#7BB2FF]" aria-hidden="true" />
                {user.username}
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                title="Sign out"
                className="inline-flex items-center gap-1 rounded-[4px] border border-white/[0.09] bg-transparent px-2.5 py-1.5 text-xs font-medium text-[#B4BAC6] transition-colors duration-150 hover:border-white/[0.18] hover:text-[#F4F6FA] active:scale-[0.98]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#1A1E27] px-3 py-1.5 text-xs font-semibold text-[#F4F6FA] transition-colors duration-150 hover:border-[#E5A93C]/60 active:scale-[0.98] md:inline-flex"
            >
              <LogIn className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
              Login
            </Link>
          )}

          {/* Mobile compact status dot + menu toggle */}
          <div className="flex items-center gap-2 md:hidden">
            <span
              className={`h-2 w-2 rounded-full ${statusDotClass}`}
              title={statusText}
            />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-white/[0.1] bg-[#1A1E27] text-[#F4F6FA] transition-colors duration-150 hover:border-white/[0.2] active:scale-[0.98]"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-white/[0.08] bg-[#0B0D11] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            <Link
              href="/"
              aria-current={isLobby ? 'page' : undefined}
              className={`flex min-h-[44px] items-center gap-2 rounded-[4px] px-3 text-sm font-medium ${
                isLobby
                  ? 'bg-[#1A1E27] text-[#F4F6FA] ring-1 ring-[#E5A93C]/50'
                  : 'text-[#B4BAC6] hover:bg-[#12141A] hover:text-[#F4F6FA]'
              }`}
            >
              <Swords className="h-4 w-4 text-[#7BB2FF]" aria-hidden="true" />
              Arena Lobby
            </Link>
            <Link
              href="/heroes"
              aria-current={isHeroes ? 'page' : undefined}
              className={`flex min-h-[44px] items-center gap-2 rounded-[4px] px-3 text-sm font-medium ${
                isHeroes
                  ? 'bg-[#1A1E27] text-[#F4F6FA] ring-1 ring-[#E5A93C]/50'
                  : 'text-[#B4BAC6] hover:bg-[#12141A] hover:text-[#F4F6FA]'
              }`}
            >
              <BookOpen className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
              Heroes Meta
            </Link>
            {user && (
              <Link
                href="/dashboard"
                aria-current={isDashboard ? 'page' : undefined}
                className={`flex min-h-[44px] items-center gap-2 rounded-[4px] px-3 text-sm font-medium ${
                  isDashboard
                    ? 'bg-[#1A1E27] text-[#F4F6FA] ring-1 ring-[#E5A93C]/50'
                    : 'text-[#B4BAC6] hover:bg-[#12141A] hover:text-[#F4F6FA]'
                }`}
              >
                <LayoutDashboard
                  className="h-4 w-4 text-[#7BB2FF]"
                  aria-hidden="true"
                />
                Dashboard ({user.username})
              </Link>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-3">
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#B4BAC6]">
              <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`} />
              <span>{statusText}</span>
            </div>

            {user ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[4px] border border-white/[0.1] bg-[#1A1E27] px-3 text-xs font-medium text-[#B4BAC6] hover:text-[#F4F6FA]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Logout
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[4px] border border-[#E5A93C]/50 bg-[#1A1E27] px-3.5 text-xs font-semibold text-[#F4F6FA]"
              >
                <LogIn className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
                Login
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
