import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeGalleryFrameLayout,
  computeMoodWallLayout,
  computeScrapbookLayout,
} from './collageLayout';

test('Gallery Frame reserves center year card and keeps phone clock clear from 3 to 30 items', () => {
  for (const count of [3, 6, 12, 20, 30]) {
    const mobile = computeGalleryFrameLayout(count, 'mobile', 'lock');
    const laptop = computeGalleryFrameLayout(count, 'laptop', 'lock');
    assert.equal(mobile.tiles.length, count);
    assert.equal(laptop.tiles.length, count);
    assert.ok(mobile.frame.y >= 0.2, `mobile gallery frame y=${mobile.frame.y} must clear lock clock`);
    assert.ok(mobile.centerpiece.isCenterpiece);
    assert.ok(laptop.centerpiece.isCenterpiece);
    for (const tile of mobile.tiles) {
      assert.ok(tile.y >= 0.22, `tile y=${tile.y} must stay below phone clock`);
      assert.ok(tile.w > 0 && tile.h > 0);
    }
  }
});

test('Mood Wall edge-to-edge mosaic fills viewport safely from 3 to 30 items', () => {
  for (const count of [3, 5, 8, 15, 24, 30]) {
    const mobile = computeMoodWallLayout(count, 'mobile', 'lock');
    const laptop = computeMoodWallLayout(count, 'laptop', 'lock');
    assert.equal(mobile.tiles.length, count);
    assert.equal(laptop.tiles.length, count);
    for (const t of mobile.tiles) {
      assert.ok(t.y >= 0.22, `mood wall mobile tile y=${t.y} must clear phone clock`);
      assert.ok(t.x + t.w <= 1.001);
      assert.ok(t.y + t.h <= 1.001);
    }
  }
});

test('Scrapbook layout stays below phone clock and tilts cards organically from 3 to 30 items', () => {
  for (const count of [3, 7, 14, 30]) {
    const mobile = computeScrapbookLayout(count, 'mobile', 'lock');
    const laptop = computeScrapbookLayout(count, 'laptop', 'lock');
    assert.equal(mobile.tiles.length, count);
    assert.equal(laptop.tiles.length, count);
    assert.ok(mobile.area.y >= 0.28, 'scrapbook mobile cards leave room for clock + cut-paper title');
    for (const t of mobile.tiles) {
      assert.ok(t.y >= 0.28);
      assert.ok(Math.abs(t.rotation) <= 12);
    }
  }
});
