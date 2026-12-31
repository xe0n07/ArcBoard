export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface CutoutMaskResult {
  mask: Uint8Array; // 255 = foreground kept, 0 = background removed
  removedRatio: number;
  usedFallback: boolean;
  bgColor: RgbColor;
}

export interface CutoutOptions {
  /** Max Euclidean RGB distance from the edge background color to be flooded. */
  tolerance?: number;
  /** Softness width in RGB distance beyond tolerance for smooth edge alpha. */
  feather?: number;
  /** Minimum fraction removed before we accept a flood-fill cutout. */
  minRemovedRatio?: number;
  /** Maximum fraction removed before assuming the image was over-eaten and falling back. */
  maxRemovedRatio?: number;
}

/**
 * Computes the median RGB color along the outer border ring of an RGBA pixel buffer.
 * Using median per channel resists isolated shadows or props touching one edge.
 */
export function detectEdgeBackgroundRgb(
  data: Uint8ClampedArray,
  width: number,
  height: number
): RgbColor {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  const sample = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 200) return;
    rs.push(data[idx]);
    gs.push(data[idx + 1]);
    bs.push(data[idx + 2]);
  };

  const stepX = Math.max(1, Math.floor(width / 48));
  const stepY = Math.max(1, Math.floor(height / 48));

  for (let x = 0; x < width; x += stepX) {
    sample(x, 0);
    if (height > 1) sample(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += stepY) {
    sample(0, y);
    if (width > 1) sample(width - 1, y);
  }

  if (rs.length === 0) {
    return { r: 245, g: 245, b: 245 };
  }

  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const mid = Math.floor(rs.length / 2);

  return { r: rs[mid], g: gs[mid], b: bs[mid] };
}

/**
 * Checks whether the border ring has reasonably uniform color variance so we don't
 * chew into busy landscapes or dark candid shots.
 */
function measureBorderUniformity(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  bg: RgbColor,
  tolerance: number
): number {
  let matching = 0;
  let total = 0;
  const maxDistSq = (tolerance * 1.15) ** 2;

  const check = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    total++;
    if (data[idx + 3] < 120) {
      matching++;
      return;
    }
    const dr = data[idx] - bg.r;
    const dg = data[idx + 1] - bg.g;
    const db = data[idx + 2] - bg.b;
    if (dr * dr + dg * dg + db * db <= maxDistSq) {
      matching++;
    }
  };

  const stepX = Math.max(1, Math.floor(width / 36));
  const stepY = Math.max(1, Math.floor(height / 36));
  for (let x = 0; x < width; x += stepX) {
    check(x, 0);
    if (height > 1) check(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += stepY) {
    check(0, y);
    if (width > 1) check(width - 1, y);
  }

  return total === 0 ? 0 : matching / total;
}

/**
 * Runs a border-connected flood fill to separate a subject from a relatively uniform
 * backdrop (studio photo, sky, wall, white background). Always preserves a clean
 * fallback mask if the background is too busy or if the fill would shred the subject.
 */
