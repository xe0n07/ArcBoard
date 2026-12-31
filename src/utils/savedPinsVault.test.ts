import assert from 'node:assert/strict';
import test from 'node:test';
import type { GoalItem } from '../types';
import {
  decodePinsFromCookie,
  encodePinsForCookie,
  mergeSavedPins,
  savedPinsToGoals,
  toSavedPinRecord,
} from './savedPinsVault';

const SAMPLE_GOAL: GoalItem = {
  id: 'g-tokyo',
  title: 'Trip to Tokyo',
  date: 'Oct 2027',
  bucket: 'travel',
  style: 'boarding',
  pinColor: 'obsidian',
  noteTint: 'cream',
  metric: '10 days',
  subtitle: 'Shibuya & Kyoto',
  imageUrl: 'blob:https://arcboard.archid.tech/ephemeral-123',
  isEphemeralImage: true,
  cutoutMode: 'full',
  reached: false,
  mobile: { x: 30, y: 40, rotation: -3, scale: 1, zIndex: 2 },
  laptop: { x: 60, y: 50, rotation: 2, scale: 1.05, zIndex: 3 },
};

test('toSavedPinRecord strips images and layout coordinates', () => {
  const rec = toSavedPinRecord(SAMPLE_GOAL, 1700000000000);
  assert.equal(rec.title, 'Trip to Tokyo');
  assert.equal(rec.metric, '10 days');
  assert.equal(rec.style, 'boarding');
  assert.equal('imageUrl' in rec, false);
  assert.equal('mobile' in rec, false);
  assert.equal('laptop' in rec, false);
});

test('mergeSavedPins deduplicates matching pins and keeps newest on top', () => {
  const oldRec = toSavedPinRecord(
    { ...SAMPLE_GOAL, subtitle: 'Old note' },
    1000
  );
  const secondGoal: GoalItem = {
    ...SAMPLE_GOAL,
    id: 'g-marathon',
    title: 'Run a marathon',
    bucket: 'fitness',
    style: 'bib',
    metric: '42.2 km',
  };
  const updatedFirst: GoalItem = {
    ...SAMPLE_GOAL,
    subtitle: 'Updated note',
  };

  const merged = mergeSavedPins([oldRec], [updatedFirst, secondGoal], 2000);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].subtitle, 'Updated note');
  assert.equal(merged[1].title, 'Run a marathon');
});

test('cookie mirror round-trips saved pins cleanly within budget', () => {
  const pins = mergeSavedPins(
    [],
    [
      SAMPLE_GOAL,
      {
        ...SAMPLE_GOAL,
        id: 'g-quote',
        title: 'Build calmly every day',
        style: 'note',
        tileKind: 'quote',
        bucket: 'discipline',
        metric: '',
        subtitle: '2027 Rule',
      },
    ],
    1700000000000
  );

  const encoded = encodePinsForCookie(pins);
  assert.ok(encoded && encoded.length > 0 && encoded.length <= 3600);

  const decoded = decodePinsFromCookie(encoded);
  assert.equal(decoded.length, 2);
  assert.equal(decoded[0].title, 'Trip to Tokyo');
  assert.equal(decoded[1].tileKind, 'quote');
  assert.equal(decoded[1].subtitle, '2027 Rule');
});

test('savedPinsToGoals restores balanced mobile and laptop placements', () => {
  const rec = toSavedPinRecord(SAMPLE_GOAL, 1700000000000);
  const restored = savedPinsToGoals([rec], 0);
  assert.equal(restored.length, 1);
  assert.equal(restored[0].title, 'Trip to Tokyo');
  assert.equal(restored[0].imageUrl, undefined);
  assert.ok(restored[0].mobile.x > 0 && restored[0].mobile.y > 0);
  assert.ok(restored[0].laptop.x > 0 && restored[0].laptop.y > 0);
});
