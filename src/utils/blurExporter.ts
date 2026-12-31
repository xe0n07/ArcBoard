import type { BlurAspectId, BlurStyleId, BoardState, GoalItem } from '../types';
import { calculateDaysLeft, parseIsoDate } from './boardLogic';

export interface BlurDimensions {
  width: number;
  height: number;
  label: string;
}

export const BLUR_DIMENSIONS: Record<BlurAspectId, BlurDimensions> = {
  '1:1': { width: 1080, height: 1080, label: 'Square 1:1' },
  '4:5': { width: 1080, height: 1350, label: 'Portrait 4:5' },
  '9:16': { width: 1080, height: 1920, label: 'Story 9:16' },
};

export interface RevealCountdown {
  daysLeft: number;
  isRevealDay: boolean;
  isPastReveal: boolean;
  label: string;
  formattedDate: string;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatRevealDateShort(dateStr: string): string {
  const parsed = parseIsoDate(dateStr);
  if (!parsed) return 'Dec 31';
  return `${MONTH_SHORT[parsed.getUTCMonth()]} ${parsed.getUTCDate()}`;
}

export function getRevealCountdown(
  revealDate: string,
  referenceDate: Date = new Date()
): RevealCountdown {
  const daysLeft = calculateDaysLeft(revealDate, referenceDate);
  const formattedDate = formatRevealDateShort(revealDate);
  if (daysLeft === 0) {
    return {
      daysLeft: 0,
      isRevealDay: true,
      isPastReveal: false,
      label: 'Reveal day is today',
      formattedDate,
    };
  }
  if (daysLeft < 0) {
    return {
      daysLeft,
      isRevealDay: false,
      isPastReveal: true,
      label: `Reveal opened ${Math.abs(daysLeft)}d ago`,
      formattedDate,
    };
  }
  return {
    daysLeft,
    isRevealDay: false,
    isPastReveal: false,
    label: daysLeft === 1 ? '1 day until reveal' : `${daysLeft} days until reveal`,
    formattedDate,
  };
}

export function buildBlurCaption(year: string, revealDate: string): string {
  const safeYear = (year || '2027').trim().slice(0, 8);
  const shortDate = formatRevealDateShort(revealDate);
  return `My ${safeYear} board. Reveal on ${shortDate}.`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsDateCompact(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function buildRevealCalendarIcs(params: {
  title: string;
  year: string;
  revealDate: string;
  url?: string;
}): string {
  const target = parseIsoDate(params.revealDate) || new Date(Date.UTC(2027, 11, 31));
  const nextDay = new Date(target.getTime() + 86_400_000);
  const nowStamp = `${toIcsDateCompact(new Date())}T090000Z`;
  const startStr = toIcsDateCompact(target);
  const endStr = toIcsDateCompact(nextDay);
  const boardTitle = (params.title || 'ArcBoard').trim();
  const year = (params.year || '2027').trim();
  const link = params.url || 'https://arcboard.archid.tech/';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ArcBoard//Reveal Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:arcboard-reveal-${startStr}@arcboard.archid.tech`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART;VALUE=DATE:${startStr}`,
    `DTEND;VALUE=DATE:${endStr}`,
    `SUMMARY:${escapeIcsText(`Reveal my ${year} ArcBoard (${boardTitle})`)}`,
    `DESCRIPTION:${escapeIcsText(
      `Time to reveal your blurred ${year} vision board and mark every goal reached. Open ${link}`
    )}`,
    `URL:${link}`,
    'BEGIN:VALARM',
    'TRIGGER:PT9H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Reveal day for your ${year} ArcBoard`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

export function downloadRevealIcs(params: {
  title: string;
  year: string;
  revealDate: string;
}): string {
  const ics = buildRevealCalendarIcs(params);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug =
    (params.title || 'arcboard')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'arcboard';
  const filename = `${slug}-reveal-${params.revealDate || '2027-12-31'}.ics`;
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

// Deterministic pseudo-random helper so brush strokes stay consistent on re-render
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Computes the tiny downscaled buffer size that guarantees all text, numbers,
 * faces, and dates are mathematically destroyed before applying any blur effect.
 */
export function getDestructiveDownscaleSize(
  targetWidth: number,
  targetHeight: number,
  style: BlurStyleId
): { width: number; height: number } {
  const ratio = targetHeight / targetWidth;
  if (style === 'pixel') {
    const w = 18;
    return { width: w, height: Math.max(18, Math.round(w * ratio)) };
  }
  if (style === 'frosted') {
    const w = 22;
    return { width: w, height: Math.max(22, Math.round(w * ratio)) };
  }
  // smear: slightly more tile blocks to sample rich paint color from, still far too small for text
  const w = 30;
  return { width: w, height: Math.max(30, Math.round(w * ratio)) };
}

function centerCropDraw(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  targetW: number,
  targetH: number
) {
  const srcRatio = source.width / source.height;
  const dstRatio = targetW / targetH;
  let sx = 0;
  let sy = 0;
  let sw = source.width;
  let sh = source.height;
  if (srcRatio > dstRatio) {
    sw = source.height * dstRatio;
    sx = (source.width - sw) / 2;
  } else {
    sh = source.width / dstRatio;
    sy = (source.height - sh) / 2;
  }
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetW, targetH);
}

/**
 * Renders a privacy-safe blurred teaser directly from a full-resolution board canvas.
 * Step 1 destroys every readable pixel via heavy downscaling.
 * Step 2 paints the chosen artistic effect (paint-brush smear, frosted glass, pixel mosaic).
 * Step 3 optionally renders only the year + single short title.
 */
export function renderBlurredCanvas(params: {
  sourceCanvas: HTMLCanvasElement;
  aspect: BlurAspectId;
  style: BlurStyleId;
  keepTitle: boolean;
  year: string;
  boardTitle: string;
  revealDate: string;
  seed?: number;
}): HTMLCanvasElement {
  const { width, height } = BLUR_DIMENSIONS[params.aspect];
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Could not initialize blur canvas');

  // STEP 1: Heavy destructive downscale (no text/dates/faces survive)
  const smallSize = getDestructiveDownscaleSize(width, height, params.style);
  const tiny = document.createElement('canvas');
  tiny.width = smallSize.width;
  tiny.height = smallSize.height;
  const tctx = tiny.getContext('2d');
  if (!tctx) throw new Error('Could not initialize downscale buffer');
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  centerCropDraw(tctx, params.sourceCanvas, tiny.width, tiny.height);
  const sampleData = tctx.getImageData(0, 0, tiny.width, tiny.height).data;

  const sampleRgb = (nx: number, ny: number): [number, number, number] => {
    const px = Math.min(tiny.width - 1, Math.max(0, Math.floor(nx * tiny.width)));
    const py = Math.min(tiny.height - 1, Math.max(0, Math.floor(ny * tiny.height)));
    const idx = (py * tiny.width + px) * 4;
    return [sampleData[idx], sampleData[idx + 1], sampleData[idx + 2]];
  };

  if (params.style === 'pixel') {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tiny, 0, 0, width, height);
    // Crisp mosaic seam lines
    const cellW = width / tiny.width;
    const cellH = height / tiny.height;
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < tiny.width; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * cellW, 0);
      ctx.lineTo(i * cellW, height);
      ctx.stroke();
    }
    for (let j = 1; j < tiny.height; j += 1) {
      ctx.beginPath();
      ctx.moveTo(0, j * cellH);
      ctx.lineTo(width, j * cellH);
      ctx.stroke();
    }
  } else if (params.style === 'frosted') {
    // Two-pass soft upscale + subtle canvas Gaussian pass (pure pixels, zero original detail)
    const mid = document.createElement('canvas');
    mid.width = 120;
    mid.height = Math.round(120 * (height / width));
    const mctx = mid.getContext('2d');
    if (mctx) {
      mctx.imageSmoothingEnabled = true;
      mctx.filter = 'blur(4px)';
      mctx.drawImage(tiny, 0, 0, mid.width, mid.height);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.filter = 'blur(18px) saturate(1.12)';
    ctx.drawImage(mid, -40, -40, width + 80, height + 80);
    ctx.filter = 'none';

    // Frosted matte glass sheen & light micro-grain
    const sheen = ctx.createLinearGradient(0, 0, width, height);
    sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.07)');
    sheen.addColorStop(1, 'rgba(24,22,20,0.16)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, height);

    const rand = seededRandom(params.seed ?? 2027);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 480; i += 1) {
      ctx.fillRect(rand() * width, rand() * height, 2, 2);
    }
  } else {
    // Paint-brush smear inspired by organic gouache/oil brush sweeps over a collage
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tiny, 0, 0, width, height);
    ctx.fillStyle = 'rgba(18, 16, 15, 0.24)';
    ctx.fillRect(0, 0, width, height);

    const rand = seededRandom(params.seed ?? 202701);

    // Layer 1: Broad horizontal & angled base smears
    const baseCount = Math.round((width * height) / 4200);
    for (let i = 0; i < baseCount; i += 1) {
      const nx = rand();
      const ny = rand();
      const [r, g, b] = sampleRgb(nx, ny);
      const cx = nx * width;
      const cy = ny * height;
      const strokeW = width * (0.09 + rand() * 0.16);
      const strokeH = width * (0.025 + rand() * 0.048);
      const angle = (rand() - 0.5) * 0.28;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.globalAlpha = 0.72 + rand() * 0.26;

      // Primary brush body with slightly darker/lighter shift
      const shift = Math.round((rand() - 0.5) * 26);
      const rr = Math.min(255, Math.max(0, r + shift));
      const gg = Math.min(255, Math.max(0, g + shift));
      const bb = Math.min(255, Math.max(0, b + shift));
      ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      ctx.beginPath();
      ctx.roundRect(-strokeW / 2, -strokeH / 2, strokeW, strokeH, strokeH * 0.35);
      ctx.fill();

      // Bristle streak highlights inside each stroke
      const bristles = 4 + Math.floor(rand() * 4);
      for (let br = 0; br < bristles; br += 1) {
        const by = -strokeH / 2 + (br / bristles) * strokeH;
        const bh = Math.max(2, strokeH * 0.11);
        const bw = strokeW * (0.72 + rand() * 0.32);
        const bx = -bw / 2 + (rand() - 0.5) * strokeW * 0.18;
        ctx.fillStyle =
          br % 2 === 0
            ? `rgba(255,255,255,${0.08 + rand() * 0.08})`
            : `rgba(0,0,0,${0.08 + rand() * 0.12})`;
        ctx.fillRect(bx, by, bw, bh);
      }
      ctx.restore();
    }

    // Layer 2: Shorter expressive dry-brush dabs over top for rich impasto feel
    const dabCount = Math.round((width * height) / 9500);
    for (let i = 0; i < dabCount; i += 1) {
      const nx = rand();
      const ny = rand();
      const [r, g, b] = sampleRgb(nx, ny);
      const cx = nx * width;
      const cy = ny * height;
      const strokeW = width * (0.045 + rand() * 0.1);
      const strokeH = width * (0.014 + rand() * 0.03);
      const angle = (rand() - 0.5) * 0.45;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.globalAlpha = 0.58 + rand() * 0.35;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.roundRect(-strokeW / 2, -strokeH / 2, strokeW, strokeH, strokeH * 0.4);
      ctx.fill();
      ctx.restore();
    }
  }

