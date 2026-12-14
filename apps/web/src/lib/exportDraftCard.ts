import {
  getHeroById,
  type DraftAnalysisReport,
  type DraftRoomState,
  type ItemCounterAdvice,
} from '@draft-arena/shared';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function getMonogram(name: string): string {
  const words = name.replace('-', ' ').split(' ').filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]![0]}${words[1]![0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function drawTeamColumn(
  ctx: CanvasRenderingContext2D,
  params: {
    x: number;
    y: number;
    width: number;
    teamName: string;
    side: 'blue' | 'red';
    picks: (string | null)[];
    bans: (string | null)[];
    items: ItemCounterAdvice[];
  },
) {
  const isBlue = params.side === 'blue';
  const accent = isBlue ? '#38BDF8' : '#FB7185';
  const border = isBlue ? 'rgba(37, 99, 235, 0.5)' : 'rgba(220, 38, 38, 0.5)';

  drawRoundedRect(ctx, params.x, params.y, params.width, 470, 14);
  ctx.fillStyle = 'rgba(17, 23, 36, 0.92)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = border;
  ctx.stroke();

  // Header
  ctx.fillStyle = accent;
  ctx.font = '700 12px monospace';
  ctx.fillText(
    isBlue ? 'BLUE SIDE • FIRST PICK' : 'RED SIDE • SECOND PICK',
    params.x + 18,
    params.y + 26,
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px sans-serif';
  ctx.fillText(params.teamName.slice(0, 24), params.x + 18, params.y + 54);

  // 5 Picks
  let curY = params.y + 74;
  for (let i = 0; i < 5; i += 1) {
    const hero = getHeroById(params.picks[i]);
    drawRoundedRect(ctx, params.x + 16, curY, params.width - 32, 48, 8);
    ctx.fillStyle = 'rgba(9, 12, 18, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Monogram badge
    drawRoundedRect(ctx, params.x + 24, curY + 7, 34, 34, 6);
    ctx.fillStyle = hero ? hero.accentColor + '33' : 'rgba(30, 41, 59, 0.6)';
    ctx.fill();
    ctx.strokeStyle = hero ? hero.accentColor : '#334155';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 13px sans-serif';
    ctx.fillText(
      hero ? getMonogram(hero.name) : '--',
      params.x + 31,
      curY + 29,
    );

    if (hero) {
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 16px sans-serif';
      ctx.fillText(hero.name, params.x + 70, curY + 23);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 11px monospace';
      ctx.fillText(
        `${hero.lanes[0]} • ${hero.primaryRole} • ${hero.meta.tier} (${hero.meta.winRate}% WR)`,
        params.x + 70,
        curY + 39,
      );
    } else {
      ctx.fillStyle = '#64748B';
      ctx.font = '500 13px sans-serif';
      ctx.fillText('Empty Slot', params.x + 70, curY + 29);
    }

    curY += 56;
  }

  // Bans line
  const banNames = params.bans
    .map((id) => getHeroById(id)?.name ?? 'Skip')
    .join(', ');
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 11px monospace';
  ctx.fillText(`BANS: ${banNames.slice(0, 56)}`, params.x + 18, curY + 14);

  // Top counter items
  const topItems = params.items
    .slice(0, 3)
    .map((it) => it.itemName)
    .join(' • ');
  ctx.fillStyle = '#EAB308';
  ctx.font = '600 11px monospace';
  ctx.fillText(
    `COUNTER ITEMS: ${topItems ? topItems.slice(0, 52) : 'Standard Build'}`,
    params.x + 18,
    curY + 36,
  );
}

export function downloadDraftCardPng(
  room: DraftRoomState,
  analysis: DraftAnalysisReport,
  patchVersion: string,
): void {
  if (typeof document === 'undefined') return;

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Obsidian Background + subtle gradients
  const bg = ctx.createLinearGradient(0, 0, 1200, 675);
  bg.addColorStop(0, '#090C12');
  bg.addColorStop(0.5, '#0F172A');
  bg.addColorStop(1, '#090C12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 675);

  // Grid lines
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= 1200; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, 675);
    ctx.stroke();
  }
  for (let gy = 0; gy <= 675; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(1200, gy);
    ctx.stroke();
  }

  // Header
  ctx.fillStyle = '#38BDF8';
  ctx.font = '700 13px monospace';
  ctx.fillText(
    `DRAFTARENA • MLBB 5V5 • PATCH ${patchVersion} • ROOM #${room.code}`,
    40,
    42,
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px sans-serif';
  ctx.fillText(
    `${room.blueTeamName} [Grade ${analysis.verdict.draftGrades.blue}]  VS  ${room.redTeamName} [Grade ${analysis.verdict.draftGrades.red}]`,
    40,
    78,
  );

  // Advantage Meter
  const advantagePct = Math.round(50 + analysis.blueAdvantageScore / 2);
  ctx.fillStyle = '#38BDF8';
  ctx.font = '700 13px monospace';
  ctx.fillText(`${room.blueTeamName} ${advantagePct}%`, 40, 108);
  ctx.fillStyle = '#FB7185';
  ctx.textAlign = 'right';
  ctx.fillText(`${100 - advantagePct}% ${room.redTeamName}`, 1160, 108);
  ctx.textAlign = 'left';

  drawRoundedRect(ctx, 40, 118, 1120, 12, 6);
  ctx.fillStyle = '#DC2626';
  ctx.fill();
  drawRoundedRect(ctx, 40, 118, (1120 * advantagePct) / 100, 12, 6);
  ctx.fillStyle = '#2563EB';
  ctx.fill();

  // Blue & Red Columns
  drawTeamColumn(ctx, {
    x: 40,
    y: 148,
    width: 545,
    teamName: room.blueTeamName,
    side: 'blue',
    picks: room.bluePicks,
    bans: room.blueBans,
    items: analysis.blueCounterItems,
  });

  drawTeamColumn(ctx, {
    x: 615,
    y: 148,
    width: 545,
    teamName: room.redTeamName,
    side: 'red',
    picks: room.redPicks,
    bans: room.redBans,
    items: analysis.redCounterItems,
  });

  // Footer Verdict Headline
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 13px sans-serif';
  ctx.fillText(analysis.verdict.headline.slice(0, 115), 40, 648);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `draftarena-${room.code}.png`;
  link.click();
}
