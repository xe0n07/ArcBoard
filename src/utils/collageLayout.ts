import type { DeviceTarget, GoalItem, PreviewMode } from '../types';

export interface TileRect {
  /** Normalized 0..1 coordinates inside the board surface */
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  zIndex: number;
  /** True for the central serif year centerpiece in Gallery Frame */
  isCenterpiece?: boolean;
  /** Index into the goals array (-1 for centerpiece) */
  goalIndex: number;
}

export interface SafeZone {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getSafeContentZone(
  device: DeviceTarget,
  previewMode: PreviewMode = 'lock',
  insetFrame = false
): SafeZone {
  if (device === 'mobile') {
    const top =
      previewMode === 'lock'
        ? insetFrame
          ? 0.278
          : 0.268
        : previewMode === 'home'
        ? 0.085
        : 0.05;
    const bottom = previewMode === 'lock' ? 0.868 : 0.95;
    const padX = insetFrame ? 0.078 : 0.05;
    return { x: padX, y: top, w: 1 - padX * 2, h: bottom - top };
  }
  const top =
    previewMode === 'lock'
      ? insetFrame
        ? 0.275
        : 0.258
      : 0.065;
  const bottom = 0.932;
  const padX = insetFrame ? 0.056 : 0.044;
  return { x: padX, y: top, w: 1 - padX * 2, h: bottom - top };
}

function chooseGrid(
  count: number,
  device: DeviceTarget,
  reserveCenter: boolean
): { cols: number; rows: number } {
  // Exact 3x3 symmetrical mosaic for 9-goal Mood Wall on laptop
  if (!reserveCenter && device === 'laptop' && count === 9) {
    return { cols: 3, rows: 3 };
  }
  const slotsNeeded =
    Math.max(1, count) + (reserveCenter ? (count <= 6 ? 1 : device === 'laptop' ? 2 : 1) : 0);
  if (device === 'mobile') {
    if (slotsNeeded <= 4) return { cols: 2, rows: 2 };
    if (slotsNeeded <= 6) return { cols: 2, rows: 3 };
    if (slotsNeeded <= 9) return { cols: 3, rows: 3 };
    if (slotsNeeded <= 12) return { cols: 3, rows: 4 };
    if (slotsNeeded <= 15) return { cols: 3, rows: 5 };
    if (slotsNeeded <= 20) return { cols: 4, rows: 5 };
    if (slotsNeeded <= 24) return { cols: 4, rows: 6 };
    if (slotsNeeded <= 28) return { cols: 4, rows: 7 };
    return { cols: 5, rows: 7 };
  }
  if (slotsNeeded <= 4) return { cols: 2, rows: 2 };
  if (slotsNeeded <= 6) return { cols: 3, rows: 2 };
  if (slotsNeeded <= 8) return { cols: 4, rows: 2 };
  if (slotsNeeded <= 12) return { cols: 4, rows: 3 };
  if (slotsNeeded <= 15) return { cols: 5, rows: 3 };
  if (slotsNeeded <= 18) return { cols: 6, rows: 3 };
  if (slotsNeeded <= 24) return { cols: 6, rows: 4 };
  if (slotsNeeded <= 28) return { cols: 7, rows: 4 };
  return { cols: 8, rows: 4 };
}

/**
 * Dense Gallery Frame layout: thick matte black museum frame surrounding a warm
 * edge-to-edge collage with a prominent cream italic serif year centerpiece.
 * Works cleanly with 3 to 30 user items with zero empty gaps.
 */
export function computeGalleryFrameLayout(
  count: number,
  device: DeviceTarget,
  previewMode: PreviewMode = 'lock'
): { frame: SafeZone; centerpiece: TileRect; tiles: TileRect[] } {
  const safe = getSafeContentZone(device, previewMode, true);
  const framePad = device === 'mobile' ? 0.018 : 0.018;
  const frame: SafeZone = {
    x: safe.x - framePad,
    y: safe.y - framePad,
    w: safe.w + framePad * 2,
    h: safe.h + framePad * 2,
  };

  const { cols, rows } = chooseGrid(count, device, true);
  const spanCols = device === 'laptop' && count > 6 && cols >= 4 ? 2 : 1;
  const startCol = Math.floor((cols - spanCols) / 2);
  const startRow = Math.floor((rows - 1) / 2);

  const cellW = safe.w / cols;
  const cellH = safe.h / rows;

  const centerpiece: TileRect = {
    x: safe.x + startCol * cellW,
    y: safe.y + startRow * cellH,
    w: cellW * spanCols,
    h: cellH,
    rotation: 0,
    zIndex: 5,
    isCenterpiece: true,
    goalIndex: -1,
  };

  const occupied = new Set<string>();
  for (let c = startCol; c < startCol + spanCols; c += 1) {
    occupied.add(`${startRow},${c}`);
  }

  const freeCells: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (!occupied.has(`${r},${c}`)) freeCells.push({ r, c });
    }
  }

  const capped = Math.min(count, freeCells.length);
  const usedCells = freeCells.slice(0, capped);
  const lastRowCount = usedCells.filter((cell) => cell.r === rows - 1).length;
  const lastRowOccupied = Array.from({ length: cols }).some((_, c) => occupied.has(`${rows - 1},${c}`));
  const stretchLastRow = !lastRowOccupied && lastRowCount > 0 && lastRowCount < cols;

  const tiles: TileRect[] = [];
  const gap = Math.min(cellW, cellH) * 0.015;
  let lastRowIndex = 0;
  for (let i = 0; i < count; i += 1) {
    const cell = freeCells[i % freeCells.length];
    if (stretchLastRow && cell.r === rows - 1 && i < capped) {
      const spanW = safe.w / lastRowCount;
      tiles.push({
        x: safe.x + lastRowIndex * spanW + gap,
        y: safe.y + cell.r * cellH + gap,
        w: spanW - gap * 2,
        h: cellH - gap * 2,
        rotation: 0,
        zIndex: 2,
        goalIndex: i,
      });
      lastRowIndex += 1;
    } else {
      tiles.push({
        x: safe.x + cell.c * cellW + gap,
        y: safe.y + cell.r * cellH + gap,
        w: cellW - gap * 2,
        h: cellH - gap * 2,
        rotation: 0,
        zIndex: 2,
        goalIndex: i,
      });
    }
  }

  return { frame, centerpiece, tiles };
}

