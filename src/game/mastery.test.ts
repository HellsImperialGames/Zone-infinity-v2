import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addWeaponMasteryXp,
  canEvolveWeapon,
  createDefaultMasteryMap,
  createDefaultWeaponMastery,
  getMasteryBonusPercent,
  getMasteryDamageMultiplier,
  getXpToNextLevel,
  MASTERY_MAX_LEVEL,
  mergeWeaponMasteryMaps,
} from './mastery';

test('getXpToNextLevel matches exact tiered exponential formulas for all 7 weapons', () => {
  for (const level of [1, 10, 25, 49]) {
    assert.equal(getXpToNextLevel('plasma_blade', level), Math.floor(120 * Math.pow(1.075, level)));
    assert.equal(getXpToNextLevel('twin_daggers', level), Math.floor(180 * Math.pow(1.08, level)));
    assert.equal(getXpToNextLevel('scatter_blaster', level), Math.floor(260 * Math.pow(1.085, level)));
    assert.equal(getXpToNextLevel('solar_hammer', level), Math.floor(380 * Math.pow(1.09, level)));
    assert.equal(getXpToNextLevel('soulreaper_scythe', level), Math.floor(520 * Math.pow(1.095, level)));
    assert.equal(getXpToNextLevel('nova_starblade', level), Math.floor(720 * Math.pow(1.1, level)));
    assert.equal(getXpToNextLevel('singularity_rail', level), Math.floor(1000 * Math.pow(1.105, level)));
  }
});

test('addWeaponMasteryXp levels up across thresholds and caps cleanly at Lv 50', () => {
  const start = createDefaultWeaponMastery();
  const needed1 = getXpToNextLevel('plasma_blade', 1);
  const needed2 = getXpToNextLevel('plasma_blade', 2);

  const step1 = addWeaponMasteryXp(start, 'plasma_blade', needed1 + 15);
  assert.equal(step1.entry.masteryLevel, 2);
  assert.equal(step1.entry.masteryXP, 15);
  assert.equal(step1.levelsGained, 1);
  assert.equal(step1.reachedMax, false);

  const step2 = addWeaponMasteryXp(step1.entry, 'plasma_blade', needed2 - 15);
  assert.equal(step2.entry.masteryLevel, 3);
  assert.equal(step2.entry.masteryXP, 0);

  const maxStep = addWeaponMasteryXp(
    { masteryLevel: 49, masteryXP: 0, evolved: false },
    'plasma_blade',
    999_999
  );
  assert.equal(maxStep.entry.masteryLevel, MASTERY_MAX_LEVEL);
  assert.equal(maxStep.entry.masteryXP, 0);
  assert.equal(maxStep.reachedMax, true);
  assert.equal(maxStep.entry.evolved, false);

  // Already maxed should not overflow or gain levels
  const afterMax = addWeaponMasteryXp(maxStep.entry, 'plasma_blade', 500);
  assert.equal(afterMax.entry.masteryLevel, 50);
  assert.equal(afterMax.entry.masteryXP, 0);
  assert.equal(afterMax.levelsGained, 0);
});

test('getMasteryDamageMultiplier scales +0.4% per level, +35% evolved, and normalizes to 1.0x in Fair 1v1', () => {
  assert.equal(getMasteryDamageMultiplier({ masteryLevel: 1, masteryXP: 0, evolved: false }), 1);
  assert.equal(getMasteryBonusPercent({ masteryLevel: 1, masteryXP: 0, evolved: false }), 0);

  const lv50 = { masteryLevel: 50, masteryXP: 0, evolved: false };
  assert.ok(Math.abs(getMasteryDamageMultiplier(lv50) - 1.196) < 1e-6);
  assert.equal(getMasteryBonusPercent(lv50), 19.6);

  const evolved = { masteryLevel: 50, masteryXP: 0, evolved: true };
  assert.equal(getMasteryDamageMultiplier(evolved), 1.35);
  assert.equal(getMasteryBonusPercent(evolved), 35);

  // Fair 1v1 normalization
  assert.equal(getMasteryDamageMultiplier(lv50, true), 1);
  assert.equal(getMasteryDamageMultiplier(evolved, true), 1);
});

test('canEvolveWeapon only returns true at Lv 50 before evolution', () => {
  assert.equal(canEvolveWeapon(undefined), false);
  assert.equal(canEvolveWeapon({ masteryLevel: 49, masteryXP: 999, evolved: false }), false);
  assert.equal(canEvolveWeapon({ masteryLevel: 50, masteryXP: 0, evolved: false }), true);
  assert.equal(canEvolveWeapon({ masteryLevel: 50, masteryXP: 0, evolved: true }), false);
});

test('mergeWeaponMasteryMaps keeps higher level, higher XP on tie, and union of evolved flags', () => {
  const local = createDefaultMasteryMap();
  const cloud = createDefaultMasteryMap();

  local.plasma_blade = { masteryLevel: 18, masteryXP: 25, evolved: false };
  cloud.plasma_blade = { masteryLevel: 12, masteryXP: 90, evolved: false };

  local.twin_daggers = { masteryLevel: 20, masteryXP: 100, evolved: false };
  cloud.twin_daggers = { masteryLevel: 20, masteryXP: 240, evolved: false };

  local.nova_starblade = { masteryLevel: 45, masteryXP: 50, evolved: false };
  cloud.nova_starblade = { masteryLevel: 50, masteryXP: 0, evolved: true };

  local.solar_hammer = { masteryLevel: 50, masteryXP: 0, evolved: true };
  cloud.solar_hammer = { masteryLevel: 30, masteryXP: 400, evolved: false };

  const merged = mergeWeaponMasteryMaps(local, cloud);
  assert.deepEqual(merged.plasma_blade, { masteryLevel: 18, masteryXP: 25, evolved: false });
  assert.deepEqual(merged.twin_daggers, { masteryLevel: 20, masteryXP: 240, evolved: false });
  assert.deepEqual(merged.nova_starblade, { masteryLevel: 50, masteryXP: 0, evolved: true });
  assert.deepEqual(merged.solar_hammer, { masteryLevel: 50, masteryXP: 0, evolved: true });
});
