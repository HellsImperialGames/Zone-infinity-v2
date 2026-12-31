import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultSave,
  GUEST_FRIENDS_STORAGE_KEY,
  GUEST_SAVE_STORAGE_KEY,
  isSaveDataEmpty,
  mergeFriendsLists,
  mergeSaveData,
  resolveAccountLoginState,
} from './storage';

test('guest storage keys use dedicated isolated names', () => {
  assert.equal(GUEST_SAVE_STORAGE_KEY, 'zone_infinity_guest_save');
  assert.equal(GUEST_FRIENDS_STORAGE_KEY, 'zone_infinity_guest_friends');
});

test('resolveAccountLoginState loads ONLY cloud data for existing account (no leakage from guest/other account)', () => {
  const accountASave = createDefaultSave();
  accountASave.cryogons = 999999;
  accountASave.unlockedWeapons = ['plasma_blade', 'singularity_rail'];
  accountASave.unlockedSkins = ['cryo', 'starforged_seraph'];
  accountASave.upgrades.bladeDmg = 12;

  const accountBSave = createDefaultSave();
  accountBSave.cryogons = 500;
  accountBSave.unlockedWeapons = ['plasma_blade'];
  accountBSave.unlockedSkins = ['cryo'];
  accountBSave.upgrades.bladeDmg = 1;

  const resolved = resolveAccountLoginState({
    cloudSave: accountBSave,
    cloudFriends: [{ username: 'FriendB', addedAt: 10 }],
    isNewSignup: false,
    guestSave: accountASave,
    guestFriends: [{ username: 'FriendA', addedAt: 5 }],
  });

  assert.equal(resolved.save.cryogons, 500);
  assert.deepEqual(resolved.save.unlockedWeapons, ['plasma_blade']);
  assert.deepEqual(resolved.save.unlockedSkins, ['cryo']);
  assert.equal(resolved.save.upgrades.bladeDmg, 1);
  assert.deepEqual(resolved.friends, [{ username: 'FriendB', addedAt: 10 }]);
  assert.equal(resolved.shouldUploadToCloud, false);
  assert.equal(resolved.shouldClearGuestStorage, false);
});

test('resolveAccountLoginState migrates guest storage ONCE on new signup and flags clear', () => {
  const guestSave = createDefaultSave();
  guestSave.cryogons = 1200;
  guestSave.unlockedWeapons = ['plasma_blade', 'twin_daggers'];

  const resolved = resolveAccountLoginState({
    cloudSave: null,
    cloudFriends: [],
    isNewSignup: true,
    guestSave,
    guestFriends: [{ username: 'Buddy', addedAt: 123 }],
  });

  assert.equal(resolved.save.cryogons, 1200);
  assert.deepEqual(resolved.save.unlockedWeapons, ['plasma_blade', 'twin_daggers']);
  assert.deepEqual(resolved.friends, [{ username: 'Buddy', addedAt: 123 }]);
  assert.equal(resolved.shouldUploadToCloud, true);
  assert.equal(resolved.shouldClearGuestStorage, true);
});

test('resolveAccountLoginState initializes clean defaults when existing account has empty cloud row', () => {
  const leftoverGuest = createDefaultSave();
  leftoverGuest.cryogons = 50000;

  const resolved = resolveAccountLoginState({
    cloudSave: null,
    cloudFriends: [],
    isNewSignup: false,
    guestSave: leftoverGuest,
    guestFriends: [{ username: 'StaleFriend', addedAt: 1 }],
  });

  assert.equal(resolved.save.cryogons, 0);
  assert.deepEqual(resolved.save.unlockedWeapons, ['plasma_blade']);
  assert.deepEqual(resolved.friends, []);
  assert.equal(resolved.shouldUploadToCloud, true);
  assert.equal(resolved.shouldClearGuestStorage, false);
});

test('isSaveDataEmpty identifies null, undefined, and empty objects', () => {
  assert.equal(isSaveDataEmpty(null), true);
  assert.equal(isSaveDataEmpty(undefined), true);
  assert.equal(isSaveDataEmpty({}), true);
  assert.equal(isSaveDataEmpty([]), true);
  assert.equal(isSaveDataEmpty({ cryogons: 0 }), false);
});

