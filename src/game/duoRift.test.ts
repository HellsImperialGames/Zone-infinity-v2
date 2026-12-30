import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDuoRiftPayout,
  DUO_DIFFICULTY_DEFINITIONS,
  DUO_RIFT_REWARD_LABEL,
  DUO_RIFT_REWARD_RATE,
  expSmoothFactor,
  getDuoDifficultyDef,
  getDuoProjectileOffsets,
  scaleDuoEnemyStats,
} from './duoRift';

test('DUO RIFT reward rate is fixed at 0.75x with exact label copy', () => {
  assert.equal(DUO_RIFT_REWARD_RATE, 0.75);
  assert.equal(DUO_RIFT_REWARD_LABEL, 'Co-Op Reward Rate: 0.75x Cryogon Shards');
});

test('calculateDuoRiftPayout always floors rawShards * 0.75', () => {
  assert.equal(calculateDuoRiftPayout(100), 75);
  assert.equal(calculateDuoRiftPayout(101), 75);
  assert.equal(calculateDuoRiftPayout(3), 2);
  assert.equal(calculateDuoRiftPayout(1), 0);
  assert.equal(calculateDuoRiftPayout(0), 0);
  assert.equal(calculateDuoRiftPayout(-50), 0);
  assert.equal(calculateDuoRiftPayout(1000), 750);
  assert.equal(calculateDuoRiftPayout(NaN), 0);
});

test('3 difficulty choices match exact stat multipliers and flags', () => {
  assert.equal(DUO_DIFFICULTY_DEFINITIONS.length, 3);

  const standard = getDuoDifficultyDef('standard');
  assert.equal(standard.hpMult, 1.0);
  assert.equal(standard.speedMult, 1.0);
  assert.equal(standard.damageMult, 1.0);
  assert.equal(standard.extraProjectiles, false);
  assert.equal(standard.aggressiveBosses, false);

  const overdrive = getDuoDifficultyDef('overdrive');
  assert.equal(overdrive.hpMult, 1.4);
  assert.equal(overdrive.speedMult, 1.4);
  assert.equal(overdrive.extraProjectiles, true);
  assert.equal(overdrive.aggressiveBosses, false);

  const nightmare = getDuoDifficultyDef('nightmare');
  assert.equal(nightmare.hpMult, 2.0);
  assert.equal(nightmare.damageMult, 2.0);
  assert.equal(nightmare.extraProjectiles, true);
  assert.equal(nightmare.aggressiveBosses, true);
  assert.ok(nightmare.bossCooldownMult < standard.bossCooldownMult);
});

test('scaleDuoEnemyStats scales HP, speed, and damage per difficulty', () => {
  const s = scaleDuoEnemyStats(100, 100, 20, 'standard');
  assert.deepEqual(s, { hp: 100, speed: 100, damage: 20 });

  const o = scaleDuoEnemyStats(100, 100, 20, 'overdrive');
  assert.equal(o.hp, 140);
  assert.equal(o.speed, 140);

  const n = scaleDuoEnemyStats(100, 100, 20, 'nightmare');
  assert.equal(n.hp, 200);
  assert.equal(n.damage, 40);
});

test('getDuoProjectileOffsets adds extra projectiles in Overdrive and Nightmare only', () => {
  assert.deepEqual(getDuoProjectileOffsets([0], 'standard'), [0]);
  assert.equal(getDuoProjectileOffsets([0], 'overdrive').length, 3);
  assert.equal(getDuoProjectileOffsets([-0.15, 0, 0.15], 'nightmare').length, 5);
});

test('expSmoothFactor is bounded and monotonic with dt', () => {
  assert.equal(expSmoothFactor(10, 0), 0);
  const f1 = expSmoothFactor(10, 0.016);
  const f2 = expSmoothFactor(10, 0.032);
  assert.ok(f1 > 0 && f1 < f2 && f2 < 1);
});
