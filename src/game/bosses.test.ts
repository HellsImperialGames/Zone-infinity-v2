import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_DEFINITIONS,
  BOSS_FORM2_HP_MULT,
  BOSS_TRANSFORM_DURATION,
  computeCutsceneCameraZoom,
  computeDualBeamAngles,
  computeTransformFillRatio,
  getBossDefForZone,
  getBossForm2HpFromForm1,
  getBossIdForZone,
  getBossMaxHp,
  getBossMinionSpecs,
  getBossPayout,
  isBossZone,
  pointToSegmentDistance,
  shouldDefeatBoss,
  shouldTriggerTransformation,
} from './bosses';

test('boss zone mapping matches Kryos Z3, Vexor Z6, Helios Z9, Malakor Z10, Aurelion Z11, and Omega Z12+', () => {
  assert.equal(isBossZone(1), false);
  assert.equal(isBossZone(2), false);
  assert.equal(getBossIdForZone(3), 'kryos');
  assert.equal(getBossIdForZone(6), 'vexor');
  assert.equal(getBossIdForZone(9), 'helios');
  assert.equal(getBossIdForZone(10), 'malakor');
  assert.equal(getBossIdForZone(11), 'aurelion');
  assert.equal(getBossIdForZone(12), 'omega');
  assert.equal(getBossIdForZone(15), 'omega');
  assert.equal(getBossIdForZone(13), null);
});

test('all 6 bosses have exact Form 2 awakened names and titles', () => {
  assert.equal(BOSS_DEFINITIONS.kryos.form2.name, 'KRYOS, ABSOLUTE ZERO');
  assert.equal(BOSS_DEFINITIONS.kryos.form2.title, 'Avatar of the Permafrost');
  assert.equal(BOSS_DEFINITIONS.vexor.form2.name, 'VEXOR, ABYSSAL OVERLORD');
  assert.equal(BOSS_DEFINITIONS.vexor.form2.title, 'Lord of the Shattered Rift');
  assert.equal(BOSS_DEFINITIONS.helios.form2.name, 'HELIOS, SUPERNOVA PRIME');
  assert.equal(BOSS_DEFINITIONS.helios.form2.title, 'Heart of the Dying Star');
  assert.equal(BOSS_DEFINITIONS.malakor.form2.name, 'MALAKOR, HARBINGER OF SOULS');
  assert.equal(BOSS_DEFINITIONS.malakor.form2.title, 'Lord of the Eternal Crypt');
  assert.equal(BOSS_DEFINITIONS.aurelion.form2.name, 'AURELION, CELESTIAL ASCENDANT');
  assert.equal(BOSS_DEFINITIONS.aurelion.form2.title, 'Warden of the Starlight Rift');
  assert.equal(BOSS_DEFINITIONS.omega.form2.name, 'OMEGA, ETERNITY UNBOUND');
  assert.equal(BOSS_DEFINITIONS.omega.form2.title, 'Architect of Infinity');
});

test('Form 2 HP is exactly 1.4x Form 1 max HP', () => {
  for (const [zone, id] of [
    [3, 'kryos'],
    [6, 'vexor'],
    [9, 'helios'],
    [10, 'malakor'],
    [11, 'aurelion'],
    [12, 'omega'],
  ] as const) {
    const f1 = getBossMaxHp(id, zone, 'normal', 1);
    const f2 = getBossMaxHp(id, zone, 'normal', 2);
    assert.equal(f2, Math.round(f1 * BOSS_FORM2_HP_MULT));
    assert.equal(getBossForm2HpFromForm1(f1), f2);
    assert.ok(f2 > f1);
  }
});

test('transformation triggers only at Form 1 HP <= 0 and defeat only at Form 2 HP <= 0', () => {
  const f1Dead = { isBoss: true, bossForm: 1 as const, bossTransforming: false, hp: 0 };
  assert.equal(shouldTriggerTransformation(f1Dead), true);
  assert.equal(shouldDefeatBoss(f1Dead), false);

  const transforming = { isBoss: true, bossForm: 1 as const, bossTransforming: true, hp: 0 };
  assert.equal(shouldTriggerTransformation(transforming), false);
  assert.equal(shouldDefeatBoss(transforming), false);

  const f2Alive = { isBoss: true, bossForm: 2 as const, bossTransforming: false, hp: 1 };
  assert.equal(shouldTriggerTransformation(f2Alive), false);
  assert.equal(shouldDefeatBoss(f2Alive), false);

  const f2Dead = { isBoss: true, bossForm: 2 as const, bossTransforming: false, hp: 0 };
  assert.equal(shouldTriggerTransformation(f2Dead), false);
  assert.equal(shouldDefeatBoss(f2Dead), true);
});

test('each boss summons 2-3 biome minions matching its zone', () => {
  assert.equal(getBossDefForZone(3)?.id, 'kryos');
  assert.equal(getBossDefForZone(10)?.id, 'malakor');
  assert.equal(getBossDefForZone(11)?.id, 'aurelion');
  assert.equal(getBossDefForZone(12)?.id, 'omega');
  for (const id of ['kryos', 'vexor', 'helios', 'malakor', 'aurelion', 'omega'] as const) {
    const minions = getBossMinionSpecs(id);
    assert.ok(minions.length >= 2 && minions.length <= 3);
    const expectedBiome = BOSS_DEFINITIONS[id].biomeId;
    for (const m of minions) {
      assert.equal(m.biomeId, expectedBiome);
    }
  }
  assert.equal(getBossMinionSpecs('malakor').length, 3);
  assert.equal(getBossMinionSpecs('aurelion').length, 3);
  assert.ok(getBossMinionSpecs('omega').every((m) => m.isElite));
});

test('transform bar refill and camera zoom interpolate cleanly across 2.5s cutscene', () => {
  assert.equal(computeTransformFillRatio(0, BOSS_TRANSFORM_DURATION), 0);
  assert.equal(computeTransformFillRatio(0.4, BOSS_TRANSFORM_DURATION), 0);
  const mid = computeTransformFillRatio(1.4, BOSS_TRANSFORM_DURATION);
  assert.ok(mid > 0.3 && mid < 1);
  assert.equal(computeTransformFillRatio(BOSS_TRANSFORM_DURATION, BOSS_TRANSFORM_DURATION), 1);

  const zStart = computeCutsceneCameraZoom(0, BOSS_TRANSFORM_DURATION);
  const zMid = computeCutsceneCameraZoom(1.2, BOSS_TRANSFORM_DURATION);
  const zEnd = computeCutsceneCameraZoom(BOSS_TRANSFORM_DURATION, BOSS_TRANSFORM_DURATION);
  assert.equal(zStart, 1);
  assert.ok(zMid > 1.2);
  assert.equal(zEnd, 1);
});

test('dual rotating beams remain strictly opposite and segment collision is accurate', () => {
  const [a1, a2] = computeDualBeamAngles(0.5, 1.0, 2.0);
  assert.ok(Math.abs(Math.abs(a2 - a1) - Math.PI) < 0.0001);
  assert.equal(pointToSegmentDistance(50, 10, 0, 0, 100, 0), 10);
  assert.equal(pointToSegmentDistance(120, 0, 0, 0, 100, 0), 20);
});

test('massive Cryogon payout scales by mode and bonus multiplier', () => {
  const normal = getBossPayout('kryos', 3, 'normal', 1);
  const nightmare = getBossPayout('kryos', 3, 'nightmare', 1);
  const extraction = getBossPayout('kryos', 3, 'extraction', 1);
  assert.ok(normal >= 140);
  assert.equal(nightmare, normal * 2);
  assert.equal(extraction, Math.round(normal * 2.5));
});