/**
 * Mood Wall edge-to-edge tile mosaic mixing photos, bold one-word cards,
 * and user-typed quotes with razor-thin seams. Supports 3 to 30 items.
 */
export function computeMoodWallLayout(
  count: number,
  device: DeviceTarget,
  previewMode: PreviewMode = 'lock'
): { area: SafeZone; tiles: TileRect[] } {
  const area = getSafeContentZone(device, previewMode, false);
  const { cols, rows } = chooseGrid(count, device, false);
  const cellW = area.w / cols;
  const cellH = area.h / rows;
  const gap = Math.min(cellW, cellH) * 0.018;

  const tiles: TileRect[] = [];
  const totalSlots = cols * rows;
  const capped = Math.min(count, 30);

  // If the last row isn't completely full, stretch trailing tiles to fill edge-to-edge cleanly
  for (let i = 0; i < capped; i += 1) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const isLastRow = r === rows - 1;
    const itemsInLastRow = capped - r * cols;
    if (isLastRow && itemsInLastRow < cols && totalSlots > capped) {
      const spanW = area.w / itemsInLastRow;
      tiles.push({
        x: area.x + c * spanW + gap,
        y: area.y + r * cellH + gap,
        w: spanW - gap * 2,
        h: cellH - gap * 2,
        rotation: 0,
        zIndex: 2,
        goalIndex: i,
      });
    } else {
      tiles.push({
        x: area.x + c * cellW + gap,
        y: area.y + r * cellH + gap,
        w: cellW - gap * 2,
        h: cellH - gap * 2,
        rotation: 0,
        zIndex: 2,
        goalIndex: i,
      });
    }
  }

  return { area, tiles };
}

/**
 * Scrapbook layout: slightly overlapping torn-paper prints, polaroids, and
 * taped handwritten cards on cream paper. Keeps phone clock zone clear and
 * supports 3 to 30 items.
 */
export function computeScrapbookLayout(
  count: number,
  device: DeviceTarget,
  previewMode: PreviewMode = 'lock'
): { area: SafeZone; tiles: TileRect[] } {
  const safe = getSafeContentZone(device, previewMode, false);
  // Leave room at the top of the safe area for the cut-paper scrapbook title banner
  const titleOffset = device === 'mobile' ? 0.075 : 0.09;
  const area: SafeZone = {
    x: safe.x + 0.015,
    y: safe.y + titleOffset,
    w: safe.w - 0.03,
    h: Math.max(0.35, safe.h - titleOffset),
  };

  const { cols, rows } = chooseGrid(count, device, false);
  const cellW = area.w / cols;
  const cellH = area.h / rows;
  const tiles: TileRect[] = [];
  const capped = Math.min(count, 30);

  for (let i = 0; i < capped; i += 1) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const hash = Math.sin((i + 1) * 91.7 + cols * 17.3) * 43758.5453;
    const frac = hash - Math.floor(hash);
    const rotation = Number(((frac - 0.5) * (capped > 14 ? 7.5 : 11)).toFixed(1));
    const jitterX = (frac - 0.5) * cellW * 0.1;
    const jitterY = (((i * 7) % 5) / 4 - 0.5) * cellH * 0.08;
    const bleed = capped > 12 ? 1.04 : 0.94;

    const w = cellW * bleed;
    const h = cellH * bleed;
    const cx = area.x + (c + 0.5) * cellW + jitterX;
    const cy = area.y + (r + 0.5) * cellH + jitterY;

    tiles.push({
      x: Math.max(safe.x, Math.min(safe.x + safe.w - w, cx - w / 2)),
      y: Math.max(area.y, Math.min(area.y + area.h - h, cy - h / 2)),
      w,
      h,
      rotation,
      zIndex: 2 + (i % 4),
      goalIndex: i,
    });
  }

  return { area, tiles };
}

const MOOD_PALETTES = [
  { bg: '#161412', ink: '#faf8f5', muted: '#b8b0a6' },
  { bg: '#f4efe6', ink: '#181512', muted: '#6b6258' },
  { bg: '#2c231f', ink: '#f7ece1', muted: '#cbb8a7' },
  { bg: '#3f2e24', ink: '#fbf7f1', muted: '#d8c8b7' },
  { bg: '#1f2924', ink: '#f3f7f4', muted: '#a9b8ae' },
  { bg: '#4a1f24', ink: '#faf3f0', muted: '#d6b8bc' },
];

export function getMoodTilePalette(index: number): { bg: string; ink: string; muted: string } {
  return MOOD_PALETTES[Math.abs(index) % MOOD_PALETTES.length];
}

export function resolveTileKind(goal: GoalItem, index: number): 'photo' | 'quote' | 'word' {
  if (goal.tileKind) return goal.tileKind;
  if (goal.style === 'note') return 'quote';
  if (goal.style === 'plaque') return 'word';
  if (goal.imageUrl) return 'photo';
  return index % 2 === 0 ? 'word' : 'quote';
}
