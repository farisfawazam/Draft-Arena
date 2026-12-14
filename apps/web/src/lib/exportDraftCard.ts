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
    grade: string;
    side: 'blue' | 'red';
    picks: (string | null)[];
    bans: (string | null)[];
    items: ItemCounterAdvice[];
  },
) {
  const isBlue = params.side === 'blue';
  const accent = isBlue ? '#7BB2FF' : '#FF8A8E';
  const accentSolid = isBlue ? '#2E7CF6' : '#E5484D';
  const border = 'rgba(255, 255, 255, 0.1)';

  drawRoundedRect(ctx, params.x, params.y, params.width, 470, 8);
  ctx.fillStyle = '#12141A';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = border;
  ctx.stroke();

  // Top side stripe inside panel
  ctx.fillStyle = accentSolid;
  ctx.fillRect(params.x + 1, params.y + 1, params.width - 2, 3);

  // Header
  ctx.fillStyle = accent;
  ctx.font = '700 11px monospace';
  ctx.fillText(
    isBlue ? 'BLUE SIDE · FIRST PICK' : 'RED SIDE · SECOND PICK',
    params.x + 18,
    params.y + 26,
  );

  ctx.fillStyle = '#F4F6FA';
  ctx.font = '700 22px sans-serif';
  ctx.fillText(params.teamName.slice(0, 22), params.x + 18, params.y + 52);

  // Grade plate on right
  drawRoundedRect(ctx, params.x + params.width - 60, params.y + 24, 42, 30, 4);
  ctx.fillStyle = params.grade === 'S' ? '#E5A93C' : '#1A1E27';
  ctx.fill();
  ctx.strokeStyle =
    params.grade === 'S' ? '#F2C05E' : 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = params.grade === 'S' ? '#0A0B0E' : '#F4F6FA';
  ctx.font = '700 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(params.grade, params.x + params.width - 39, params.y + 45);
  ctx.textAlign = 'left';

  // 5 Picks
  let curY = params.y + 72;
  for (let i = 0; i < 5; i += 1) {
    const hero = getHeroById(params.picks[i]);
    drawRoundedRect(ctx, params.x + 16, curY, params.width - 32, 48, 5);
    ctx.fillStyle = '#0B0D11';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Monogram badge
    drawRoundedRect(ctx, params.x + 24, curY + 7, 34, 34, 4);
    ctx.fillStyle = '#1A1E27';
    ctx.fill();
    ctx.strokeStyle = hero ? accentSolid : 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();

    ctx.fillStyle = '#F4F6FA';
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      hero ? getMonogram(hero.name) : '--',
      params.x + 41,
      curY + 29,
    );
    ctx.textAlign = 'left';

    if (hero) {
      ctx.fillStyle = '#F4F6FA';
      ctx.font = '700 15px sans-serif';
      ctx.fillText(hero.name, params.x + 68, curY + 23);

      ctx.fillStyle = '#B4BAC6';
      ctx.font = '500 11px monospace';
      ctx.fillText(
        `${hero.lanes[0]} · ${hero.primaryRole} · ${hero.meta.tier} (${hero.meta.winRate}% WR)`,
        params.x + 68,
        curY + 39,
      );
    } else {
      ctx.fillStyle = '#8B92A0';
      ctx.font = '500 13px sans-serif';
      ctx.fillText('Empty Slot', params.x + 68, curY + 29);
    }

    curY += 56;
  }

  // Hairline divider
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(params.x + 16, curY + 2, params.width - 32, 1);

  // Bans line
  const banNames = params.bans
    .map((id) => getHeroById(id)?.name ?? 'Skip')
    .join(', ');
  ctx.fillStyle = '#B4BAC6';
  ctx.font = '600 11px monospace';
  ctx.fillText(`BANS: ${banNames.slice(0, 54)}`, params.x + 18, curY + 24);

  // Top counter items
  const topItems = params.items
    .slice(0, 3)
    .map((it) => it.itemName)
    .join(' · ');
  ctx.fillStyle = '#E5A93C';
  ctx.font = '600 11px monospace';
  ctx.fillText(
    `ITEMS: ${topItems ? topItems.slice(0, 54) : 'Standard Build'}`,
    params.x + 18,
    curY + 46,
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

  // Broadcast Slate Canvas
  ctx.fillStyle = '#0A0B0E';
  ctx.fillRect(0, 0, 1200, 675);

  // Top Blue -> Red broadcast hairline
  const topGrad = ctx.createLinearGradient(0, 0, 1200, 0);
  topGrad.addColorStop(0, '#2E7CF6');
  topGrad.addColorStop(0.5, 'rgba(255,255,255,0.14)');
  topGrad.addColorStop(1, '#E5484D');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, 1200, 3);

  // Header
  ctx.fillStyle = '#E5A93C';
  ctx.font = '700 12px monospace';
  ctx.fillText(
    `DRAFTARENA · MLBB 5V5 · PATCH ${patchVersion} · ROOM #${room.code}`,
    40,
    40,
  );

  ctx.fillStyle = '#F4F6FA';
  ctx.font = '700 28px sans-serif';
  ctx.fillText(
    `${room.blueTeamName}  VS  ${room.redTeamName}`,
    40,
    76,
  );

  // Advantage Meter
  const advantagePct = Math.round(50 + analysis.blueAdvantageScore / 2);
  ctx.fillStyle = '#7BB2FF';
  ctx.font = '700 13px monospace';
  ctx.fillText(`${room.blueTeamName} ${advantagePct}%`, 40, 108);
  ctx.fillStyle = '#FF8A8E';
  ctx.textAlign = 'right';
  ctx.fillText(`${100 - advantagePct}% ${room.redTeamName}`, 1160, 108);
  ctx.textAlign = 'left';

  drawRoundedRect(ctx, 40, 118, 1120, 10, 3);
  ctx.fillStyle = '#E5484D';
  ctx.fill();
  drawRoundedRect(ctx, 40, 118, (1120 * advantagePct) / 100, 10, 3);
  ctx.fillStyle = '#2E7CF6';
  ctx.fill();

  // Blue & Red Columns
  drawTeamColumn(ctx, {
    x: 40,
    y: 146,
    width: 545,
    teamName: room.blueTeamName,
    grade: analysis.verdict.draftGrades.blue,
    side: 'blue',
    picks: room.bluePicks,
    bans: room.blueBans,
    items: analysis.blueCounterItems,
  });

  drawTeamColumn(ctx, {
    x: 615,
    y: 146,
    width: 545,
    teamName: room.redTeamName,
    grade: analysis.verdict.draftGrades.red,
    side: 'red',
    picks: room.redPicks,
    bans: room.redBans,
    items: analysis.redCounterItems,
  });

  // Footer Verdict Headline
  ctx.fillStyle = '#B4BAC6';
  ctx.font = '500 13px sans-serif';
  ctx.fillText(analysis.verdict.headline.slice(0, 115), 40, 648);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `draftarena-${room.code}.png`;
  link.click();
}
