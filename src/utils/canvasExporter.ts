import { jsPDF } from 'jspdf';
import { NOTE_TINTS, PIN_COLORS, SCRAPBOOK_THEME_MAP, THEME_MAP } from '../data/presets';
import type { BoardState, BoardThemeId, DeviceTarget, GoalItem, PinColor } from '../types';
import {
  formatBadgeDate,
  formatDayMonthUpper,
  formatShortMonthYear,
  generateAirportCode,
  PLACEMENT_BOUNDS,
} from './boardLogic';
import {
  computeGalleryFrameLayout,
  computeMoodWallLayout,
  computeScrapbookLayout,
  getMoodTilePalette,
  resolveTileKind,
} from './collageLayout';
import { generateCutoutStickerDataUrl } from './cutout';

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

  const customPos = board.titlePosition?.[device];
  const cx = customPos ? (customPos.x / 100) * width : width / 2;
  const cy = customPos
    ? (customPos.y / 100) * height
    : device === 'mobile'
    ? height * 0.25
    : height * 0.275;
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

  if (goal.style === 'cutout') {
    const maxW = unit * 1.06;
    const maxH = unit * 1.06;
    if (img) {
      const ratio = img.width / Math.max(1, img.height);
      let dw = maxW;
      let dh = maxW / ratio;
      if (dh > maxH) {
        dh = maxH;
        dw = maxH * ratio;
      }
      ctx.shadowColor = 'rgba(0, 0, 0, 0.30)';
      ctx.shadowBlur = unit * 0.14;
      ctx.shadowOffsetY = unit * 0.06;
      if (img.src.startsWith('data:image/png')) {
        ctx.drawImage(img, -dw / 2, -dh / 2 - unit * 0.05, dw, dh);
      } else {
        const bw = unit * 0.92;
        const bh = unit * 0.88;
        const pad = unit * 0.05;
        drawRoundedRect(ctx, -bw / 2 - pad, -bh / 2 - pad - unit * 0.05, bw + pad * 2, bh + pad * 2, unit * 0.16);
        ctx.fillStyle = '#fcfbf8';
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.save();
        drawRoundedRect(ctx, -bw / 2, -bh / 2 - unit * 0.05, bw, bh, unit * 0.12);
        ctx.clip();
        drawImageCover(ctx, img, -bw / 2, -bh / 2 - unit * 0.05, bw, bh);
        ctx.restore();
      }
      ctx.shadowColor = 'transparent';
    } else {
      const w = unit * 0.9;
      const h = unit * 0.72;
      drawRoundedRect(ctx, -w / 2, -h / 2 - unit * 0.05, w, h, unit * 0.14);
      ctx.fillStyle = '#fcfbf8';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#18181b';
      ctx.font = `800 ${Math.round(unit * 0.11)}px "Bricolage Grotesque", sans-serif`;
      ctx.fillText(goal.title.slice(0, 14), 0, -unit * 0.05);
    }

    // Die-cut label pill at bottom of sticker
    const labelText = goal.title.toUpperCase().slice(0, 16);
    const dateText = formatShortMonthYear(goal.date).toUpperCase();
    ctx.font = `800 ${Math.round(unit * 0.082)}px "Bricolage Grotesque", sans-serif`;
    const lw = Math.min(unit * 1.08, Math.max(unit * 0.56, ctx.measureText(labelText).width + unit * 0.2));
    const lh = unit * 0.22;
    const ly = unit * 0.36;

    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = unit * 0.06;
    drawRoundedRect(ctx, -lw / 2, ly - lh / 2, lw, lh, unit * 0.045);
    ctx.fillStyle = '#fcfbf8';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    drawRoundedRect(
      ctx,
      -lw / 2 + unit * 0.022,
      ly - lh / 2 + unit * 0.022,
      lw - unit * 0.044,
      lh - unit * 0.044,
      unit * 0.03
    );
    ctx.fillStyle = '#111113';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(labelText, 0, ly - unit * 0.028, lw - unit * 0.12);
    ctx.fillStyle = '#d4d4d8';
    ctx.font = `600 ${Math.round(unit * 0.044)}px "JetBrains Mono", monospace`;
    ctx.fillText(dateText, 0, ly + unit * 0.052, lw - unit * 0.12);

    if (goal.reached) {
      drawReachedStamp(ctx, unit * 0.3, -unit * 0.38, Math.max(10, unit * 0.068));
    }
    ctx.restore();
    return;
  }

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
    const maxTextW = w / 2 - unit * 0.065 - tx;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111113';
    ctx.font = `800 ${Math.round(unit * (goal.title.length > 10 ? 0.092 : 0.105))}px "Bricolage Grotesque", sans-serif`;
    ctx.fillText(goal.title.toUpperCase().slice(0, 14), tx, -h / 2 + unit * 0.33, maxTextW);
    ctx.fillStyle = '#52525b';
    ctx.font = `600 ${Math.round(unit * 0.052)}px "JetBrains Mono", monospace`;
    ctx.fillText(formatBadgeDate(goal.date), tx, -h / 2 + unit * 0.44, maxTextW);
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
    drawReachedStamp(ctx, unit * 0.25, -unit * 0.34, Math.max(10, unit * 0.068));
  }

  ctx.restore();
}

function drawReachedStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fontSize: number,
  stampInk = '#065f46'
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.font = `800 ${Math.round(fontSize)}px "JetBrains Mono", monospace`;
  const text = 'REACHED';
  const tw = ctx.measureText(text).width;
  const padX = fontSize * 0.52;
  const padY = fontSize * 0.28;
  const bw = tw + padX * 2;
  const bh = fontSize + padY * 2;

  ctx.fillStyle = 'rgba(250, 248, 242, 0.94)';
  drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 4);
  ctx.fill();
  ctx.strokeStyle = stampInk;
  ctx.lineWidth = Math.max(1.5, fontSize * 0.14);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = stampInk;
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
  align: CanvasTextAlign = 'center'
) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return;
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const startY = cy - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, cx, startY + i * lineHeight, maxWidth);
  });
}

function drawTornPolygon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number
) {
  const steps = 10;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 1; i <= steps; i += 1) {
    const px = x + (w * i) / steps;
    const py = y + Math.sin(seed + i * 3.1) * Math.min(6, h * 0.015);
    ctx.lineTo(px, py);
  }
  for (let i = 1; i <= steps; i += 1) {
    const px = x + w + Math.sin(seed + 11 + i * 2.7) * Math.min(6, w * 0.015);
    const py = y + (h * i) / steps;
    ctx.lineTo(px, py);
  }
  for (let i = steps - 1; i >= 0; i -= 1) {
    const px = x + (w * i) / steps;
    const py = y + h + Math.cos(seed + 23 + i * 3.4) * Math.min(6, h * 0.015);
    ctx.lineTo(px, py);
  }
  for (let i = steps - 1; i >= 0; i -= 1) {
    const px = x + Math.cos(seed + 37 + i * 2.9) * Math.min(6, w * 0.015);
    const py = y + (h * i) / steps;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
}

const WORD_SWATCHES = ['#f5f0e6', '#ebe4d6', '#e6e9e3', '#efe5dc', '#e9e7e2'];
const SCRAPBOOK_CARDS = ['#f7f3ea', '#ede7db', '#e6e9e2', '#f1e7e1', '#e8e4ec'];