export function computeCutoutMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: CutoutOptions = {}
): CutoutMaskResult {
  const tolerance = options.tolerance ?? 38;
  const feather = options.feather ?? 16;
  const minRemovedRatio = options.minRemovedRatio ?? 0.1;
  const maxRemovedRatio = options.maxRemovedRatio ?? 0.86;
  const totalPixels = width * height;
  const mask = new Uint8Array(totalPixels);
  mask.fill(255);

  if (totalPixels === 0) {
    return { mask, removedRatio: 0, usedFallback: true, bgColor: { r: 245, g: 245, b: 245 } };
  }

  // Respect images that already carry meaningful transparency.
  let preTransparent = 0;
  for (let i = 0; i < totalPixels; i++) {
    const a = data[i * 4 + 3];
    if (a < 230) {
      mask[i] = a;
      if (a < 80) preTransparent++;
    }
  }
  if (preTransparent / totalPixels >= 0.08) {
    return {
      mask,
      removedRatio: preTransparent / totalPixels,
      usedFallback: false,
      bgColor: { r: 0, g: 0, b: 0 },
    };
  }

  const bg = detectEdgeBackgroundRgb(data, width, height);
  const uniformity = measureBorderUniformity(data, width, height, bg, tolerance);

  if (uniformity < 0.62) {
    mask.fill(255);
    return { mask, removedRatio: 0, usedFallback: true, bgColor: bg };
  }

  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const hardDist = tolerance;
  const softDist = tolerance + feather;
  const softDistSq = softDist * softDist;

  const pixelDistSq = (pixelIdx: number) => {
    const i = pixelIdx * 4;
    const dr = data[i] - bg.r;
    const dg = data[i + 1] - bg.g;
    const db = data[i + 2] - bg.b;
    return dr * dr + dg * dg + db * db;
  };

  const trySeed = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    const distSq = pixelDistSq(p);
    if (distSq <= softDistSq) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    if (height > 1) trySeed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(0, y);
    if (width > 1) trySeed(width - 1, y);
  }

  let removedCount = 0;
  while (head < tail) {
    const p = queue[head++];
    const dist = Math.sqrt(pixelDistSq(p));
    if (dist <= hardDist) {
      mask[p] = 0;
      removedCount++;
    } else if (dist <= softDist && feather > 0) {
      const t = (dist - hardDist) / feather;
      const alpha = Math.round(Math.min(1, Math.max(0, t)) * 255);
      mask[p] = alpha;
      if (alpha < 128) removedCount++;
    } else {
      continue;
    }

    // Only propagate through pixels firmly inside tolerance so edges stay crisp.
    if (dist > hardDist + feather * 0.35) continue;

    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) {
      const np = p - 1;
      if (!visited[np] && pixelDistSq(np) <= softDistSq) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (x + 1 < width) {
      const np = p + 1;
      if (!visited[np] && pixelDistSq(np) <= softDistSq) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (y > 0) {
      const np = p - width;
      if (!visited[np] && pixelDistSq(np) <= softDistSq) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (y + 1 < height) {
      const np = p + width;
      if (!visited[np] && pixelDistSq(np) <= softDistSq) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
  }

  const removedRatio = removedCount / totalPixels;
  if (removedRatio < minRemovedRatio || removedRatio > maxRemovedRatio) {
    mask.fill(255);
    return { mask, removedRatio: 0, usedFallback: true, bgColor: bg };
  }

  return { mask, removedRatio, usedFallback: false, bgColor: bg };
}

/**
 * Finds the tight bounding box around non-transparent pixels in a mask.
 */
export function findMaskBounds(
  mask: Uint8Array,
  width: number,
  height: number,
  alphaThreshold = 32
): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (mask[row + x] >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { minX: 0, minY: 0, maxX: Math.max(0, width - 1), maxY: Math.max(0, height - 1) };
  }

  return { minX, minY, maxX, maxY };
}

const cutoutCache = new Map<string, string>();
const inflightCutouts = new Map<string, Promise<string | null>>();

export function getCachedCutoutDataUrl(imageUrl?: string): string | undefined {
  if (!imageUrl) return undefined;
  return cutoutCache.get(imageUrl);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for cutout'));
    img.src = src;
  });
}

function drawRoundedDieCutFallback(
  img: HTMLImageElement,
  maxDim: number,
  borderPx: number
): string {
  const scale = Math.min(1, (maxDim - borderPx * 2) / Math.max(img.naturalWidth, img.naturalHeight, 1));
  const dw = Math.max(40, Math.round(img.naturalWidth * scale));
  const dh = Math.max(40, Math.round(img.naturalHeight * scale));
  const pad = borderPx + 6;

  const canvas = document.createElement('canvas');
  canvas.width = dw + pad * 2;
  canvas.height = dh + pad * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img.src;

  const radius = Math.max(12, Math.round(Math.min(dw, dh) * 0.14));

  const traceRect = (x: number, y: number, w: number, h: number, r: number) => {
    const cr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + cr, y);
    ctx.arcTo(x + w, y, x + w, y + h, cr);
    ctx.arcTo(x + w, y + h, x, y + h, cr);
    ctx.arcTo(x, y + h, x, y, cr);
    ctx.arcTo(x, y, x + w, y, cr);
    ctx.closePath();
  };

  // White vinyl sticker outline around the rounded crop.
  ctx.fillStyle = '#fcfbf8';
  traceRect(pad - borderPx, pad - borderPx, dw + borderPx * 2, dh + borderPx * 2, radius + borderPx);
  ctx.fill();

  ctx.save();
  traceRect(pad, pad, dw, dh, radius);
  ctx.clip();
  ctx.drawImage(img, pad, pad, dw, dh);
  ctx.restore();

  return canvas.toDataURL('image/png');
}