  // Gentle edge vignette so the teaser feels like a gallery print
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.25,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // STEP 3: Optional year + single short title (nothing else!)
  if (params.keepTitle) {
    const yearText = (params.year || '2027').trim().slice(0, 8);
    const titleText = (params.boardTitle || '').trim().slice(0, 28);
    const shortDate = formatRevealDateShort(params.revealDate);

    // Subtle center scrim for WCAG AA legibility regardless of tile brightness
    const bandH = titleText ? height * 0.22 : height * 0.15;
    const scrim = ctx.createRadialGradient(
      width / 2,
      height / 2,
      width * 0.04,
      width / 2,
      height / 2,
      Math.max(width * 0.44, bandH)
    );
    scrim.addColorStop(0, 'rgba(12,11,10,0.58)');
    scrim.addColorStop(1, 'rgba(12,11,10,0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#faf9f5';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 18;
    ctx.font = `italic 500 ${Math.round(width * 0.16)}px "Playfair Display", Georgia, serif`;
    ctx.fillText(yearText, width / 2, height / 2 - (titleText ? width * 0.025 : 0));

    if (titleText) {
      ctx.font = `700 ${Math.round(width * 0.036)}px "Bricolage Grotesque", sans-serif`;
      ctx.fillText(titleText.toUpperCase(), width / 2, height / 2 + width * 0.088);
    }

    ctx.shadowColor = 'transparent';
    const revealLabel = `REVEAL ON ${shortDate.toUpperCase()}`;
    const labelFontSize = Math.round(width * 0.021);
    ctx.font = `600 ${labelFontSize}px "JetBrains Mono", monospace`;
    const labelMetrics = ctx.measureText(revealLabel);
    const pillPadX = Math.round(width * 0.026);
    const pillH = Math.round(labelFontSize * 2.05);
    const pillW = Math.round(labelMetrics.width + pillPadX * 2);
    const labelY = height - width * 0.068;

    ctx.fillStyle = 'rgba(12,11,10,0.68)';
    ctx.beginPath();
    ctx.roundRect(width / 2 - pillW / 2, labelY - pillH / 2, pillW, pillH, pillH / 2);
    ctx.fill();

    ctx.fillStyle = '#faf9f5';
    ctx.fillText(revealLabel, width / 2, labelY + 1);
  }

  return out;
}

export function renderThenVsNowCard(params: {
  blurredCanvas: HTMLCanvasElement;
  realCanvas: HTMLCanvasElement;
  board: BoardState;
}): HTMLCanvasElement {
  const width = 1600;
  const height = 1000;
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Could not initialize reveal card canvas');

  ctx.fillStyle = '#f5f4f0';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(10,10,11,0.12)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  const reachedGoals: GoalItem[] = params.board.goals.filter((g) => g.reached);
  const total = params.board.goals.length;

  ctx.fillStyle = '#52525b';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`ARCBOARD · ${params.board.year || '2027'} REVEAL`, 76, 98);

