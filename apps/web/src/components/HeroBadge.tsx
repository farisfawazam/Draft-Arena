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

const ROLE_SURFACES: Record<Hero['primaryRole'], string> = {
  Assassin: 'bg-[#171B26]',
  Tank: 'bg-[#1D1A15]',
  Fighter: 'bg-[#1F1718]',
  Mage: 'bg-[#1B1724]',
  Marksman: 'bg-[#151D1A]',
  Support: 'bg-[#161D22]',
};

const DAMAGE_DOT: Record<Hero['damageType'], string> = {
  physical: 'bg-[#F59E0B]',
  magic: 'bg-[#A78BFA]',
  hybrid: 'bg-[#38BDF8]',
};

const TIER_STYLES: Record<MetaTier, string> = {
  'S+': 'bg-[#E5484D] text-white',
  S: 'bg-[#E5A93C] text-[#0D0E10]',
  A: 'bg-[#2E7CF6] text-white',
  B: 'bg-[#2B303A] text-[#F3F4F6]',
  C: 'bg-[#1B1E24] text-[#A1A7B3]',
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
    xs: 'h-7 w-7 text-[10px] rounded-[2px]',
    sm: 'h-9 w-9 text-xs rounded-[3px]',
    md: 'h-12 w-12 text-sm rounded-[4px]',
    lg: 'h-16 w-16 text-lg rounded-[6px]',
  }[size];

  const showImage = Boolean(hero.imageUrl) && !imgFailed;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border font-display font-bold tracking-wide text-[#F3F4F6] select-none ${
        ROLE_SURFACES[hero.primaryRole]
      } ${sizeClasses} ${
        selected
          ? 'border-[#E5A93C] ring-1 ring-[#E5A93C]'
          : 'border-white/[0.12]'
      } ${disabled ? 'opacity-35 grayscale' : ''}`}
    >
      {(!showImage || !imgLoaded) && (
        <span className="z-10">{getMonogram(hero.name)}</span>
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
          className={`absolute left-0.5 top-0.5 z-20 rounded-[2px] px-1 font-mono text-[9px] font-bold leading-tight ${TIER_STYLES[hero.meta.tier]}`}
        >
          {hero.meta.tier}
        </span>
      )}

      {size !== 'xs' && (
        <span
          className={`absolute bottom-1 right-1 z-20 h-1.5 w-1.5 rounded-full ring-1 ring-[#0D0E10] ${DAMAGE_DOT[hero.damageType]}`}
          title={`${hero.damageType} damage`}
        />
      )}

      {banned && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#0D0E10]/70">
          <div className="h-[2px] w-[140%] rotate-45 bg-[#E5484D]" />
        </div>
      )}
    </div>
  );
}
