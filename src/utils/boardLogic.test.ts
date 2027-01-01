import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyAutoLayout,
  calculateDaysLeft,
  clampPlacement,
  createGoalItem,
  formatDaysLeftLabel,
  generateAirportCode,
  generateAutoLayout,
  isValidEmail,
  sanitizeBoardTitle,
  stripEphemeralImages,
  validateGoalInput,
} from './boardLogic';

test('calculateDaysLeft and formatDaysLeftLabel use UTC calendar days', () => {
  const ref = new Date(Date.UTC(2026, 11, 30));
  assert.equal(calculateDaysLeft('2026-12-30', ref), 0);
  assert.equal(calculateDaysLeft('2026-12-31', ref), 1);
  assert.equal(calculateDaysLeft('2027-01-09', ref), 10);
  assert.equal(calculateDaysLeft('2026-12-28', ref), -2);
  assert.equal(formatDaysLeftLabel('2026-12-30', ref), 'Today');
  assert.equal(formatDaysLeftLabel('2026-12-31', ref), '1 day left');
  assert.equal(formatDaysLeftLabel('2027-01-09', ref), '10 days left');
  assert.equal(formatDaysLeftLabel('2026-12-28', ref), '2d past');
});

test('clampPlacement constrains mobile and laptop bounds safely', () => {
  const mobile = clampPlacement(
    { x: -10, y: 120, rotation: 50, scale: 3.5, zIndex: 0 },
    'mobile'
  );
  assert.equal(mobile.x, 19);
  assert.equal(mobile.y, 86);
  assert.equal(mobile.rotation, 16);
  assert.equal(mobile.scale, 1.5);
  assert.equal(mobile.zIndex, 1);

  const laptop = clampPlacement(
    { x: 99, y: 2, rotation: -30, scale: 0.2, zIndex: 4 },
    'laptop'
  );
  assert.equal(laptop.x, 88);
  assert.equal(laptop.y, 11);
  assert.equal(laptop.rotation, -16);
  assert.equal(laptop.scale, 0.55);
  assert.equal(laptop.zIndex, 4);
});

test('sanitizeBoardTitle collapses whitespace and enforces max length', () => {
  assert.equal(sanitizeBoardTitle('  BUILT   IN  SILENCE  '), ' BUILT IN SILENCE ');
  assert.equal(sanitizeBoardTitle('A'.repeat(50)).length, 32);
});

test('validateGoalInput checks title length and valid calendar date', () => {
  assert.equal(validateGoalInput({ title: '', date: '2027-06-01' }).valid, false);
  assert.equal(validateGoalInput({ title: 'X'.repeat(46), date: '2027-06-01' }).valid, false);
  assert.equal(validateGoalInput({ title: 'Run Half Marathon', date: '2027-02-30' }).valid, false);
  assert.equal(validateGoalInput({ title: 'Run Half Marathon', date: '2027-05-12' }).valid, true);
});