  ctx.fillStyle = '#0a0a0b';
  ctx.font = '800 50px "Bricolage Grotesque", sans-serif';
  ctx.fillText('Blurred then. Real now.', 76, 158);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#14532d';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(`${reachedGoals.length} / ${total} REACHED`, width - 76, 148);

  const cardY = 204;
  const cardH = 610;
  const cardW = 696;
  const leftX = 76;
  const rightX = width - 76 - cardW;

  // Left: Blurred Then (uncropped contain fit)
  ctx.fillStyle = '#e8e6e0';
  ctx.fillRect(leftX, cardY, cardW, cardH);
  containDrawToBox(ctx, params.blurredCanvas, leftX + 16, cardY + 16, cardW - 32, cardH - 32);
  ctx.strokeStyle = 'rgba(10,10,11,0.18)';
  ctx.strokeRect(leftX, cardY, cardW, cardH);

  // Right: Real Now (uncropped contain fit so every goal stays visible)
  ctx.fillStyle = '#e8e6e0';
  ctx.fillRect(rightX, cardY, cardW, cardH);
  containDrawToBox(ctx, params.realCanvas, rightX + 16, cardY + 16, cardW - 32, cardH - 32);
  ctx.strokeStyle = 'rgba(10,10,11,0.18)';
  ctx.strokeRect(rightX, cardY, cardW, cardH);

