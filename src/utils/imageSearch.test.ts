import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanImageSearchQuery, isEphemeralImageUrl } from './imageSearch';

test('cleanImageSearchQuery strips filler verbs and year suffixes', () => {
  assert.equal(cleanImageSearchQuery('Trip to Mumbai'), 'Mumbai');
  assert.equal(cleanImageSearchQuery('Visit Kyoto in 2027'), 'Kyoto');
  assert.equal(cleanImageSearchQuery('Buy my dream car'), 'dream car');
  assert.equal(cleanImageSearchQuery('Travel to Lisbon trip'), 'Lisbon');
});

test('isEphemeralImageUrl identifies blob and remote URLs as ephemeral', () => {
  assert.equal(isEphemeralImageUrl('blob:https://arcboard.archid.tech/123'), true);
  assert.equal(isEphemeralImageUrl('https://upload.wikimedia.org/photo.jpg'), true);
  assert.equal(isEphemeralImageUrl('/src/assets/images/arc_kyoto.jpg'), false);
  assert.equal(isEphemeralImageUrl('data:image/png;base64,abc'), false);
  assert.equal(isEphemeralImageUrl(undefined), false);
});