test('isValidEmail accepts standard addresses and rejects malformed inputs', () => {
  assert.equal(isValidEmail('founder@fixate.app'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('user@domain'), false);
});

test('generateAirportCode maps well-known destinations and falls back cleanly', () => {
  assert.equal(generateAirportCode('Kyoto Autumn'), 'KIX');
  assert.equal(generateAirportCode('Zurich Retreat'), 'ZRH');
  assert.equal(generateAirportCode('Lisbon Spring'), 'LIS');
  assert.equal(generateAirportCode('Go'), 'DST');
});

test('createGoalItem assigns tactile pin color and note tint defaults', () => {
  const item = createGoalItem({
    title: 'Save $50k',
    date: '2027-09-01',
    bucket: 'wealth',
    style: 'plaque',
    metric: '$50,000',
    existingCount: 2,
  });
  assert.equal(item.pinColor, 'brass');
  assert.equal(item.noteTint, 'cream');
  assert.equal(item.metric, '$50,000');
  assert.equal(item.reached, false);
  assert.ok(item.mobile.y >= 32 && item.mobile.y <= 88);
  assert.ok(item.laptop.y >= 38 && item.laptop.y <= 85);
});

test('applyAutoLayout rearranges both devices without mutating originals', () => {
  const g1 = createGoalItem({ title: 'One', date: '2027-03-01', bucket: 'fitness', style: 'bib', existingCount: 0 });
  const g2 = createGoalItem({ title: 'Two', date: '2027-04-01', bucket: 'discipline', style: 'note', existingCount: 1 });
  const updated = applyAutoLayout([g1, g2], 'both', 1);
  assert.notDeepEqual(updated[0].mobile, g1.mobile);
  assert.notDeepEqual(updated[0].laptop, g1.laptop);
  assert.equal(updated.length, 2);
});

test('8-goal layouts clear the title plaque and distribute into clean 2x4 / 4x2 grids', () => {
  const mobile8 = generateAutoLayout(8, 'mobile');
  const laptop8 = generateAutoLayout(8, 'laptop');
  assert.equal(mobile8.length, 8);
  assert.equal(laptop8.length, 8);
  for (const pos of mobile8) {
    assert.ok(pos.y >= 39, `mobile pin y=${pos.y} should stay below title plaque`);
    assert.ok(pos.scale <= 0.75, `mobile 8-pin scale=${pos.scale} should stay compact`);
  }
  for (const pos of laptop8) {
    assert.ok(pos.y >= 46, `laptop pin y=${pos.y} should stay below title plaque`);
    assert.ok(pos.scale <= 0.85, `laptop 8-pin scale=${pos.scale} should stay compact`);
  }
});

test('9-goal default layouts form balanced 3x3 grids below the title plaque and map Alaska to ANC', () => {
  assert.equal(generateAirportCode('Alaska'), 'ANC');
  assert.equal(generateAirportCode('Denali Trek'), 'ANC');
  assert.equal(generateAirportCode('Juneau Glacier'), 'JNU');

  const mobile9 = generateAutoLayout(9, 'mobile');
  const laptop9 = generateAutoLayout(9, 'laptop');
  assert.equal(mobile9.length, 9);
  assert.equal(laptop9.length, 9);
  for (const pos of mobile9) {
    assert.ok(pos.y >= 38 && pos.y <= 88, `mobile 9-pin y=${pos.y} out of safe range`);
  }
  for (const pos of laptop9) {
    assert.ok(pos.y >= 44 && pos.y <= 86, `laptop 9-pin y=${pos.y} out of safe range`);
  }
});

test('stripEphemeralImages removes browser-fetched blob/http images while keeping local assets and uploads', () => {
  const local = createGoalItem({
    title: 'Kyoto',
    date: '2027-10-05',
    bucket: 'travel',
    style: 'polaroid',
    imageUrl: '/src/assets/images/arc_kyoto_bamboo_1798683264491.jpg',
    existingCount: 0,
  });
  const blobFetched = createGoalItem({
    title: 'Trip to Mumbai',
    date: '2027-11-01',
    bucket: 'travel',
    style: 'polaroid',
    imageUrl: 'blob:http://localhost:3000/abc-123',
    isEphemeralImage: true,
    existingCount: 1,
  });
  const uploaded = createGoalItem({
    title: 'Custom',
    date: '2027-08-01',
    bucket: 'discipline',
    style: 'polaroid',
    imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
    existingCount: 2,
  });
  const httpFetched = createGoalItem({
    title: 'External',
    date: '2027-09-01',
    bucket: 'travel',
    style: 'polaroid',
    imageUrl: 'https://upload.wikimedia.org/test.jpg',
    existingCount: 3,
  });

  const stripped = stripEphemeralImages([local, blobFetched, uploaded, httpFetched]);
  assert.equal(stripped[0].imageUrl, '/src/assets/images/arc_kyoto_bamboo_1798683264491.jpg');
  assert.equal(stripped[1].imageUrl, undefined);
  assert.equal(stripped[2].imageUrl, 'data:image/png;base64,iVBORw0KGgo=');
  assert.equal(stripped[3].imageUrl, undefined);
});