  // Labels below frames
  ctx.textAlign = 'left';
  ctx.fillStyle = '#52525b';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('BLURRED THEN', leftX, cardY + cardH + 40);
  ctx.fillStyle = '#0a0a0b';
  ctx.fillText('REAL NOW', rightX, cardY + cardH + 40);

  // Summary strip of reached goals
  if (reachedGoals.length > 0) {
    const names = reachedGoals.slice(0, 6).map((g) => g.title).join('  ·  ');
    const suffix = reachedGoals.length > 6 ? `  +${reachedGoals.length - 6} more` : '';
    ctx.fillStyle = '#0a0a0b';
    ctx.font = '600 20px "DM Sans", sans-serif';
    ctx.fillText(`Reached: ${names}${suffix}`, 76, height - 72);
  } else {
    ctx.fillStyle = '#52525b';
    ctx.font = '500 20px "DM Sans", sans-serif';
    ctx.fillText('Mark goals as reached in the studio to celebrate them here.', 76, height - 72);
  }

  return out;
}

function containDrawToBox(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const srcRatio = source.width / source.height;
  const dstRatio = dw / dh;
  let drawW = dw;
  let drawH = dh;
  if (srcRatio > dstRatio) {
    drawH = dw / srcRatio;
  } else {
    drawW = dh * srcRatio;
  }
  const offsetX = dx + (dw - drawW) / 2;
  const offsetY = dy + (dh - drawH) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(10,10,11,0.14)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(source, 0, 0, source.width, source.height, offsetX, offsetY, drawW, drawH);
  ctx.restore();
}
