'use client';

import type { Hero, MetaTier } from '@draft-arena/shared';
import { useEffect, useRef, useState } from 'react';

interface HeroBadgeProps {
  hero: Hero;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  disabled?: boolean;
  banned?: boolean;
  selected?: boolean;
  showTier?: boolean;
  priority?: boolean;
}

const ROLE_GRADIENTS: Record<Hero['primaryRole'], string> = {
  Assassin: 'from-sky-500/35 via-indigo-600/25 to-slate-900',
  Tank: 'from-amber-500/35 via-orange-600/25 to-slate-900',
  Fighter: 'from-rose-500/35 via-orange-600/25 to-slate-900',
  Mage: 'from-purple-500/35 via-fuchsia-600/25 to-slate-900',
  Marksman: 'from-emerald-500/35 via-teal-600/25 to-slate-900',
  Support: 'from-cyan-400/35 via-pink-500/25 to-slate-900',
};

const DAMAGE_DOT: Record<Hero['damageType'], string> = {
  physical: 'bg-orange-400',
  magic: 'bg-violet-400',
  hybrid: 'bg-cyan-300',
};

const TIER_STYLES: Record<MetaTier, string> = {
  'S+': 'bg-rose-600 text-white',
  S: 'bg-amber-500 text-obsidian',
  A: 'bg-sky-500 text-obsidian',
  B: 'bg-slate-600 text-white',
  C: 'bg-zinc-800 text-slate-300',
};

function getMonogram(name: string): string {
  const words = name.replace('-', ' ').split(' ').filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]![0]}${words[1]![0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function HeroBadge({
  hero,
  size = 'md',
  disabled = false,
  banned = false,
  selected = false,
  showTier = false,
  priority = false,
}: HeroBadgeProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setImgLoaded(true);
    } else {
      setImgLoaded(false);
    }
  }, [hero.imageUrl]);

  const sizeClasses = {
    xs: 'h-7 w-7 text-[10px] rounded',
    sm: 'h-9 w-9 text-xs rounded-md',
    md: 'h-12 w-12 text-sm rounded-lg',
    lg: 'h-16 w-16 text-lg rounded-xl',
  }[size];

  const showImage = Boolean(hero.imageUrl) && !imgFailed;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border bg-gradient-to-br font-display font-bold tracking-wider text-white select-none ${
        ROLE_GRADIENTS[hero.primaryRole]
      } ${sizeClasses} ${
        selected
          ? 'border-goldAccent ring-2 ring-goldAccent/50 shadow-md shadow-goldAccent/20'
          : 'border-slate-700/80'
      } ${disabled ? 'opacity-40 grayscale' : ''}`}
      style={{
        boxShadow: selected
          ? undefined
          : `inset 0 0 14px ${hero.accentColor}26`,
      }}
    >
      {(!showImage || !imgLoaded) && (
        <span className="z-10 drop-shadow">{getMonogram(hero.name)}</span>
      )}

      {showImage && (
        <img
          ref={imgRef}
          src={hero.imageUrl}
          alt={hero.name}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-200 ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {showTier && size !== 'xs' && hero.meta && (
        <span
          className={`absolute left-0.5 top-0.5 z-20 rounded px-1 font-mono text-[9px] font-bold leading-tight shadow ${TIER_STYLES[hero.meta.tier]}`}
        >
          {hero.meta.tier}
        </span>
      )}

      {size !== 'xs' && (
        <span
          className={`absolute bottom-1 right-1 z-20 h-1.5 w-1.5 rounded-full ring-1 ring-obsidian ${DAMAGE_DOT[hero.damageType]}`}
          title={`${hero.damageType} damage`}
        />
      )}

      {banned && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-red-950/60">
          <div className="h-[2px] w-[140%] rotate-45 bg-red-400/90" />
        </div>
      )}
    </div>
  );
}