function drawGalleryFrameBoard(
  ctx: CanvasRenderingContext2D,
  board: BoardState,
  imgMap: Map<string, HTMLImageElement | null>,
  width: number,
  height: number,
  device: DeviceTarget
) {
  // Warm plaster gallery wall background
  const wallGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.36,
    width * 0.08,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  wallGrad.addColorStop(0, '#f4efe6');
  wallGrad.addColorStop(0.65, '#e8e0d3');
  wallGrad.addColorStop(1, '#d8cebd');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height);

  const { frame, centerpiece, tiles } = computeGalleryFrameLayout(board.goals.length, device, 'lock');
  const fx = frame.x * width;
  const fy = frame.y * height;
  const fw = frame.w * width;
  const fh = frame.h * height;
  const framePad = device === 'mobile' ? Math.round(width * 0.022) : Math.round(height * 0.024);

  // Outer frame shadow & matte black frame
  ctx.save();
  ctx.shadowColor = 'rgba(20,16,12,0.38)';
  ctx.shadowBlur = device === 'mobile' ? 42 : 48;
  ctx.shadowOffsetY = device === 'mobile' ? 18 : 20;
  ctx.fillStyle = '#141210';
  ctx.fillRect(fx - framePad, fy - framePad, fw + framePad * 2, fh + framePad * 2);
  ctx.restore();

  ctx.fillStyle = '#141210';
  ctx.fillRect(fx, fy, fw, fh);

  // Collage tiles
  for (const tile of tiles) {
    const goal = board.goals[tile.goalIndex];
    if (!goal) continue;
    const x = tile.x * width;
    const y = tile.y * height;
    const w = tile.w * width;
    const h = tile.h * height;
    const kind = resolveTileKind(goal, tile.goalIndex);
    const img = goal.imageUrl ? imgMap.get(goal.imageUrl) || null : null;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    if (kind === 'photo' && img) {
      drawImageCover(ctx, img, x, y, w, h);
      ctx.fillStyle = 'rgba(32, 22, 12, 0.08)';
      ctx.fillRect(x, y, w, h);
      const scrim = ctx.createLinearGradient(0, y + h * 0.55, 0, y + h);
      scrim.addColorStop(0, 'rgba(0,0,0,0)');
      scrim.addColorStop(1, 'rgba(0,0,0,0.62)');
      ctx.fillStyle = scrim;
      ctx.fillRect(x, y + h * 0.55, w, h * 0.45);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = 'rgba(255,252,246,0.96)';
      ctx.font = `italic 500 ${Math.max(18, Math.round(Math.min(w, h) * 0.14))}px "Playfair Display", Georgia, serif`;
      ctx.fillText(goal.title.slice(0, 20), x + w * 0.07, y + h * 0.93, w * 0.86);
    } else {
      ctx.fillStyle = WORD_SWATCHES[tile.goalIndex % WORD_SWATCHES.length];
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#231f1b';
      const fontSize = Math.max(
        18,
        Math.round(Math.min(w, h) * (kind === 'quote' ? 0.125 : 0.185))
      );
      ctx.font = `italic 500 ${fontSize}px "Playfair Display", Georgia, serif`;
      drawWrappedText(ctx, goal.title, x + w / 2, y + h / 2, w * 0.82, fontSize * 1.18, 3);
    }

    if (goal.reached) {
      drawReachedStamp(ctx, x + w * 0.74, y + h * 0.16, Math.max(13, Math.min(w, h) * 0.08));
    }
    ctx.restore();
  }

  // Centerpiece cream italic serif year card
  const cx = centerpiece.x * width;
  const cy = centerpiece.y * height;
  const cw = centerpiece.w * width;
  const ch = centerpiece.h * height;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#f6f1e6';
  ctx.fillRect(cx, cy, cw, ch);
  ctx.restore();

  const yearText = (board.year || '2027').trim().slice(0, 8);
  const yearSize = Math.round(Math.min(cw * 0.36, ch * 0.44));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1d1a16';
  ctx.font = `italic 500 ${yearSize}px "Playfair Display", Georgia, serif`;
  const hasTitle = board.showTitle && board.title.trim().length > 0;
  ctx.fillText(yearText, cx + cw / 2, cy + ch / 2 - (hasTitle ? yearSize * 0.16 : 0), cw * 0.88);
  if (hasTitle) {
    ctx.fillStyle = '#5e554a';
    ctx.font = `600 ${Math.max(16, Math.round(yearSize * 0.22))}px "JetBrains Mono", monospace`;
    ctx.fillText(
      board.title.trim().toUpperCase().slice(0, 22),
      cx + cw / 2,
      cy + ch / 2 + yearSize * 0.42,
      cw * 0.86
    );
  }
}

