import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_ACCESS_PRICE_USD,
  DEFAULT_ENTITLEMENT,
  STARTER_EXPORT_LIMIT,
  checkExportAccess,
  isStyleLocked,
  isThemeLocked,
  isValidPaymentId,
  type EntitlementState,
} from './entitlement';

test('starter allows Pinboard Gallery White & Charcoal Grid up to export limit', () => {
  assert.equal(STARTER_EXPORT_LIMIT, 2);
  assert.equal(ALL_ACCESS_PRICE_USD, 2.99);
  assert.equal(isStyleLocked('pinboard', DEFAULT_ENTITLEMENT), false);
  assert.equal(isThemeLocked('drafting_white', 'pinboard', DEFAULT_ENTITLEMENT), false);
  assert.equal(isThemeLocked('blueprint_blue', 'pinboard', DEFAULT_ENTITLEMENT), false);

  const ok = checkExportAccess({
    boardStyle: 'pinboard',
    theme: 'drafting_white',
    entitlement: DEFAULT_ENTITLEMENT,
    downloadsUsed: 1,
  });
  assert.equal(ok.allowed, true);
  assert.equal(ok.exportsRemaining, 1);

  const blocked = checkExportAccess({
    boardStyle: 'pinboard',
    theme: 'drafting_white',
    entitlement: DEFAULT_ENTITLEMENT,
    downloadsUsed: 2,
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.reason, 'limit_reached');
  assert.equal(blocked.exportsRemaining, 0);
});

test('starter blocks locked styles and designer surfaces before export', () => {
  assert.equal(isStyleLocked('scrapbook', DEFAULT_ENTITLEMENT), true);
  assert.equal(isThemeLocked('mat_green', 'pinboard', DEFAULT_ENTITLEMENT), true);

  const styleBlocked = checkExportAccess({
    boardStyle: 'scrapbook',
    theme: 'drafting_white',
    entitlement: DEFAULT_ENTITLEMENT,
    downloadsUsed: 0,
  });
  assert.equal(styleBlocked.allowed, false);
  assert.equal(styleBlocked.reason, 'locked_style');

  const themeBlocked = checkExportAccess({
    boardStyle: 'pinboard',
    theme: 'oxblood',
    entitlement: DEFAULT_ENTITLEMENT,
    downloadsUsed: 0,
  });
  assert.equal(themeBlocked.allowed, false);
  assert.equal(themeBlocked.reason, 'locked_theme');
});

test('all_access unlocks every style, theme, and unlimited exports', () => {
  const fullPass: EntitlementState = {
    tier: 'all_access',
    unlockedStyles: ['pinboard', 'scrapbook', 'mood_wall', 'gallery_frame'],
    exportLimit: null,
  };

  assert.equal(isStyleLocked('gallery_frame', fullPass), false);
  assert.equal(isThemeLocked('oxblood', 'pinboard', fullPass), false);

  const check = checkExportAccess({
    boardStyle: 'gallery_frame',
    theme: 'oxblood',
    entitlement: fullPass,
    downloadsUsed: 999,
  });
  assert.equal(check.allowed, true);
  assert.equal(check.exportsRemaining, 'unlimited');
});

test('isValidPaymentId validates Dodo payment references safely', () => {
  assert.equal(isValidPaymentId('pay_0abc123XYZ'), true);
  assert.equal(isValidPaymentId(''), false);
  assert.equal(isValidPaymentId('bad id with spaces'), false);
  assert.equal(isValidPaymentId('a'.repeat(120)), false);
});
