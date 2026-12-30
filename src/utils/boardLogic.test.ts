import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyAutoLayout,
  calculateDaysLeft,
  clampPlacement,
  createGoalItem,
  formatDaysLeftLabel,
  generateAirportCode,
  isValidEmail,
  sanitizeBoardTitle,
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
  assert.equal(mobile.x, 18);
  assert.equal(mobile.y, 88);
  assert.equal(mobile.rotation, 16);
  assert.equal(mobile.scale, 1.5);
  assert.equal(mobile.zIndex, 1);

  const laptop = clampPlacement(
    { x: 99, y: 10, rotation: -30, scale: 0.2, zIndex: 4 },
    'laptop'
  );
  assert.equal(laptop.x, 88);
  assert.equal(laptop.y, 38);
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
