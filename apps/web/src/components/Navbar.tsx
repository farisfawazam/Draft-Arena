'use client';

import { META_SNAPSHOT_INFO, type AuthUser } from '@draft-arena/shared';
import {
  BookOpen,
  LayoutDashboard,
  LogIn,
  LogOut,
  User,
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
    if (pathname.startsWith('/dashboard')) {
      router.push('/login');
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#14161A]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-[52px] max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <div className="flex h-full items-center gap-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-6 w-6 shrink-0"
              fill="none"
            >
              <polygon
                points="2,4 11,4 9,20 2,20"
                fill="#2E7CF6"
              />
              <polygon
                points="15,4 22,4 22,20 13,20"
                fill="#E5484D"
              />
              <rect x="11.2" y="2" width="1.6" height="20" fill="#E5A93C" />
            </svg>
            <div className="flex items-baseline gap-2 leading-none">
              <span className="font-display text-xl font-bold tracking-[0.04em] text-[#F3F4F6]">
                DRAFTARENA
              </span>
              <span className="hidden font-mono text-[11px] font-medium text-[#A1A7B3] tabular-nums sm:inline">
                v{patchVersion}
              </span>
            </div>
          </Link>

          <nav className="flex h-full items-center gap-1">
            <Link
              href="/"
              className={`relative flex h-full items-center px-3 text-sm font-medium transition-colors duration-150 ${
                pathname === '/'
                  ? 'text-[#F3F4F6]'
                  : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
              }`}
            >
              Arena Lobby
              {pathname === '/' && (
                <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#E5A93C]" />
              )}
            </Link>
            <Link
              href="/heroes"
              className={`relative flex h-full items-center gap-1.5 px-3 text-sm font-medium transition-colors duration-150 ${
                pathname.startsWith('/heroes')
                  ? 'text-[#F3F4F6]'
                  : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Heroes Meta
              {pathname.startsWith('/heroes') && (
                <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#E5A93C]" />
              )}
            </Link>
            {user && (
              <Link
                href="/dashboard"
                className={`relative flex h-full items-center gap-1.5 px-3 text-sm font-medium transition-colors duration-150 ${
                  pathname.startsWith('/dashboard')
                    ? 'text-[#F3F4F6]'
                    : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
                {pathname.startsWith('/dashboard') && (
                  <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#E5A93C]" />
                )}
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 font-mono text-[11px] text-[#A1A7B3] md:flex">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                serverOnline === null
                  ? 'bg-[#6E7480] animate-pulse'
                  : serverOnline
                    ? 'bg-[#34C77B]'
                    : 'bg-[#E5484D]'
              }`}
            />
            <span>
              {serverOnline === null
                ? 'Connecting...'
                : serverOnline
                  ? `Engine Live (${storageMode})`
                  : 'Server Offline'}
            </span>
          </div>

          <span className="hidden h-4 w-px bg-white/[0.08] md:inline-block" />

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                className="hidden items-center gap-1.5 rounded-[4px] border border-white/[0.08] bg-[#1B1E24] px-2.5 py-1 text-xs font-medium text-[#F3F4F6] transition-colors duration-150 hover:border-white/[0.16] sm:inline-flex"
              >
                <User className="h-3.5 w-3.5 text-[#7BB2FF]" />
                {user.username}
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                title="Sign out"
                className="inline-flex items-center gap-1 rounded-[4px] border border-white/[0.08] bg-transparent px-2.5 py-1 text-xs font-medium text-[#A1A7B3] transition-transform duration-150 hover:border-white/[0.16] hover:text-[#F3F4F6] active:scale-[0.98]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#1B1E24] px-3 py-1 text-xs font-semibold text-[#F3F4F6] transition-colors duration-150 hover:border-[#E5A93C]/60 active:scale-[0.98]"
            >
              <LogIn className="h-3.5 w-3.5 text-[#E5A93C]" />
              Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
