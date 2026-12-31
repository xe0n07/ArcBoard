import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeCutoutMask, detectEdgeBackgroundRgb, findMaskBounds } from './cutout';

function makeSolidBuffer(width: number, height: number, r: number, g: number, b: number) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return data;
}

test('detectEdgeBackgroundRgb identifies uniform light backdrop', () => {
  const data = makeSolidBuffer(16, 16, 248, 246, 240);
  // Put a dark subject in the center.
  for (let y = 5; y <= 10; y++) {
    for (let x = 5; x <= 10; x++) {
      const idx = (y * 16 + x) * 4;
      data[idx] = 20;
      data[idx + 1] = 25;
      data[idx + 2] = 30;
    }
  }
  const bg = detectEdgeBackgroundRgb(data, 16, 16);
  assert.deepEqual(bg, { r: 248, g: 246, b: 240 });
});

test('computeCutoutMask removes uniform edge background and keeps center subject', () => {
  const w = 20;
  const h = 20;
  const data = makeSolidBuffer(w, h, 250, 250, 250);
  for (let y = 6; y <= 14; y++) {
    for (let x = 6; x <= 13; x++) {
      const idx = (y * w + x) * 4;
      data[idx] = 190;
      data[idx + 1] = 60;
      data[idx + 2] = 45;
    }
  }

  const res = computeCutoutMask(data, w, h);
  assert.equal(res.usedFallback, false);
  assert.equal(res.mask[0], 0);
  assert.equal(res.mask[10 * w + 10], 255);
  assert.ok(res.removedRatio > 0.6 && res.removedRatio < 0.86);

  const bounds = findMaskBounds(res.mask, w, h);
  assert.deepEqual(bounds, { minX: 6, minY: 6, maxX: 13, maxY: 14 });
});

test('computeCutoutMask falls back safely on noisy multi-colored borders', () => {
  const w = 20;
  const h = 20;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      data[idx] = (x * 47 + y * 91) % 255;
      data[idx + 1] = (x * 83 + y * 29) % 255;
      data[idx + 2] = (x * 19 + y * 67) % 255;
      data[idx + 3] = 255;
    }
  }

  const res = computeCutoutMask(data, w, h);
  assert.equal(res.usedFallback, true);
  assert.equal(res.removedRatio, 0);
  assert.equal(res.mask[0], 255);
});
