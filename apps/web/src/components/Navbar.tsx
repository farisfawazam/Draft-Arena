'use client';

import { META_SNAPSHOT_INFO, type AuthUser } from '@draft-arena/shared';
import {
  Activity,
  BookOpen,
  LayoutDashboard,
  LogIn,
  LogOut,
  Swords,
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
    <header className="sticky top-0 z-40 border-b border-borderline bg-obsidian/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-blueGlow/40 bg-gradient-to-br from-blueTeam/30 to-redTeam/30 text-goldAccent shadow-sm shadow-blueTeam/20 transition group-hover:border-goldAccent/60">
              <Swords className="h-4 w-4" />
            </div>
            <div className="leading-none">
              <span className="font-display text-xl font-bold tracking-wider text-white">
                DRAFT<span className="text-blueGlow">ARENA</span>
              </span>
              <span className="ml-2 hidden rounded border border-goldAccent/30 bg-goldAccent/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-goldAccent sm:inline-block">
                Patch {patchVersion} • Glory
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1">
            <Link
              href="/"
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                pathname === '/'
                  ? 'bg-elevated text-white border border-borderline'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Arena Lobby
            </Link>
            <Link
              href="/heroes"
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                pathname.startsWith('/heroes')
                  ? 'bg-elevated text-white border border-borderline'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Heroes Meta
            </Link>
            {user && (
              <Link
                href="/dashboard"
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  pathname.startsWith('/dashboard')
                    ? 'bg-elevated text-white border border-borderline'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5 text-blueGlow" />
                Dashboard
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                className="hidden items-center gap-1.5 rounded-lg border border-blueGlow/30 bg-blueTeam/10 px-2.5 py-1 text-xs font-semibold text-blueGlow hover:bg-blueTeam/20 sm:inline-flex"
              >
                <User className="h-3.5 w-3.5" />
                {user.username}
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                title="Sign out"
                className="inline-flex items-center gap-1 rounded-lg border border-borderline bg-surface px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-borderline bg-elevated px-3 py-1 text-xs font-semibold text-white transition hover:border-blueGlow/50"
            >
              <LogIn className="h-3.5 w-3.5 text-blueGlow" />
              Login
            </Link>
          )}

          <div className="hidden items-center gap-2 rounded-full border border-borderline bg-surface px-3 py-1 text-xs md:flex">
            <Activity
              className={`h-3.5 w-3.5 ${
                serverOnline === null
                  ? 'text-slate-400 animate-pulse'
                  : serverOnline
                    ? 'text-emerald-400'
                    : 'text-red-400'
              }`}
            />
            <span className="font-mono text-[11px] text-slate-300">
              {serverOnline === null
                ? 'Connecting...'
                : serverOnline
                  ? `Engine Live (${storageMode})`
                  : 'Server Offline'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
