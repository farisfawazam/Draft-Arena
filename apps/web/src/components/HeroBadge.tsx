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
  Assassin: 'bg-[#151A24]',
  Tank: 'bg-[#1C1914]',
  Fighter: 'bg-[#1E1618]',
  Mage: 'bg-[#131B22]',
  Marksman: 'bg-[#141C19]',
  Support: 'bg-[#151C21]',
};

const DAMAGE_DOT: Record<Hero['damageType'], string> = {
  physical: 'bg-[#F59E0B]',
  magic: 'bg-[#22D3EE]',
  hybrid: 'bg-[#34D399]',
};

const TIER_STYLES: Record<MetaTier, string> = {
  'S+': 'bg-[#E5484D] text-white',
  S: 'bg-[#E5A93C] text-[#0A0B0E]',
  A: 'bg-[#2E7CF6] text-white',
  B: 'bg-[#2A303C] text-[#F4F6FA]',
  C: 'bg-[#1A1E27] text-[#B4BAC6]',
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
    xs: 'h-7 w-7 text-[10px] rounded-[3px]',
    sm: 'h-9 w-9 text-xs rounded-[3px]',
    md: 'h-12 w-12 text-sm rounded-[4px]',
    lg: 'h-16 w-16 text-lg rounded-[6px]',
  }[size];

  const showImage = Boolean(hero.imageUrl) && !imgFailed;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border font-sans font-bold tracking-wide text-[#F4F6FA] select-none ${
        ROLE_SURFACES[hero.primaryRole]
      } ${sizeClasses} ${
        selected
          ? 'border-[#E5A93C] ring-1 ring-[#E5A93C]'
          : 'border-white/[0.12]'
      } ${disabled ? 'opacity-35 grayscale' : ''}`}
    >
      {(!showImage || !imgLoaded) && (
        <span aria-hidden="true" className="z-10">
          {getMonogram(hero.name)}
        </span>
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
          aria-hidden="true"
          className={`absolute left-0.5 top-0.5 z-20 rounded-[2px] px-1 font-mono text-[9px] font-bold leading-tight ${TIER_STYLES[hero.meta.tier]}`}
        >
          {hero.meta.tier}
        </span>
      )}

      {size !== 'xs' && (
        <span
          aria-hidden="true"
          className={`absolute bottom-1 right-1 z-20 h-1.5 w-1.5 rounded-full ring-1 ring-[#0A0B0E] ${DAMAGE_DOT[hero.damageType]}`}
          title={`${hero.damageType} damage`}
        />
      )}

      {banned && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#0A0B0E]/72"
        >
          <div className="h-[2px] w-[140%] rotate-45 bg-[#E5484D]" />
        </div>
      )}
    </div>
  );
}
