import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildSearchQueries,
  cleanImageSearchQuery,
  isEphemeralImageUrl,
  scorePhotoCandidate,
} from './imageSearch';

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

test('buildSearchQueries tailors queries by card style', () => {
  assert.deepEqual(buildSearchQueries('Trip to Paris', 'boarding'), [
    'Paris landmark',
    'Paris',
    'Paris skyline',
  ]);
  assert.deepEqual(buildSearchQueries('Berlin Half', 'bib'), [
    'Berlin Half marathon',
    'Berlin Half running',
    'Berlin Half',
  ]);
  assert.equal(buildSearchQueries('Tokyo', 'cutout')[0], 'Tokyo isolated');
});

test('scorePhotoCandidate prefers high-res format-matched photos and rejects junk', () => {
  const mapPage = {
    title: 'File:Paris_locator_map.png',
    index: 0,
    imageinfo: [{ thumburl: 'https://x/a.png', mime: 'image/png', width: 1400, height: 1000 }],
  };
  assert.equal(scorePhotoCandidate(mapPage, 'Paris', 'boarding'), -1);

  const landscapePhoto = {
    title: 'File:Paris_skyline_sunset.jpg',
    index: 1,
    imageinfo: [{ thumburl: 'https://x/b.jpg', mime: 'image/jpeg', width: 1600, height: 1000 }],
  };
  const skinnyPortrait = {
    title: 'File:Paris_tall.jpg',
    index: 1,
    imageinfo: [{ thumburl: 'https://x/c.jpg', mime: 'image/jpeg', width: 700, height: 1200 }],
  };

  assert.ok(
    scorePhotoCandidate(landscapePhoto, 'Paris', 'boarding') >
      scorePhotoCandidate(skinnyPortrait, 'Paris', 'boarding')
  );
  assert.ok(
    scorePhotoCandidate(skinnyPortrait, 'Paris', 'poster') > 0
  );
});
