import { jsPDF } from 'jspdf';
import { NOTE_TINTS, PIN_COLORS, THEME_MAP } from '../data/presets';
import type { BoardState, BoardThemeId, DeviceTarget, GoalItem, PinColor } from '../types';
import {
  formatBadgeDate,
  formatDayMonthUpper,
  formatShortMonthYear,
  generateAirportCode,
  PLACEMENT_BOUNDS,
} from './boardLogic';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('blob:') && !src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawDraftingGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  minorColor: string,
  majorColor: string,
  borderColor: string
) {
  const minor = Math.max(24, Math.round(Math.min(width, height) / 36));
  const major = minor * 5;

  ctx.save();
  ctx.strokeStyle = minorColor;
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += minor) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += minor) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  ctx.strokeStyle = majorColor;
  ctx.lineWidth = Math.max(1.5, Math.min(width, height) * 0.0012);
  for (let x = 0; x <= width; x += major) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += major) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Architectural cutting-mat inner border with ruler tick marks
  const inset = Math.round(Math.min(width, height) * 0.032);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = Math.max(2, Math.min(width, height) * 0.002);
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);

  const tick = Math.round(Math.min(width, height) * 0.008);
  ctx.lineWidth = Math.max(1, Math.min(width, height) * 0.001);
  for (let x = inset; x <= width - inset; x += minor) {
    ctx.beginPath();
    ctx.moveTo(x, inset);
    ctx.lineTo(x, inset + tick);
    ctx.moveTo(x, height - inset);
    ctx.lineTo(x, height - inset - tick);
    ctx.stroke();
  }
  for (let y = inset; y <= height - inset; y += minor) {
    ctx.beginPath();
    ctx.moveTo(inset, y);
    ctx.lineTo(inset + tick, y);
    ctx.moveTo(width - inset, y);
    ctx.lineTo(width - inset - tick, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawThemeSurface(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  themeId: BoardThemeId
) {
  ctx.save();
  if (themeId === 'mat_green') {
    const grad = ctx.createLinearGradient(0, 0, width * 0.8, height);
    grad.addColorStop(0, '#3b8a63');
    grad.addColorStop(0.55, '#2d7351');
    grad.addColorStop(1, '#235d41');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    drawDraftingGrid(
      ctx,
      width,
      height,
      'rgba(255,255,255,0.09)',
      'rgba(255,255,255,0.22)',
      'rgba(255,255,255,0.42)'
    );
  } else if (themeId === 'blueprint_blue') {
    const grad = ctx.createLinearGradient(0, 0, width * 0.8, height);
    grad.addColorStop(0, '#2a2a2e');
    grad.addColorStop(0.55, '#1d1d20');
    grad.addColorStop(1, '#131315');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    drawDraftingGrid(
      ctx,
      width,
      height,
      'rgba(255,255,255,0.07)',
      'rgba(255,255,255,0.2)',
      'rgba(255,255,255,0.42)'
    );
  } else if (themeId === 'drafting_white') {
    ctx.fillStyle = '#fafaf8';
    ctx.fillRect(0, 0, width, height);

    drawDraftingGrid(
      ctx,
      width,
      height,
      'rgba(10,10,11,0.055)',
      'rgba(10,10,11,0.13)',
      'rgba(10,10,11,0.26)'
    );
  } else if (themeId === 'terracotta') {
    const grad = ctx.createLinearGradient(0, 0, width * 0.75, height);
    grad.addColorStop(0, '#b35f4a');
    grad.addColorStop(0.55, '#964c3a');
    grad.addColorStop(1, '#73372a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    drawDraftingGrid(
      ctx,
      width,
      height,
      'rgba(255,248,242,0.08)',
      'rgba(255,248,242,0.2)',
      'rgba(255,248,242,0.4)'
    );
  } else if (themeId === 'midnight_grid') {
    const grad = ctx.createLinearGradient(0, 0, width * 0.7, height);
    grad.addColorStop(0, '#161618');
    grad.addColorStop(1, '#09090b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    drawDraftingGrid(
      ctx,
      width,
      height,
      'rgba(255,255,255,0.05)',
      'rgba(255,255,255,0.13)',
      'rgba(255,255,255,0.3)'
    );
  } else if (themeId === 'walnut') {
    const grad = ctx.createLinearGradient(0, 0, width * 0.7, height);
    grad.addColorStop(0, '#986d46');
    grad.addColorStop(0.5, '#7d5837');
    grad.addColorStop(1, '#5e3f25');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const step = Math.max(12, Math.round(Math.min(width, height) / 72));
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const frac = hash - Math.floor(hash);
        if (frac > 0.62) {
          ctx.fillStyle = frac > 0.84 ? 'rgba(225, 185, 130, 0.16)' : 'rgba(38, 20, 8, 0.22)';
          ctx.beginPath();
          ctx.arc(x + frac * step * 0.6, y + (1 - frac) * step * 0.6, Math.max(1.2, step * 0.14), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (themeId === 'linen') {
    const grad = ctx.createLinearGradient(0, 0, width * 0.7, height);
    grad.addColorStop(0, '#eae2d5');
    grad.addColorStop(0.58, '#d8cdbb');
    grad.addColorStop(1, '#c9bba5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const gap = Math.max(5, Math.round(Math.min(width, height) / 180));
    ctx.fillStyle = 'rgba(84, 68, 48, 0.05)';
    for (let y = 0; y < height; y += gap) ctx.fillRect(0, y, width, 1);
    for (let x = 0; x < width; x += gap) ctx.fillRect(x, 0, 1, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width * 0.7, height);
    grad.addColorStop(0, '#5e2b30');
    grad.addColorStop(0.58, '#3d1c1f');
    grad.addColorStop(1, '#261012');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // Gentle depth vignette
  const vig = ctx.createRadialGradient(
    width / 2,
    height * 0.45,
    Math.min(width, height) * 0.28,
    width / 2,
    height * 0.5,
    Math.max(width, height) * 0.8
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawPushpin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, pinColor: PinColor) {
  const baseHex = PIN_COLORS[pinColor]?.css || '#c89b3c';
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.28, y + r * 0.45, r * 0.95, r * 0.72, 0.3, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.1, x, y, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.32, baseHex);
  grad.addColorStop(1, '#111113');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBoardTitle(
  ctx: CanvasRenderingContext2D,
  board: BoardState,
  width: number,
  height: number,
  device: DeviceTarget,
  isDarkTheme: boolean
) {
  const title = board.title.trim();
  if (!board.showTitle || !title) return;

  const cx = width / 2;
  const cy = device === 'mobile' ? height * 0.235 : height * 0.21;
  const baseSize = device === 'mobile' ? Math.round(width * 0.044) : Math.round(height * 0.035);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (board.titleStyle === 'plate') {
    const upper = title.toUpperCase();
    ctx.font = `700 ${Math.round(baseSize * 0.72)}px "JetBrains Mono", monospace`;
    const metrics = ctx.measureText(upper);
    const padX = baseSize * 0.95;
    const padY = baseSize * 0.42;
    const boxW = metrics.width + padX * 2;
    const boxH = baseSize * 0.8 + padY * 2;

    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = baseSize * 0.5;
    ctx.shadowOffsetY = baseSize * 0.15;
    drawRoundedRect(ctx, cx - boxW / 2, cy - boxH / 2, boxW, boxH, baseSize * 0.22);
    ctx.fillStyle = isDarkTheme ? '#f6f3ec' : '#141518';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = isDarkTheme ? '#141518' : '#f6f3ec';
    ctx.fillText(upper, cx, cy + 1);

    ctx.fillStyle = '#c89b3c';
    ctx.beginPath();
    ctx.arc(cx - boxW / 2 + baseSize * 0.36, cy, Math.max(2.5, baseSize * 0.09), 0, Math.PI * 2);
    ctx.arc(cx + boxW / 2 - baseSize * 0.36, cy, Math.max(2.5, baseSize * 0.09), 0, Math.PI * 2);
    ctx.fill();
  } else if (board.titleStyle === 'bold') {
    ctx.font = `800 ${Math.round(baseSize * 1.15)}px "Bricolage Grotesque", sans-serif`;
    ctx.fillStyle = isDarkTheme ? 'rgba(255,255,255,0.92)' : 'rgba(17,17,19,0.88)';
    ctx.fillText(title, cx, cy);
  } else {
    ctx.font = `600 ${Math.round(baseSize * 0.72)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = isDarkTheme ? 'rgba(255,255,255,0.8)' : 'rgba(17,17,19,0.72)';
    const spaced = title.toUpperCase().split('').join(' ');
    ctx.fillText(spaced, cx, cy);
  }
  ctx.restore();
}

function drawGoalCard(
  ctx: CanvasRenderingContext2D,
  goal: GoalItem,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  unit: number,
  rotationDeg: number,
  scale: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.scale(scale, scale);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
  ctx.shadowBlur = unit * 0.14;
  ctx.shadowOffsetY = unit * 0.07;

  let pinY = -unit * 0.44;

  if (goal.style === 'boarding') {
    const w = unit * 1.16;
    const h = unit * 0.62;
    pinY = -h / 2 + unit * 0.05;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, unit * 0.045);
    ctx.fillStyle = '#fbfaf6';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    drawRoundedRect(ctx, -w / 2, -h / 2, w, unit * 0.135, unit * 0.045);
    ctx.fillStyle = '#18181b';
    ctx.fill();
    ctx.fillRect(-w / 2, -h / 2 + unit * 0.07, w, unit * 0.065);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f4f5';
    ctx.font = `600 ${Math.round(unit * 0.052)}px "JetBrains Mono", monospace`;
    ctx.fillText('BOARDING PASS', -w / 2 + unit * 0.07, -h / 2 + unit * 0.085);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e5b85c';
    ctx.fillText(generateAirportCode(goal.title), w / 2 - unit * 0.07, -h / 2 + unit * 0.085);

    if (img) {
      const thumb = unit * 0.3;
      ctx.save();
      drawRoundedRect(ctx, -w / 2 + unit * 0.065, -h / 2 + unit * 0.21, thumb, thumb, unit * 0.025);
      ctx.clip();
      drawImageCover(ctx, img, -w / 2 + unit * 0.065, -h / 2 + unit * 0.21, thumb, thumb);
      ctx.restore();
    }

    const tx = img ? -w / 2 + unit * 0.42 : -w / 2 + unit * 0.07;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111113';
    ctx.font = `800 ${Math.round(unit * 0.11)}px "Bricolage Grotesque", sans-serif`;
    ctx.fillText(goal.title.toUpperCase().slice(0, 12), tx, -h / 2 + unit * 0.33);
    ctx.fillStyle = '#52525b';
    ctx.font = `600 ${Math.round(unit * 0.052)}px "JetBrains Mono", monospace`;
    ctx.fillText(formatBadgeDate(goal.date), tx, -h / 2 + unit * 0.44);
  } else if (goal.style === 'poster' && img) {
    const w = unit * 0.94;
    const h = unit * 1.02;
    pinY = -h / 2 + unit * 0.065;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, unit * 0.03);
    ctx.fillStyle = '#111113';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.save();
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, unit * 0.03);
    ctx.clip();
    drawImageCover(ctx, img, -w / 2, -h / 2, w, h);
    const scrim = ctx.createLinearGradient(0, 0, 0, h / 2);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(1, 'rgba(0,0,0,0.84)');
    ctx.fillStyle = scrim;
    ctx.fillRect(-w / 2, 0, w, h / 2);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(unit * 0.095)}px "Bricolage Grotesque", sans-serif`;
    ctx.fillText(goal.title.slice(0, 16), -w / 2 + unit * 0.07, h / 2 - unit * 0.14);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = `500 ${Math.round(unit * 0.05)}px "JetBrains Mono", monospace`;
    ctx.fillText(formatShortMonthYear(goal.date).toUpperCase(), -w / 2 + unit * 0.07, h / 2 - unit * 0.06);
  } else if (goal.style === 'bib') {
    const w = unit * 0.96;
    const h = unit * 0.78;
    pinY = -h / 2 + unit * 0.06;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, unit * 0.025);
    ctx.fillStyle = '#fbfaf6';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    const bannerH = h * 0.42;
    ctx.save();
    drawRoundedRect(ctx, -w / 2, -h / 2, w, bannerH, unit * 0.025);
    ctx.clip();
    if (img) {
      drawImageCover(ctx, img, -w / 2, -h / 2, w, bannerH);
      ctx.fillStyle = 'rgba(17,17,19,0.42)';
      ctx.fillRect(-w / 2, -h / 2, w, bannerH);
    } else {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-w / 2, -h / 2, w, bannerH);
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(unit * 0.078)}px "Bricolage Grotesque", sans-serif`;
    ctx.fillText(goal.title.toUpperCase().slice(0, 14), 0, -h / 2 + bannerH * 0.62);

    const { day, month } = formatDayMonthUpper(goal.date);
    ctx.fillStyle = '#111113';
    ctx.font = `800 ${Math.round(unit * 0.22)}px "Bricolage Grotesque", sans-serif`;
    ctx.fillText(`${day} ${month}`, 0, h / 2 - unit * 0.17);

    if (goal.subtitle) {
      ctx.fillStyle = '#52525b';
      ctx.font = `600 ${Math.round(unit * 0.052)}px "JetBrains Mono", monospace`;
      ctx.fillText(goal.subtitle.toUpperCase().slice(0, 20), 0, h / 2 - unit * 0.065);
    }
  } else if (goal.style === 'plaque') {
    const w = unit * 1.06;
    const h = unit * 0.64;
    pinY = -h / 2 + unit * 0.055;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, unit * 0.03);
    ctx.fillStyle = '#f2efe6';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(20, 20, 22, 0.25)';
    ctx.lineWidth = Math.max(1.5, unit * 0.01);
    drawRoundedRect(ctx, -w / 2 + unit * 0.04, -h / 2 + unit * 0.04, w - unit * 0.08, h - unit * 0.08, unit * 0.02);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#52525b';
    ctx.font = `600 ${Math.round(unit * 0.05)}px "JetBrains Mono", monospace`;
    ctx.fillText(goal.title.toUpperCase().slice(0, 18), -w / 2 + unit * 0.09, -h / 2 + unit * 0.18);

    ctx.fillStyle = '#111113';
    ctx.font = `800 ${Math.round(unit * 0.19)}px "Bricolage Grotesque", sans-serif`;
    ctx.fillText((goal.metric || formatShortMonthYear(goal.date)).slice(0, 12), -w / 2 + unit * 0.09, -h / 2 + unit * 0.39);

    ctx.fillStyle = '#71717a';
    ctx.font = `500 ${Math.round(unit * 0.05)}px "JetBrains Mono", monospace`;
    ctx.fillText((goal.subtitle || formatBadgeDate(goal.date)).toUpperCase().slice(0, 22), -w / 2 + unit * 0.09, h / 2 - unit * 0.095);
  } else if (goal.style === 'note') {
    const tint = NOTE_TINTS[goal.noteTint] || NOTE_TINTS.cream;
    const w = unit * 0.9;
    const h = unit * 0.78;
    pinY = -h / 2 + unit * 0.06;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, unit * 0.02);
    ctx.fillStyle = tint.bg;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.textAlign = 'center';
    ctx.fillStyle = tint.ink;
    ctx.font = `700 ${Math.round(unit * 0.155)}px "Caveat", cursive`;
    ctx.fillText(goal.title.slice(0, 16), 0, -unit * 0.05);

    if (goal.subtitle) {
      ctx.font = `600 ${Math.round(unit * 0.088)}px "Caveat", cursive`;
      ctx.fillText(goal.subtitle.slice(0, 22), 0, unit * 0.1);
    }

    ctx.strokeStyle = tint.rule;
    ctx.lineWidth = Math.max(1.5, unit * 0.009);
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, unit * 0.2);
    ctx.lineTo(w * 0.3, unit * 0.2);
    ctx.stroke();

    ctx.fillStyle = tint.ink;
    ctx.font = `600 ${Math.round(unit * 0.05)}px "JetBrains Mono", monospace`;
    ctx.fillText(formatShortMonthYear(goal.date).toUpperCase(), 0, h / 2 - unit * 0.085);
  } else {
    const w = unit * 0.92;
    const h = unit * 1.04;
    pinY = -h / 2 + unit * 0.055;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, unit * 0.02);
    ctx.fillStyle = '#fbfaf6';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    const pad = unit * 0.055;
    const photoH = h * 0.72;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-w / 2 + pad, -h / 2 + pad, w - pad * 2, photoH - pad);
    ctx.clip();
    if (img) {
      drawImageCover(ctx, img, -w / 2 + pad, -h / 2 + pad, w - pad * 2, photoH - pad);
    } else {
      ctx.fillStyle = '#e4e4e7';
      ctx.fillRect(-w / 2 + pad, -h / 2 + pad, w - pad * 2, photoH - pad);
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#18181b';
    ctx.font = `700 ${Math.round(unit * 0.125)}px "Caveat", cursive`;
    ctx.fillText(goal.title.slice(0, 18), 0, h / 2 - unit * 0.155);
    ctx.fillStyle = '#52525b';
    ctx.font = `600 ${Math.round(unit * 0.048)}px "JetBrains Mono", monospace`;
    ctx.fillText(formatShortMonthYear(goal.date).toUpperCase(), 0, h / 2 - unit * 0.068);
  }

  drawPushpin(ctx, 0, pinY, unit * 0.062, goal.pinColor);

  if (goal.reached) {
    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.arc(unit * 0.36, -unit * 0.32, unit * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, unit * 0.016);
    ctx.beginPath();
    ctx.moveTo(unit * 0.325, -unit * 0.32);
    ctx.lineTo(unit * 0.35, -unit * 0.292);
    ctx.lineTo(unit * 0.398, -unit * 0.345);
    ctx.stroke();
  }

  ctx.restore();
}

// Always full-HD, ZERO watermark
export async function renderBoardCanvas(
  board: BoardState,
  device: DeviceTarget
): Promise<HTMLCanvasElement> {
  const width = device === 'mobile' ? 1206 : 2560;
  const height = device === 'mobile' ? 2622 : 1440;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas');

  const theme = THEME_MAP[board.theme];
  drawThemeSurface(ctx, width, height, board.theme);
  drawBoardTitle(ctx, board, width, height, device, theme.isDark);

  const uniqueUrls = Array.from(
    new Set(board.goals.map((g) => g.imageUrl).filter((u): u is string => Boolean(u)))
  );
  const loadedEntries = await Promise.all(
    uniqueUrls.map(async (url) => [url, await loadImage(url)] as const)
  );
  const imgMap = new Map<string, HTMLImageElement | null>(loadedEntries);

  const unit =
    device === 'mobile'
      ? width * (board.goals.length > 6 ? 0.345 : 0.38)
      : height * (board.goals.length > 6 ? 0.285 : 0.315);
  const bounds = PLACEMENT_BOUNDS[device];
  const sorted = [...board.goals].sort((a, b) => a[device].zIndex - b[device].zIndex);
  for (const goal of sorted) {
    const pos = goal[device];
    const safeX = Math.min(bounds.maxX, Math.max(bounds.minX, pos.x));
    const safeY = Math.min(bounds.maxY, Math.max(bounds.minY, pos.y));
    drawGoalCard(
      ctx,
      goal,
      goal.imageUrl ? imgMap.get(goal.imageUrl) || null : null,
      (safeX / 100) * width,
      (safeY / 100) * height,
      unit,
      pos.rotation,
      pos.scale
    );
  }

  return canvas;
}

function boardSlug(title: string): string {
  return (
    (title || 'arcboard')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'arcboard'
  );
}

export async function downloadWallpaper(
  board: BoardState,
  device: DeviceTarget
): Promise<string> {
  const canvas = await renderBoardCanvas(board, device);
  const slug = boardSlug(board.title);
  const suffix = device === 'mobile' ? '1206x2622' : '2560x1440';
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${slug}-${suffix}.png`;
  link.click();
  return link.download;
}

export type ShareGraphicFormat = 'ig_story' | 'x_post' | 'x_carousel_1' | 'x_carousel_2';

export async function renderShareGraphic(
  board: BoardState,
  format: ShareGraphicFormat
): Promise<HTMLCanvasElement> {
  const width = format === 'ig_story' ? 1080 : 1200;
  const height = format === 'ig_story' ? 1920 : 675;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize share canvas');

  const theme = THEME_MAP[board.theme];
  drawThemeSurface(ctx, width, height, board.theme);
  ctx.fillStyle = theme.isDark ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 0, width, height);

  const textPrimary = theme.isDark ? '#fafafa' : '#111113';
  const textMuted = theme.isDark ? 'rgba(244,244,245,0.72)' : '#52525b';
  const borderLine = theme.isDark ? 'rgba(255,255,255,0.2)' : 'rgba(10,10,11,0.16)';

  if (format === 'ig_story') {
    // Single clean phone board only (no dual laptop+phone crowding)
    const mobileCanvas = await renderBoardCanvas(board, 'mobile');
    ctx.textAlign = 'center';
    ctx.fillStyle = textPrimary;
    ctx.font = '800 58px "Bricolage Grotesque", sans-serif';
    ctx.fillText(board.title || 'ArcBoard', width / 2, 165);
    ctx.fillStyle = textMuted;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('PHONE WALLPAPER · ARCBOARD', width / 2, 214);

    const pw = 684;
    const ph = Math.round(pw * (2622 / 1206));
    const px = Math.round((width - pw) / 2);
    const py = 278;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.34)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 20;
    drawRoundedRect(ctx, px - 12, py - 12, pw + 24, ph + 24, 62);
    ctx.fillStyle = '#09090b';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, px, py, pw, ph, 52);
    ctx.clip();
    ctx.drawImage(mobileCanvas, px, py, pw, ph);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = textMuted;
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillText('arcboard.archid.tech', width / 2, 1848);
  } else if (format === 'x_carousel_2') {
    // Carousel slide 2: Phone lock screen edition
    const mobileCanvas = await renderBoardCanvas(board, 'mobile');
    ctx.textAlign = 'left';
    ctx.fillStyle = textMuted;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('02 / 02 · PHONE LOCK SCREEN', 72, 198);

    ctx.fillStyle = textPrimary;
    ctx.font = '800 58px "Bricolage Grotesque", sans-serif';
    ctx.fillText(board.title || 'ArcBoard', 72, 272);

    ctx.fillStyle = textMuted;
    ctx.font = '500 24px "DM Sans", sans-serif';
    ctx.fillText('1206 × 2622 HD wallpaper.', 72, 326);
    ctx.fillText('Every goal pinned below the clock.', 72, 362);

    ctx.fillStyle = textMuted;
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText('arcboard.archid.tech', 72, 594);

    const pw = 258;
    const ph = Math.round(pw * (2622 / 1206));
    const px = 824;
    const py = Math.round((height - ph) / 2);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.34)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    drawRoundedRect(ctx, px - 8, py - 8, pw + 16, ph + 16, 36);
    ctx.fillStyle = '#09090b';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, px, py, pw, ph, 30);
    ctx.clip();
    ctx.drawImage(mobileCanvas, px, py, pw, ph);
    ctx.restore();
  } else {
    // x_post & x_carousel_1: single clean Laptop HD widescreen board
    const laptopCanvas = await renderBoardCanvas(board, 'laptop');
    const isCarousel = format === 'x_carousel_1';

    ctx.textAlign = 'left';
    ctx.fillStyle = textPrimary;
    ctx.font = '800 38px "Bricolage Grotesque", sans-serif';
    ctx.fillText(board.title || 'ArcBoard', 60, 74);

    ctx.textAlign = 'right';
    ctx.fillStyle = textMuted;
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(
      isCarousel ? '01 / 02 · SWIPE FOR PHONE →' : 'LAPTOP HD · ARCBOARD',
      width - 60,
      68
    );

    const lw = 896;
    const lh = Math.round(lw * (9 / 16));
    const lx = Math.round((width - lw) / 2);
    const ly = 104;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 16;
    drawRoundedRect(ctx, lx - 6, ly - 6, lw + 12, lh + 12, 20);
    ctx.fillStyle = '#09090b';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, lx, ly, lw, lh, 14);
    ctx.clip();
    ctx.drawImage(laptopCanvas, lx, ly, lw, lh);
    ctx.restore();

    ctx.strokeStyle = borderLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(60, 628);
    ctx.lineTo(width - 60, 628);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = textMuted;
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText('2560 × 1440 · arcboard.archid.tech', 60, 654);
    if (isCarousel) {
      ctx.textAlign = 'right';
      ctx.fillStyle = textPrimary;
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText('Swipe left →', width - 60, 654);
    }
  }

  return canvas;
}

export async function downloadShareGraphic(
  board: BoardState,
  format: ShareGraphicFormat
): Promise<string> {
  const canvas = await renderShareGraphic(board, format);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${boardSlug(board.title)}-${format}.png`;
  link.click();
  return link.download;
}

function getThemeBgHex(themeId: BoardThemeId): string {
  switch (themeId) {
    case 'mat_green': return '#2d7351';
    case 'blueprint_blue': return '#1d1d20';
    case 'midnight_grid': return '#0e0e10';
    case 'terracotta': return '#964c3a';
    case 'walnut': return '#7d5837';
    case 'linen': return '#dfd6c7';
    case 'oxblood': return '#3d1c1f';
    default: return '#fafaf8';
  }
}

// Color-print ready PDF export (Landscape A4 by default for wall pinning)
export async function downloadBoardPdf(
  board: BoardState,
  orientation: 'landscape' | 'portrait' = 'landscape'
): Promise<string> {
  const device: DeviceTarget = orientation === 'landscape' ? 'laptop' : 'mobile';
  const canvas = await renderBoardCanvas(board, device);
  const imgData = canvas.toDataURL('image/png', 1.0);

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  // Fill entire page with matching theme tone for seamless color printing
  const bg = getThemeBgHex(board.theme);
  pdf.setFillColor(bg);
  pdf.rect(0, 0, pageW, pageH, 'F');

  const imgRatio = canvas.width / canvas.height;
  const pageRatio = pageW / pageH;
  const margin = 8;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;

  let drawW = maxW;
  let drawH = maxW / imgRatio;
  if (drawH > maxH || imgRatio < pageRatio) {
    drawH = maxH;
    drawW = maxH * imgRatio;
  }

  const offsetX = (pageW - drawW) / 2;
  const offsetY = (pageH - drawH) / 2;

  pdf.addImage(imgData, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');

  const filename = `${boardSlug(board.title)}-print-${orientation}.pdf`;
  pdf.save(filename);
  return filename;
}