/**
 * Generates a die-cut white-bordered PNG data URL from any readable image URL.
 * Runs 100% locally in the browser canvas and caches by source URL in memory.
 */
export async function generateCutoutStickerDataUrl(
  imageUrl: string,
  options: CutoutOptions = {}
): Promise<string | null> {
  if (!imageUrl || typeof document === 'undefined') return null;

  const cached = cutoutCache.get(imageUrl);
  if (cached) return cached;

  const existing = inflightCutouts.get(imageUrl);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const img = await loadImageElement(imageUrl);
      const maxWorkDim = 360;
      const borderPx = 12;

      const scale = Math.min(
        1,
        maxWorkDim / Math.max(img.naturalWidth || maxWorkDim, img.naturalHeight || maxWorkDim)
      );
      const w = Math.max(24, Math.round((img.naturalWidth || maxWorkDim) * scale));
      const h = Math.max(24, Math.round((img.naturalHeight || maxWorkDim) * scale));

      const workCanvas = document.createElement('canvas');
      workCanvas.width = w;
      workCanvas.height = h;
      const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
      if (!workCtx) return null;

      workCtx.drawImage(img, 0, 0, w, h);
      let imageData: ImageData;
      try {
        imageData = workCtx.getImageData(0, 0, w, h);
      } catch {
        return null;
      }

      const result = computeCutoutMask(imageData.data, w, h, options);
      if (result.usedFallback) {
        const fallbackUrl = drawRoundedDieCutFallback(img, 420, 12);
        cutoutCache.set(imageUrl, fallbackUrl);
        return fallbackUrl;
      }

      for (let i = 0; i < result.mask.length; i++) {
        imageData.data[i * 4 + 3] = Math.min(imageData.data[i * 4 + 3], result.mask[i]);
      }
      workCtx.putImageData(imageData, 0, 0);

      const bounds = findMaskBounds(result.mask, w, h);
      const cropW = Math.max(16, bounds.maxX - bounds.minX + 1);
      const cropH = Math.max(16, bounds.maxY - bounds.minY + 1);

      // Build white silhouette copy for die-cut vinyl border.
      const pad = borderPx + 6;
      const outW = cropW + pad * 2;
      const outH = cropH + pad * 2;

      const silhouetteCanvas = document.createElement('canvas');
      silhouetteCanvas.width = outW;
      silhouetteCanvas.height = outH;
      const silCtx = silhouetteCanvas.getContext('2d');
      if (!silCtx) return null;

      silCtx.drawImage(workCanvas, bounds.minX, bounds.minY, cropW, cropH, pad, pad, cropW, cropH);
      silCtx.globalCompositeOperation = 'source-in';
      silCtx.fillStyle = '#fcfbf8';
      silCtx.fillRect(0, 0, outW, outH);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return null;

      // Stamp white silhouette in a tight ring to form a crisp die-cut sticker outline.
      const rings = 16;
      for (const r of [borderPx, borderPx * 0.58]) {
        for (let i = 0; i < rings; i++) {
          const angle = (i / rings) * Math.PI * 2;
          outCtx.drawImage(
            silhouetteCanvas,
            Math.cos(angle) * r,
            Math.sin(angle) * r
          );
        }
      }
      outCtx.drawImage(silhouetteCanvas, 0, 0);

      // Composite crisp subject on top.
      outCtx.drawImage(workCanvas, bounds.minX, bounds.minY, cropW, cropH, pad, pad, cropW, cropH);

      const dataUrl = outCanvas.toDataURL('image/png');
      cutoutCache.set(imageUrl, dataUrl);
      return dataUrl;
    } catch {
      return null;
    } finally {
      inflightCutouts.delete(imageUrl);
    }
  })();

  inflightCutouts.set(imageUrl, promise);
  return promise;
}