function drawMoodWallBoard(
  ctx: CanvasRenderingContext2D,
  board: BoardState,
  imgMap: Map<string, HTMLImageElement | null>,
  width: number,
  height: number,
  device: DeviceTarget
) {
  ctx.fillStyle = '#121110';
  ctx.fillRect(0, 0, width, height);

  const { tiles } = computeMoodWallLayout(board.goals.length, device, 'lock');
  for (const tile of tiles) {
    const goal = board.goals[tile.goalIndex];
    if (!goal) continue;
    const x = tile.x * width;
    const y = tile.y * height;
    const w = tile.w * width;
    const h = tile.h * height;
    const kind = resolveTileKind(goal, tile.goalIndex);
    const palette = getMoodTilePalette(tile.goalIndex);
    const img = goal.imageUrl ? imgMap.get(goal.imageUrl) || null : null;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = palette.bg;
    ctx.fillRect(x, y, w, h);

    if (kind === 'photo' && img) {
      drawImageCover(ctx, img, x, y, w, h);
      const scrim = ctx.createLinearGradient(0, y + h * 0.5, 0, y + h);
      scrim.addColorStop(0, 'rgba(0,0,0,0)');
      scrim.addColorStop(1, 'rgba(0,0,0,0.78)');
      ctx.fillStyle = scrim;
      ctx.fillRect(x, y + h * 0.5, w, h * 0.5);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(20, Math.round(Math.min(w, h) * 0.14))}px "Bricolage Grotesque", sans-serif`;
      ctx.fillText(goal.title.slice(0, 22), x + w * 0.07, y + h * 0.92, w * 0.86);
    } else if (kind === 'word') {
      ctx.fillStyle = palette.ink;
      const fs = Math.max(24, Math.round(Math.min(w, h) * 0.22));
      ctx.font = `800 ${fs}px "Bricolage Grotesque", sans-serif`;
      drawWrappedText(ctx, goal.title.toUpperCase(), x + w / 2, y + h / 2, w * 0.84, fs * 0.98, 2);
    } else {
      ctx.fillStyle = palette.ink;
      const fs = Math.max(18, Math.round(Math.min(w, h) * 0.12));
      ctx.font = `italic 500 ${fs}px "Playfair Display", Georgia, serif`;
      drawWrappedText(ctx, `\u201C${goal.title}\u201D`, x + w * 0.1, y + h * 0.44, w * 0.8, fs * 1.24, 4, 'left');
      if (goal.subtitle) {
        ctx.fillStyle = palette.muted;
        ctx.textAlign = 'left';
        ctx.font = `600 ${Math.max(13, Math.round(fs * 0.56))}px "JetBrains Mono", monospace`;
        ctx.fillText(goal.subtitle.toUpperCase().slice(0, 28), x + w * 0.1, y + h * 0.86, w * 0.8);
      }
    }

    if (goal.reached) {
      drawReachedStamp(ctx, x + w * 0.74, y + h * 0.14, Math.max(13, Math.min(w, h) * 0.08));
    }
    ctx.restore();
  }
}

function drawScrapbookBoard(
  ctx: CanvasRenderingContext2D,
  board: BoardState,
  imgMap: Map<string, HTMLImageElement | null>,
  cutoutMap: Map<string, HTMLImageElement | null>,
  width: number,
  height: number,
  device: DeviceTarget
) {
  const sb = SCRAPBOOK_THEME_MAP[board.scrapbookTheme || 'vintage_linen'];
  const isFilm = sb.id === 'film_contact';
  const isAirMail = sb.id === 'air_mail';
  const isZine = sb.id === 'midnight_zine';

  // Theme-matched craft paper background with subtle grain
  ctx.fillStyle = sb.paperBg;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = sb.paperGrain;
  const step = Math.max(16, Math.round(Math.min(width, height) / 70));
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const h = Math.sin(x * 12.9 + y * 78.2) * 43758.5;
      if (h - Math.floor(h) > 0.72) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  // Decorative film sprocket holes for Film Contact theme
  if (isFilm) {
    const holeCount = device === 'mobile' ? 11 : 8;
    const hw = Math.round(width * 0.016);
    const hh = Math.round(height * 0.024);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < holeCount; i++) {
      const hy = ((i + 0.5) / holeCount) * height - hh / 2;
      drawRoundedRect(ctx, width * 0.016, hy, hw, hh, 4);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, width - width * 0.016 - hw, hy, hw, hh, 4);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Air Mail diagonal red/blue stripes along top and bottom borders
  if (isAirMail) {
    const stripeH = Math.round(Math.min(width, height) * 0.014);
    const stripeW = stripeH * 2;
    const drawEdgeStripes = (yPos: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, yPos, width, stripeH);
      ctx.clip();
      for (let x = -stripeH; x < width + stripeW; x += stripeW * 2) {
        ctx.fillStyle = 'rgba(185, 58, 50, 0.28)';
        ctx.beginPath();
        ctx.moveTo(x, yPos + stripeH);
        ctx.lineTo(x + stripeH, yPos);
        ctx.lineTo(x + stripeH + stripeW * 0.5, yPos);
        ctx.lineTo(x + stripeW * 0.5, yPos + stripeH);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(36, 74, 122, 0.28)';
        ctx.beginPath();
        ctx.moveTo(x + stripeW, yPos + stripeH);
        ctx.lineTo(x + stripeW + stripeH, yPos);
        ctx.lineTo(x + stripeW + stripeH + stripeW * 0.5, yPos);
        ctx.lineTo(x + stripeW + stripeW * 0.5, yPos + stripeH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };
    drawEdgeStripes(0);
    drawEdgeStripes(height - stripeH);
  }

  // Passport Navy & Night Train gold double-hairline frame
  if (sb.id === 'passport_navy' || sb.id === 'night_train') {
    const pad1 = Math.round(Math.min(width, height) * 0.026);
    const pad2 = Math.round(Math.min(width, height) * 0.038);
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 164, 65, 0.38)';
    ctx.lineWidth = Math.max(2, Math.round(Math.min(width, height) * 0.002));
    drawRoundedRect(ctx, pad1, pad1, width - pad1 * 2, height - pad1 * 2, 10);
    ctx.stroke();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = 'rgba(217, 164, 65, 0.24)';
    ctx.strokeRect(pad2, pad2, width - pad2 * 2, height - pad2 * 2);
    ctx.restore();
  } else if (sb.id === 'tokyo_transit') {
    const padX = Math.round(width * 0.04);
    const padY = Math.round(height * 0.028);
    ctx.save();
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.38)';
    ctx.lineWidth = Math.max(3, Math.round(Math.min(width, height) * 0.0025));
    ctx.beginPath();
    ctx.moveTo(padX, padY);
    ctx.lineTo(width - padX, padY);
    ctx.stroke();
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = Math.max(2, Math.round(Math.min(width, height) * 0.0018));
    ctx.beginPath();
    ctx.moveTo(padX, height - padY);
    ctx.lineTo(width - padX, height - padY);
    ctx.stroke();
    ctx.restore();
  } else if (sb.id === 'mediterranean_tile') {
    const pad = Math.round(Math.min(width, height) * 0.028);
    ctx.save();
    ctx.strokeStyle = 'rgba(29, 78, 137, 0.34)';
    ctx.lineWidth = Math.max(2, Math.round(Math.min(width, height) * 0.0018));
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
    ctx.restore();
  } else if (sb.id === 'desert_postcard') {
    const pad = Math.round(Math.min(width, height) * 0.032);
    ctx.save();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = 'rgba(154, 52, 18, 0.32)';
    ctx.lineWidth = Math.max(2, Math.round(Math.min(width, height) * 0.0018));
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
    ctx.restore();
  } else if (sb.id === 'nordic_journal') {
    const pad = Math.round(Math.min(width, height) * 0.03);
    ctx.save();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.22)';
    ctx.lineWidth = Math.max(2, Math.round(Math.min(width, height) * 0.0016));
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
    ctx.restore();
  }

  // Cut-paper title banner (honors user drag position)
  const yearText = (board.year || '2027').trim().slice(0, 8);
  const titleLabel = (board.showTitle && board.title.trim() ? board.title.trim() : `My ${yearText}`).slice(0, 26);
  const words = titleLabel.split(/\s+/).filter(Boolean);
  const customPos = board.titlePosition?.[device];
  const bannerX = customPos ? (customPos.x / 100) * width : width / 2;
  const bannerY = customPos
    ? (customPos.y / 100) * height
    : device === 'mobile'
    ? height * 0.24
    : height * 0.235;
  const wordSize = device === 'mobile' ? Math.round(width * 0.048) : Math.round(height * 0.042);

  let totalW = 0;
  const wordWidths = words.map((word, idx) => {
    ctx.font =
      idx % 2 === 0
        ? `800 ${wordSize}px "Bricolage Grotesque", sans-serif`
        : `italic 500 ${wordSize}px "Playfair Display", Georgia, serif`;
    const ww = ctx.measureText(idx % 2 === 0 ? word.toUpperCase() : word).width + wordSize * 0.9;
    totalW += ww + wordSize * 0.35;
    return ww;
  });
  let cursorX = bannerX - (totalW - wordSize * 0.35) / 2;
  words.forEach((word, idx) => {
    const ww = wordWidths[idx];
    const wh = wordSize * 1.48;
    ctx.save();
    ctx.translate(cursorX + ww / 2, bannerY);
    ctx.rotate(((idx % 2 === 0 ? -2.2 : 2.2) * Math.PI) / 180);
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = idx % 2 === 0 ? sb.bannerEvenBg : sb.bannerOddBg;
    ctx.fillRect(-ww / 2, -wh / 2, ww, wh);
    ctx.shadowColor = 'transparent';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = idx % 2 === 0 ? sb.bannerEvenInk : sb.bannerOddInk;
    ctx.font =
      idx % 2 === 0
        ? `800 ${wordSize}px "Bricolage Grotesque", sans-serif`
        : `italic 500 ${wordSize}px "Playfair Display", Georgia, serif`;
    ctx.fillText(idx % 2 === 0 ? word.toUpperCase() : word, 0, 1);
    ctx.restore();
    cursorX += ww + wordSize * 0.35;
  });

  // Scrapbook cards with torn edges & masking tape
  const { tiles } = computeScrapbookLayout(board.goals.length, device, 'lock');
  for (const tile of tiles) {
    const goal = board.goals[tile.goalIndex];
    if (!goal) continue;
    const w = tile.w * width;
    const h = tile.h * height;
    const cx = (tile.x + tile.w / 2) * width;
    const cy = (tile.y + tile.h / 2) * height;
    const kind = resolveTileKind(goal, tile.goalIndex);
    const wantsCutout = goal.style === 'cutout' || goal.cutoutMode === 'cutout';
    const img = goal.imageUrl
      ? (wantsCutout ? cutoutMap.get(goal.imageUrl) : null) || imgMap.get(goal.imageUrl) || null
      : null;
    const pad = Math.min(w, h) * 0.055;
    const isTorn = tile.goalIndex % 3 === 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((tile.rotation * Math.PI) / 180);
    ctx.shadowColor = 'rgba(20,16,12,0.34)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 9;

    ctx.fillStyle = sb.cardBgPalette[tile.goalIndex % sb.cardBgPalette.length];
    if (isTorn) {
      drawTornPolygon(ctx, -w / 2, -h / 2, w, h, tile.goalIndex * 7.3);
      ctx.fill();
    } else {
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    ctx.shadowColor = 'transparent';

    if (isZine) {
      ctx.strokeStyle = 'rgba(17,16,15,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    }

    if (kind === 'photo' && img) {
      const innerX = -w / 2 + pad;
      const innerY = -h / 2 + pad;
      const innerW = w - pad * 2;
      const footerH = Math.min(w, h) * 0.2;
      const innerH = h - pad * 2 - footerH;
      ctx.save();
      ctx.beginPath();
      ctx.rect(innerX, innerY, innerW, innerH);
      ctx.clip();
      drawImageCover(ctx, img, innerX, innerY, innerW, innerH);
      ctx.restore();
      ctx.fillStyle = sb.cardInk;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.max(18, Math.round(Math.min(w, h) * 0.12))}px "Caveat", cursive`;
      ctx.fillText(goal.title.slice(0, 22), 0, h / 2 - footerH * 0.66 - pad * 0.35, innerW);
      if (goal.date && board.goals.length <= 12) {
        ctx.fillStyle = sb.cardMuted;
        ctx.font = `600 ${Math.max(11, Math.round(Math.min(w, h) * 0.048))}px "JetBrains Mono", monospace`;
        ctx.fillText(formatShortMonthYear(goal.date).toUpperCase(), 0, h / 2 - footerH * 0.22 - pad * 0.25, innerW);
      }
    } else {
      ctx.fillStyle = sb.cardInk;
      const fs = Math.max(20, Math.round(Math.min(w, h) * 0.15));
      ctx.font = `700 ${fs}px "Caveat", cursive`;
      drawWrappedText(ctx, goal.title, 0, -fs * 0.18, w * 0.8, fs * 1.08, 3);
      if (goal.subtitle) {
        ctx.fillStyle = sb.cardMuted;
        ctx.textAlign = 'center';
        ctx.font = `600 ${Math.max(12, Math.round(fs * 0.42))}px "JetBrains Mono", monospace`;
        ctx.fillText(goal.subtitle.toUpperCase().slice(0, 22), 0, h * 0.27, w * 0.82);
      }
      if (goal.date && board.goals.length <= 12) {
        ctx.fillStyle = sb.cardMuted;
        ctx.textAlign = 'center';
        ctx.font = `600 ${Math.max(11, Math.round(fs * 0.38))}px "JetBrains Mono", monospace`;
        ctx.fillText(formatShortMonthYear(goal.date).toUpperCase(), 0, h * 0.38, w * 0.82);
      }
    }

    // Translucent masking tape strip
    ctx.save();
    ctx.rotate(((tile.goalIndex % 2 === 0 ? -4 : 5) * Math.PI) / 180);
    ctx.fillStyle = sb.tapeBg;
    ctx.strokeStyle = sb.tapeBorder;
    ctx.lineWidth = 1.5;
    const tw = w * 0.34;
    const th = Math.max(14, Math.min(w, h) * 0.09);
    ctx.fillRect(-tw / 2, -h / 2 - th * 0.45, tw, th);
    ctx.strokeRect(-tw / 2, -h / 2 - th * 0.45, tw, th);
    ctx.restore();

    if (goal.reached) {
      drawReachedStamp(ctx, w * 0.26, -h * 0.34, Math.max(13, Math.min(w, h) * 0.08), sb.stampInk);
    }

    ctx.restore();
  }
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

  const uniqueUrls = Array.from(
    new Set(board.goals.map((g) => g.imageUrl).filter((u): u is string => Boolean(u)))
  );
  const loadedEntries = await Promise.all(
    uniqueUrls.map(async (url) => [url, await loadImage(url)] as const)
  );
  const imgMap = new Map<string, HTMLImageElement | null>(loadedEntries);

  const cutoutUrls = Array.from(
    new Set(
      board.goals
        .filter((g) => (g.style === 'cutout' || g.cutoutMode === 'cutout') && Boolean(g.imageUrl))
        .map((g) => g.imageUrl as string)
    )
  );
  const cutoutMap = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    cutoutUrls.map(async (url) => {
      const dataUrl = await generateCutoutStickerDataUrl(url);
      if (dataUrl) {
        const stickerImg = await loadImage(dataUrl);
        if (stickerImg) cutoutMap.set(url, stickerImg);
      }
    })
  );

  const boardStyle = board.boardStyle || 'pinboard';
  if (boardStyle === 'gallery_frame') {
    drawGalleryFrameBoard(ctx, board, imgMap, width, height, device);
    return canvas;
  }
  if (boardStyle === 'mood_wall') {
    drawMoodWallBoard(ctx, board, imgMap, width, height, device);
    return canvas;
  }
  if (boardStyle === 'scrapbook') {
    drawScrapbookBoard(ctx, board, imgMap, cutoutMap, width, height, device);
    return canvas;
  }

  const theme = THEME_MAP[board.theme];
  drawThemeSurface(ctx, width, height, board.theme);
  drawBoardTitle(ctx, board, width, height, device, theme.isDark);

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
    const wantsCutout = goal.style === 'cutout' || goal.cutoutMode === 'cutout';
    const cardImg = goal.imageUrl
      ? (wantsCutout ? cutoutMap.get(goal.imageUrl) : null) || imgMap.get(goal.imageUrl) || null
      : null;
    drawGoalCard(
      ctx,
      goal,
      cardImg,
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