test('mergeSaveData never wipes local progress when cloud save is fresh/zeroed', () => {
  const local = createDefaultSave();
  local.cryogons = 42000;
  local.highestZone = 9;
  local.highestZoneNightmare = 6;
  local.highestZoneExtraction = 4;
  local.totalKills = 350;
  local.totalRuns = 12;
  local.upgrades.maxHp = 5;
  local.upgrades.bladeDmg = 4;
  local.unlockedSkins = ['cryo', 'void_phantom', 'solar_core'];
  local.selectedSkin = 'solar_core';
  local.unlockedWeapons = ['plasma_blade', 'scatter_blaster', 'soulreaper_scythe'];
  local.selectedWeapon = 'soulreaper_scythe';
  local.claimedAchievements = ['first_blood', 'cryo_warlord'];
  local.redeemedCodes = ['ZONEINFINITY'];
  local.dailyQuests.quests[0].progress = 75;
  local.dailyQuests.quests[0].claimed = true;

  const emptyCloud = createDefaultSave();
  const merged = mergeSaveData(local, emptyCloud);

  assert.equal(merged.cryogons, 42000);
  assert.equal(merged.highestZone, 9);
  assert.equal(merged.highestZoneNightmare, 6);
  assert.equal(merged.highestZoneExtraction, 4);
  assert.equal(merged.totalKills, 350);
  assert.equal(merged.totalRuns, 12);
  assert.equal(merged.upgrades.maxHp, 5);
  assert.equal(merged.upgrades.bladeDmg, 4);
  assert.deepEqual(new Set(merged.unlockedSkins), new Set(['cryo', 'void_phantom', 'solar_core']));
  assert.equal(merged.selectedSkin, 'solar_core');
  assert.deepEqual(
    new Set(merged.unlockedWeapons),
    new Set(['plasma_blade', 'scatter_blaster', 'soulreaper_scythe'])
  );
  assert.equal(merged.selectedWeapon, 'soulreaper_scythe');
  assert.deepEqual(new Set(merged.claimedAchievements), new Set(['first_blood', 'cryo_warlord']));
  assert.deepEqual(merged.redeemedCodes, ['ZONEINFINITY']);
  const q0 = merged.dailyQuests.quests.find((q) => q.id === local.dailyQuests.quests[0].id);
  assert.equal(q0?.progress, 75);
  assert.equal(q0?.claimed, true);
});

test('mergeSaveData takes max stats and union of unlocks from both local and cloud', () => {
  const local = createDefaultSave();
  local.cryogons = 15000;
  local.highestZone = 7;
  local.upgrades.bladeDmg = 6;
  local.upgrades.moveSpeed = 2;
  local.unlockedSkins = ['cryo', 'glacier_paladin'];
  local.unlockedWeapons = ['plasma_blade', 'twin_daggers'];
  local.claimedAchievements = ['first_blood'];
  local.redeemedCodes = ['CRYO100'];

  const cloud = createDefaultSave();
  cloud.cryogons = 98000;
  cloud.highestZone = 11;
  cloud.upgrades.bladeDmg = 3;
  cloud.upgrades.moveSpeed = 8;
  cloud.unlockedSkins = ['cryo', 'starforged_seraph'];
  cloud.selectedSkin = 'starforged_seraph';
  cloud.unlockedWeapons = ['plasma_blade', 'nova_starblade'];
  cloud.selectedWeapon = 'nova_starblade';
  cloud.claimedAchievements = ['beyond_infinity'];
  cloud.redeemedCodes = ['AURORA'];

  const merged = mergeSaveData(local, cloud);

  assert.equal(merged.cryogons, 98000);
  assert.equal(merged.highestZone, 11);
  assert.equal(merged.upgrades.bladeDmg, 6);
  assert.equal(merged.upgrades.moveSpeed, 8);
  assert.deepEqual(
    new Set(merged.unlockedSkins),
    new Set(['cryo', 'glacier_paladin', 'starforged_seraph'])
  );
  assert.equal(merged.selectedSkin, 'starforged_seraph');
  assert.deepEqual(
    new Set(merged.unlockedWeapons),
    new Set(['plasma_blade', 'twin_daggers', 'nova_starblade'])
  );
  assert.equal(merged.selectedWeapon, 'nova_starblade');
  assert.deepEqual(new Set(merged.claimedAchievements), new Set(['first_blood', 'beyond_infinity']));
  assert.deepEqual(new Set(merged.redeemedCodes), new Set(['CRYO100', 'AURORA']));
});

test('mergeFriendsLists deduplicates case-insensitively and preserves earliest timestamp', () => {
  const merged = mergeFriendsLists(
    [
      { username: 'NovaRanger', addedAt: 200 },
      { username: 'CryoAce', addedAt: 100 },
    ],
    [
      { username: 'novaranger', addedAt: 50 },
      { username: 'VexHunter', addedAt: 300 },
    ]
  );
  assert.equal(merged.length, 3);
  const nova = merged.find((f) => f.username.toLowerCase() === 'novaranger');
  assert.equal(nova?.addedAt, 50);
});
