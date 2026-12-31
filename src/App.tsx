/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Hud } from './components/Hud';
import {
  CodesModal,
  ExtractionChoiceModal,
  GameOverModal,
  ModeSelectModal,
  PauseModal,
  SettingsModal,
  ShopModal,
} from './components/Modals';
import type { User } from '@supabase/supabase-js';
import { AuthModal } from './components/AuthModal';
import { FriendsModal } from './components/FriendsModal';
import { LoadingScreen } from './components/LoadingScreen';
import {
  DuoRiftHudOverlay,
  MpArenaHudOverlay,
  ZoneRushRivalBar,
} from './components/MultiplayerHud';
import {
  DuelPerkModal,
  MultiplayerHubModal,
  MultiplayerLobbyModal,
  MultiplayerResultModal,
  PlayChoiceModal,
} from './components/MultiplayerModal';
import { QuestsModal } from './components/QuestsModal';
import { RotatePrompt } from './components/RotatePrompt';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { injectPixelAppIcon } from './game/appIcon';
import { sound } from './game/audio';
import { DuoRiftEngine } from './game/duoRiftEngine';
import { ZoneInfinityEngine } from './game/engine';
import {
  addWeaponMasteryXp,
  canEvolveWeapon,
  createDefaultWeaponMastery,
  MASTERY_MAX_LEVEL,
  WEAPON_EVOLUTIONS,
} from './game/mastery';
import { MpArenaEngine } from './game/mpEngine';
import {
  generateRoomCode,
  getMpModeDef,
  ZoneMultiplayerSession,
  type RoomEliminatedPayload,
} from './game/multiplayer';
import {
  checkSupabaseConnection,
  getDisplayUsernameFromUser,
  getSupabaseClient,
  loadCloudSave,
  upsertCloudSave,
} from './game/supabase';
import {
  ACHIEVEMENT_DEFINITIONS,
  ensureFreshDailyQuests,
  getAchievementDef,
  getDailyQuestDef,
  hasClaimableRewards,
  isAchievementUnlocked,
  type RewardToast,
} from './game/quests';
import {
  clearGuestFriendsList,
  clearGuestSaveData,
  createDefaultSave,
  getUpgradeCost,
  hasGuestSaveData,
  loadGuestFriendsList,
  loadGuestSaveData,
  PROMO_CODES,
  resolveAccountLoginState,
  saveGuestFriendsList,
  saveGuestSaveData,
  SKIN_DEFINITIONS,
  UPGRADE_DEFINITIONS,
  WEAPON_DEFINITIONS,
  type FriendEntry,
} from './game/storage';
import type {
  AchievementId,
  DailyQuestId,
  DuelPerkId,
  DuoDifficulty,
  DuoRiftHudSnapshot,
  GameMode,
  GameSettings,
  HudSnapshot,
  MpArenaHudSnapshot,
  MpMatchResult,
  MpMode,
  MpPhase,
  MpPlayerMeta,
  SaveData,
  SkinId,
  UpgradeKey,
  WeaponId,
} from './game/types';

type ActiveModal =
  | null
  | 'play_choice'
  | 'mode_select'
  | 'mp_hub'
  | 'shop'
  | 'quests'
  | 'codes'
  | 'settings'
  | 'auth';

const INITIAL_HUD: HudSnapshot = {
  screen: 'TITLE_MENU',
  mode: 'normal',
  zone: 1,
  biomeId: 'glacier',
  biomeName: 'Glacier Outpost',
  isInfinite: false,
  hp: 100,
  maxHp: 100,
  wave: 1,
  totalWaves: 3,
  enemiesRemaining: 0,
  enemiesTotal: 0,
  enemiesDefeatedRun: 0,
  cryogonsTotal: 0,
  cryogonsRun: 0,
  cryogonsDropsRun: 0,
  cryogonsBonusRun: 0,
  unbankedCryogons: 0,
  extractHoldProgress: 0,
  dashCooldownRatio: 0,
  dashReady: true,
  comboCount: 0,
  highestZone: 0,
  highestZoneNightmare: 0,
  highestZoneExtraction: 0,
  newRecord: false,
  zoneBanner: null,
  eliteActive: false,
  overchargeTimer: 0,
  boss: null,
  bossCutscene: null,
  bossDefeat: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ZoneInfinityEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadGuestSaveData());
  const saveRef = useRef<SaveData>(save);
  const [friends, setFriends] = useState<FriendEntry[]>(() => loadGuestFriendsList());
  const friendsRef = useRef<FriendEntry[]>(friends);
  const [hud, setHud] = useState<HudSnapshot>({
    ...INITIAL_HUD,
    cryogonsTotal: save.cryogons,
    highestZone: save.highestZone,
    highestZoneNightmare: save.highestZoneNightmare,
    highestZoneExtraction: save.highestZoneExtraction,
  });
  const hudRef = useRef<HudSnapshot>(hud);
  useEffect(() => {
    hudRef.current = hud;
    const state =
      hud.screen === 'TITLE_MENU'
        ? 'title'
        : hud.screen === 'GAME_OVER'
          ? 'gameover'
          : hud.screen === 'PAUSED'
            ? 'paused'
            : 'playing';
    document.body.dataset.state = state;
  }, [hud]);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [showFriends, setShowFriends] = useState(false);
  const [extractToast, setExtractToast] = useState<{
    amount: number;
    zone: number;
    id: number;
  } | null>(null);

  const [activeToast, setActiveToast] = useState<RewardToast | null>(null);
  const toastQueueRef = useRef<RewardToast[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const toastIdRef = useRef(1);

  const showNextToast = useCallback(() => {
    if (toastTimerRef.current !== null) return;
    const next = toastQueueRef.current.shift() ?? null;
    setActiveToast(next);
    if (!next) return;
    sound.playAchievement();
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      showNextToast();
    }, 3400);
  }, []);

  const enqueueToasts = useCallback(
    (items: Omit<RewardToast, 'id'>[]) => {
      if (items.length === 0) return;
      for (const item of items) {
        toastQueueRef.current.push({
          ...item,
          id: toastIdRef.current++,
        });
      }
      showNextToast();
    },
    [showNextToast]
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const commitSave = useCallback(
    (updater: (prev: SaveData) => SaveData): SaveData => {
      const updated = updater(saveRef.current);
      const pendingToasts: Omit<RewardToast, 'id'>[] = [];
      let dailyChanged = false;
      const nextQuests = updated.dailyQuests.quests.map((q) => {
        const def = getDailyQuestDef(q.id);
        if (!q.notified && !q.claimed && q.progress >= def.target) {
          dailyChanged = true;
          pendingToasts.push({
            kind: 'quest',
            title: `Quest Complete: ${def.title}!`,
            subtitle: `+${def.reward.toLocaleString()} Cryogons ready to claim`,
            reward: def.reward,
          });
          return { ...q, notified: true };
        }
        return q;
      });

      const newlyNotifiedAch: AchievementId[] = [];
      for (const def of ACHIEVEMENT_DEFINITIONS) {
        if (
          !updated.notifiedAchievements.includes(def.id) &&
          isAchievementUnlocked(updated, def)
        ) {
          newlyNotifiedAch.push(def.id);
          pendingToasts.push({
            kind: 'achievement',
            title: `Achievement Unlocked: ${def.title}!`,
            subtitle: `+${def.reward.toLocaleString()} Cryogons ready to claim`,
            reward: def.reward,
          });
        }
      }

      const next: SaveData =
        dailyChanged || newlyNotifiedAch.length > 0
          ? {
              ...updated,
              dailyQuests: dailyChanged
                ? { ...updated.dailyQuests, quests: nextQuests }
                : updated.dailyQuests,
              notifiedAchievements:
                newlyNotifiedAch.length > 0
                  ? [...updated.notifiedAchievements, ...newlyNotifiedAch]
                  : updated.notifiedAchievements,
            }
          : updated;

      saveRef.current = next;
      // NEVER write a logged-in account's progress into guest storage!
      if (!authUserRef.current) {
        saveGuestSaveData(next);
      }
      setSave(next);
      if (pendingToasts.length > 0) {
        enqueueToasts(pendingToasts);
      }
      return next;
    },
    [enqueueToasts]
  );

  const bumpDailyQuest = useCallback(
    (id: DailyQuestId, value: number, mode: 'add' | 'max' = 'add') => {
      if (value <= 0) return;
      commitSave((prev) => {
        const fresh = ensureFreshDailyQuests(prev.dailyQuests);
        let changed = fresh !== prev.dailyQuests;
        const quests = fresh.quests.map((q) => {
          if (q.id !== id || q.claimed) return q;
          const def = getDailyQuestDef(q.id);
          const nextProg = Math.min(
            def.target,
            mode === 'max' ? Math.max(q.progress, value) : q.progress + value
          );
          if (nextProg !== q.progress) {
            changed = true;
            return { ...q, progress: nextProg };
          }
          return q;
        });
        if (!changed) return prev;
        return {
          ...prev,
          dailyQuests: {
            ...fresh,
            quests,
          },
        };
      });
    },
    [commitSave]
  );

  const [showLoading, setShowLoading] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !new URLSearchParams(window.location.search).has('autostart');
  });
  const handleLoadingComplete = useCallback(() => {
    setShowLoading(false);
  }, []);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const authUserRef = useRef<User | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [lastCloudSyncLabel, setLastCloudSyncLabel] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);
  const pendingSignupUserIdRef = useRef<string | null>(null);
  const prevScreenRef = useRef<HudSnapshot['screen']>('TITLE_MENU');

  // =============== MULTIPLAYER STATE ===============
  const mpSessionRef = useRef<ZoneMultiplayerSession | null>(null);
  const mpArenaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mpArenaEngineRef = useRef<MpArenaEngine | null>(null);
  const duoRiftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const duoRiftEngineRef = useRef<DuoRiftEngine | null>(null);

  const [mpPhase, setMpPhase] = useState<MpPhase>('idle');
  const [mpRoomCode, setMpRoomCode] = useState('');
  const [mpMode, setMpMode] = useState<MpMode>('duo_rift');
  const [mpDifficulty, setMpDifficulty] = useState<DuoDifficulty>('standard');
  const [mpIsHost, setMpIsHost] = useState(false);
  const [mpPlayers, setMpPlayers] = useState<MpPlayerMeta[]>([]);
  const [mpBusy, setMpBusy] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);

  const [mpMatchId, setMpMatchId] = useState('');
  const [mpMatchSeed, setMpMatchSeed] = useState(1);
  const [mpMatchStartAt, setMpMatchStartAt] = useState(0);
  const [mpLocalPerk, setMpLocalPerk] = useState<DuelPerkId | null>(null);
  const [mpRivalPerk, setMpRivalPerk] = useState<DuelPerkId | null>(null);
  const [mpRivalReady, setMpRivalReady] = useState(false);
  const [mpArenaHud, setMpArenaHud] = useState<MpArenaHudSnapshot | null>(null);
  const [duoRiftHud, setDuoRiftHud] = useState<DuoRiftHudSnapshot | null>(null);
  const [mpResult, setMpResult] = useState<MpMatchResult | null>(null);
  const [mpRivalRush, setMpRivalRush] = useState<{
    username: string;
    zone: number;
    hp: number;
    maxHp: number;
    alive: boolean;
    enemiesDefeated: number;
  } | null>(null);

  const mpPhaseRef = useRef<MpPhase>('idle');
  const mpModeRef = useRef<MpMode>('duo_rift');
  const mpDifficultyRef = useRef<DuoDifficulty>('standard');
  const mpMatchIdRef = useRef('');
  const mpPlayersRef = useRef<MpPlayerMeta[]>([]);
  const mpLocalPerkRef = useRef<DuelPerkId | null>(null);
  const mpRivalPerkRef = useRef<DuelPerkId | null>(null);
  const mpElimsRef = useRef<Record<string, RoomEliminatedPayload>>({});
  const mpResultAwardedRef = useRef<string | null>(null);
  const mpRushLastEmitRef = useRef(0);
  const mpRushLastSigRef = useRef('');
  const mpLocalEliminatedInRushRef = useRef(false);
  const mpArenaHudRef = useRef<MpArenaHudSnapshot | null>(null);

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  useEffect(() => {
    mpPhaseRef.current = mpPhase;
  }, [mpPhase]);
  useEffect(() => {
    mpModeRef.current = mpMode;
  }, [mpMode]);
  useEffect(() => {
    mpDifficultyRef.current = mpDifficulty;
  }, [mpDifficulty]);
  useEffect(() => {
    mpMatchIdRef.current = mpMatchId;
  }, [mpMatchId]);
  useEffect(() => {
    mpPlayersRef.current = mpPlayers;
  }, [mpPlayers]);
  useEffect(() => {
    mpLocalPerkRef.current = mpLocalPerk;
  }, [mpLocalPerk]);
  useEffect(() => {
    mpRivalPerkRef.current = mpRivalPerk;
  }, [mpRivalPerk]);
  useEffect(() => {
    mpArenaHudRef.current = mpArenaHud;
  }, [mpArenaHud]);

  const pushCloudSave = useCallback(async (targetUser?: User | null) => {
    const activeUser = targetUser ?? authUserRef.current;
    if (!activeUser) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      setLastCloudSyncLabel(null);
      setCloudSyncError('Offline — saved locally only.');
      return;
    }
    setCloudSyncing(true);
    setCloudSyncError(null);
    try {
      const displayName = getDisplayUsernameFromUser(activeUser) || 'Ranger';
      const result = await upsertCloudSave(
        activeUser.id,
        displayName,
        saveRef.current,
        friendsRef.current
      );
      if (result.ok) {
        const timeStr = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        setCloudSyncError(null);
        setLastCloudSyncLabel(`Synced at ${timeStr}`);
      } else {
        if (result.offline) setIsOnline(false);
        setLastCloudSyncLabel(null);
        setCloudSyncError(result.error || 'Failed to save progress to Supabase.');
      }
    } finally {
      setCloudSyncing(false);
    }
  }, []);

  const handleMasteryXpGain = useCallback(
    (weaponId: WeaponId, xp: number) => {
      if (xp <= 0 || !Number.isFinite(xp)) return;
      let levelsGained = 0;
      let reachedMax = false;
      let newLevel = 1;
      commitSave((prev) => {
        const current = prev.weaponMastery?.[weaponId] ?? createDefaultWeaponMastery();
        const res = addWeaponMasteryXp(current, weaponId, xp);
        levelsGained = res.levelsGained;
        reachedMax = res.reachedMax;
        newLevel = res.entry.masteryLevel;
        if (
          res.entry.masteryLevel === current.masteryLevel &&
          res.entry.masteryXP === current.masteryXP
        ) {
          return prev;
        }
        return {
          ...prev,
          weaponMastery: {
            ...prev.weaponMastery,
            [weaponId]: res.entry,
          },
        };
      });
      if (levelsGained > 0) {
        sound.playMasteryLevelUp();
        const weaponDef = WEAPON_DEFINITIONS.find((w) => w.id === weaponId);
        const wName = weaponDef?.name ?? weaponId;
        enqueueToasts([
          {
            kind: 'achievement',
            title: reachedMax
              ? `${wName} Mastery Lv. 50!`
              : `${wName} Mastery Lv. ${newLevel}`,
            subtitle: reachedMax
              ? `Ready to evolve into ${WEAPON_EVOLUTIONS[weaponId].evolvedName}!`
              : `+${((newLevel - 1) * 0.4).toFixed(1)}% base damage bonus`,
            reward: 0,
          },
        ]);
        void pushCloudSave();
      }
    },
    [commitSave, enqueueToasts, pushCloudSave]
  );

  const syncFromCloudOnLogin = useCallback(async (activeUser: User, isNewSignup = false) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      setLastCloudSyncLabel(null);
      setCloudSyncError('Offline — cannot fetch account save right now.');
      return;
    }
    setCloudSyncing(true);
    setCloudSyncError(null);
    try {
      const displayName = getDisplayUsernameFromUser(activeUser) || 'Ranger';
      const res = await loadCloudSave(activeUser.id);
      if (!res.ok) {
        if (res.offline) setIsOnline(false);
        setLastCloudSyncLabel(null);
        setCloudSyncError(res.error || 'Could not load cloud save for this account.');
        return;
      }

      const treatAsNewSignup =
        isNewSignup || pendingSignupUserIdRef.current === activeUser.id;
      const guestSave = treatAsNewSignup && hasGuestSaveData() ? loadGuestSaveData() : null;
      const guestFriends = treatAsNewSignup ? loadGuestFriendsList() : [];

      const resolved = resolveAccountLoginState({
        cloudSave: res.save,
        cloudFriends: res.friends,
        isNewSignup: treatAsNewSignup,
        guestSave,
        guestFriends,
      });

      // Strict isolation: apply ONLY this account's exact state in memory (never write to guest storage)
      saveRef.current = resolved.save;
      setSave(resolved.save);
      friendsRef.current = resolved.friends;
      setFriends(resolved.friends);
      setHud((prev) => ({
        ...prev,
        cryogonsTotal: resolved.save.cryogons,
        highestZone: resolved.save.highestZone,
        highestZoneNightmare: resolved.save.highestZoneNightmare,
        highestZoneExtraction: resolved.save.highestZoneExtraction,
      }));

      if (resolved.shouldUploadToCloud) {
        const seeded = await upsertCloudSave(
          activeUser.id,
          displayName,
          resolved.save,
          resolved.friends
        );
        if (seeded.ok) {
          if (resolved.shouldClearGuestStorage) {
            clearGuestSaveData();
            clearGuestFriendsList();
          }
          pendingSignupUserIdRef.current = null;
          const timeStr = new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
          setCloudSyncError(null);
          setLastCloudSyncLabel(`Synced at ${timeStr}`);
        } else {
          if (seeded.offline) setIsOnline(false);
          setLastCloudSyncLabel(null);
          setCloudSyncError(seeded.error || 'Failed to initialize cloud save.');
        }
      } else {
        pendingSignupUserIdRef.current = null;
        const timeStr = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        setCloudSyncError(null);
        setLastCloudSyncLabel(`Loaded at ${timeStr}`);
      }
    } finally {
      setCloudSyncing(false);
    }
  }, []);

  // Offline / Supabase connection monitoring
  useEffect(() => {
    let mounted = true;
    const verifyConnection = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (mounted) setIsOnline(false);
        return;
      }
      const reachable = await checkSupabaseConnection();
      if (mounted) setIsOnline(reachable);
    };

    const handleOnline = () => {
      void verifyConnection();
    };
    const handleOffline = () => {
      if (mounted) setIsOnline(false);
    };

    void verifyConnection();
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      mounted = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Supabase Auth session listener (waits cleanly for async CDN script if online)
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    let retryTimer: number | null = null;
    let attempts = 0;

    const attach = () => {
      if (!active) return;
      const client = getSupabaseClient();
      if (!client) {
        attempts += 1;
        if (attempts < 20 && typeof navigator !== 'undefined' && navigator.onLine) {
          retryTimer = window.setTimeout(attach, 500);
        }
        return;
      }

      client.auth
        .getSession()
        .then(({ data }) => {
          if (!active) return;
          const sessionUser = data.session?.user ?? null;
          authUserRef.current = sessionUser;
          setAuthUser(sessionUser);
          if (sessionUser && loadedUserIdRef.current !== sessionUser.id) {
            loadedUserIdRef.current = sessionUser.id;
            void syncFromCloudOnLogin(sessionUser);
          }
        })
        .catch(() => {
          if (active) setIsOnline(false);
        });

      const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        const sessionUser = session?.user ?? null;
        if (sessionUser) {
          authUserRef.current = sessionUser;
          setAuthUser(sessionUser);
          if (loadedUserIdRef.current !== sessionUser.id) {
            loadedUserIdRef.current = sessionUser.id;
            const isNew = pendingSignupUserIdRef.current === sessionUser.id;
            void syncFromCloudOnLogin(sessionUser, isNew);
          }
        } else if (loadedUserIdRef.current !== null || authUserRef.current !== null) {
          // Wipe active account state immediately on sign-out and restore separate guest storage
          mpArenaEngineRef.current?.destroy();
          mpArenaEngineRef.current = null;
          duoRiftEngineRef.current?.destroy();
          duoRiftEngineRef.current = null;
          mpSessionRef.current?.close();
          mpSessionRef.current = null;
          loadedUserIdRef.current = null;
          pendingSignupUserIdRef.current = null;
          authUserRef.current = null;
          setAuthUser(null);
          setLastCloudSyncLabel(null);
          setCloudSyncError(null);
          if (toastTimerRef.current !== null) {
            window.clearTimeout(toastTimerRef.current);
            toastTimerRef.current = null;
          }
          toastQueueRef.current = [];
          setActiveToast(null);
          setExtractToast(null);
          const guestSave = loadGuestSaveData();
          const guestFriends = loadGuestFriendsList();
          saveRef.current = guestSave;
          setSave(guestSave);
          friendsRef.current = guestFriends;
          setFriends(guestFriends);
          setHud({
            ...INITIAL_HUD,
            cryogonsTotal: guestSave.cryogons,
            highestZone: guestSave.highestZone,
            highestZoneNightmare: guestSave.highestZoneNightmare,
            highestZoneExtraction: guestSave.highestZoneExtraction,
          });
          setMpPhase('idle');
          setMpPlayers([]);
          setMpRoomCode('');
          setMpArenaHud(null);
          setDuoRiftHud(null);
          setMpRivalRush(null);
          setMpResult(null);
          engineRef.current?.returnToTitle();
        }
      });
      unsubscribe = () => listener.subscription.unsubscribe();
    };

    attach();
    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (unsubscribe) unsubscribe();
    };
  }, [syncFromCloudOnLogin]);

  // Automatically save to cloud after solo runs (on Game Over)
  useEffect(() => {
    if (
      mpPhaseRef.current !== 'playing' &&
      prevScreenRef.current !== 'GAME_OVER' &&
      hud.screen === 'GAME_OVER'
    ) {
      void pushCloudSave();
    }
    prevScreenRef.current = hud.screen;
  }, [hud.screen, pushCloudSave]);

  // =============== MULTIPLAYER HELPERS & LIFECYCLE ===============
  const finalizeMatchResult = useCallback(
    (result: MpMatchResult) => {
      if (mpResultAwardedRef.current === result.matchId) return;
      mpResultAwardedRef.current = result.matchId;

      mpArenaEngineRef.current?.markMatchEnded();
      duoRiftEngineRef.current?.markMatchEnded();
      setMpResult(result);
      setMpPhase('results');
      sound.playZoneClear();

      const userId = authUserRef.current?.id;
      const earned =
        result.mode === 'duo_rift'
          ? (result.coopPayout ?? result.rewardWinner)
          : result.winnerId === null
            ? result.rewardRunnerUp
            : result.winnerId === userId
              ? result.rewardWinner
              : result.rewardRunnerUp;
      if (earned > 0) {
        commitSave((prev) => ({
          ...prev,
          cryogons: prev.cryogons + earned,
        }));
        void pushCloudSave();
      }
    },
    [commitSave, pushCloudSave]
  );

  const tryResolveMatch = useCallback(() => {
    const session = mpSessionRef.current;
    const activeMatchId = mpMatchIdRef.current;
    const activeMode = mpModeRef.current;
    const players = mpPlayersRef.current;
    if (!session || !activeMatchId || players.length < 2) return;
    if (mpResultAwardedRef.current === activeMatchId) return;

    const elims = mpElimsRef.current;
    const p1 = players[0];
    const p2 = players[1];
    const e1 = elims[p1.userId];
    const e2 = elims[p2.userId];
    const modeDef = getMpModeDef(activeMode);

    if (activeMode === 'zone_rush') {
      // Wait until BOTH players have fallen before declaring highest Zone winner
      if (!e1 || !e2) return;
      let winnerId: string | null = null;
      let winnerName = 'Draw';
      let reason = 'Identical Zone & kills!';
      if (e1.zone > e2.zone || (e1.zone === e2.zone && e1.enemiesDefeated > e2.enemiesDefeated)) {
        winnerId = p1.userId;
        winnerName = p1.username;
        reason = `${p1.username} reached Zone ${e1.zone}!`;
      } else if (
        e2.zone > e1.zone ||
        (e2.zone === e1.zone && e2.enemiesDefeated > e1.enemiesDefeated)
      ) {
        winnerId = p2.userId;
        winnerName = p2.username;
        reason = `${p2.username} reached Zone ${e2.zone}!`;
      }
      const res: MpMatchResult = {
        matchId: activeMatchId,
        mode: activeMode,
        winnerId,
        winnerName,
        reason,
        rewardWinner: modeDef.winReward,
        rewardRunnerUp: modeDef.runnerUpReward,
        stats: [
          {
            userId: p1.userId,
            username: p1.username,
            zone: e1.zone,
            enemiesDefeated: e1.enemiesDefeated,
            survivalTime: e1.survivalTime,
            hp: 0,
            perk: null,
          },
          {
            userId: p2.userId,
            username: p2.username,
            zone: e2.zone,
            enemiesDefeated: e2.enemiesDefeated,
            survivalTime: e2.survivalTime,
            hp: 0,
            perk: null,
          },
        ],
      };
      session.sendMatchResult(res);
      finalizeMatchResult(res);
      return;
    }

    // Bullet Hell Dodge or Fair 1v1 Arena: first elimination decides winner immediately!
    if (!e1 && !e2) return;
    let winnerId: string | null = null;
    let winnerName = 'Draw';
    let reason = 'Double elimination!';

    if (e1 && !e2) {
      winnerId = p2.userId;
      winnerName = p2.username;
      reason =
        activeMode === 'bullet_hell'
          ? `${p2.username} survived longest!`
          : `${p2.username} won the duel!`;
    } else if (e2 && !e1) {
      winnerId = p1.userId;
      winnerName = p1.username;
      reason =
        activeMode === 'bullet_hell'
          ? `${p1.username} survived longest!`
          : `${p1.username} won the duel!`;
    } else if (e1 && e2 && activeMode === 'bullet_hell') {
      if (e1.survivalTime > e2.survivalTime) {
        winnerId = p1.userId;
        winnerName = p1.username;
        reason = `${p1.username} lasted ${e1.survivalTime.toFixed(1)}s!`;
      } else if (e2.survivalTime > e1.survivalTime) {
        winnerId = p2.userId;
        winnerName = p2.username;
        reason = `${p2.username} lasted ${e2.survivalTime.toFixed(1)}s!`;
      }
    }

    const liveHud = mpArenaHudRef.current;
    const myId = authUserRef.current?.id;
    const res: MpMatchResult = {
      matchId: activeMatchId,
      mode: activeMode,
      winnerId,
      winnerName,
      reason,
      rewardWinner: modeDef.winReward,
      rewardRunnerUp: modeDef.runnerUpReward,
      stats: [
        {
          userId: p1.userId,
          username: p1.username,
          zone: e1?.zone ?? 1,
          enemiesDefeated: e1?.enemiesDefeated ?? 0,
          survivalTime: e1?.survivalTime ?? liveHud?.survivalTime ?? 0,
          hp: e1 ? 0 : p1.userId === myId ? liveHud?.hp ?? 0 : liveHud?.rival?.hp ?? 0,
          perk: p1.userId === myId ? mpLocalPerkRef.current : mpRivalPerkRef.current,
        },
        {
          userId: p2.userId,
          username: p2.username,
          zone: e2?.zone ?? 1,
          enemiesDefeated: e2?.enemiesDefeated ?? 0,
          survivalTime: e2?.survivalTime ?? liveHud?.survivalTime ?? 0,
          hp: e2 ? 0 : p2.userId === myId ? liveHud?.hp ?? 0 : liveHud?.rival?.hp ?? 0,
          perk: p2.userId === myId ? mpLocalPerkRef.current : mpRivalPerkRef.current,
        },
      ],
    };
    session.sendMatchResult(res);
    finalizeMatchResult(res);
  }, [finalizeMatchResult]);

  const handleLeaveMultiplayer = useCallback(() => {
    mpArenaEngineRef.current?.destroy();
    mpArenaEngineRef.current = null;
    duoRiftEngineRef.current?.destroy();
    duoRiftEngineRef.current = null;
    mpSessionRef.current?.close();
    mpSessionRef.current = null;
    mpElimsRef.current = {};
    mpResultAwardedRef.current = null;
    mpLocalEliminatedInRushRef.current = false;
    setMpPhase('idle');
    setMpPlayers([]);
    setMpRoomCode('');
    setMpArenaHud(null);
    setDuoRiftHud(null);
    setMpRivalRush(null);
    setMpResult(null);
    setMpLocalPerk(null);
    setMpRivalPerk(null);
    setMpRivalReady(false);
    setMpError(null);
    engineRef.current?.returnToTitle();
  }, []);

  const connectToRoom = useCallback(
    async (code: string, isHost: boolean, initialMode: MpMode) => {
      const user = authUserRef.current;
      if (!user) {
        setMpError('Please log in to your account before entering Multiplayer.');
        return;
      }
      setMpBusy(true);
      setMpError(null);

      mpSessionRef.current?.close();
      const displayName = getDisplayUsernameFromUser(user) || 'Ranger';
      const session = new ZoneMultiplayerSession({
        code,
        userId: user.id,
        username: displayName,
        skinId: saveRef.current.selectedSkin,
        weaponId: saveRef.current.selectedWeapon,
        weaponEvolved: Boolean(
          saveRef.current.weaponMastery?.[saveRef.current.selectedWeapon]?.evolved
        ),
        isHost,
        initialMode,
        initialDifficulty: mpDifficultyRef.current,
        handlers: {
          onPlayersChange: (players) => {
            setMpPlayers(players);
            const rival = players.find((p) => p.userId !== user.id);
            if (rival && rival.perk) {
              setMpRivalPerk(rival.perk);
              setMpRivalReady(rival.ready);
            }
          },
          onRoomMeta: (meta) => {
            if (!isHost) {
              setMpMode(meta.mode);
              setMpDifficulty(meta.difficulty ?? 'standard');
              if (meta.phase === 'perk_select' && mpPhaseRef.current === 'lobby') {
                setMpLocalPerk(null);
                setMpRivalPerk(null);
                setMpRivalReady(false);
                setMpPhase('perk_select');
              } else if (meta.phase === 'lobby' && mpPhaseRef.current === 'results') {
                setMpResult(null);
                setMpPhase('lobby');
              }
            }
          },
          onPerkUpdate: (p) => {
            if (p.userId !== user.id) {
              setMpRivalPerk(p.perk);
              setMpRivalReady(p.ready);
            }
          },
          onMatchStart: (payload) => {
            mpElimsRef.current = {};
            mpResultAwardedRef.current = null;
            mpLocalEliminatedInRushRef.current = false;
            setMpResult(null);
            setMpMatchId(payload.matchId);
            setMpMatchSeed(payload.seed);
            setMpMatchStartAt(payload.startAt);
            setMpMode(payload.mode);
            setMpDifficulty(payload.difficulty ?? 'standard');
            setMpRivalRush(null);
            setDuoRiftHud(null);
            setActiveModal(null);
            setMpPhase('playing');
            if (payload.mode === 'zone_rush') {
              engineRef.current?.startNewRun('normal');
            } else {
              engineRef.current?.returnToTitle();
            }
          },
          onMatchRematch: () => {
            mpArenaEngineRef.current?.destroy();
            mpArenaEngineRef.current = null;
            duoRiftEngineRef.current?.destroy();
            duoRiftEngineRef.current = null;
            mpElimsRef.current = {};
            mpResultAwardedRef.current = null;
            mpLocalEliminatedInRushRef.current = false;
            setMpResult(null);
            setMpArenaHud(null);
            setDuoRiftHud(null);
            setMpRivalRush(null);
            setMpLocalPerk(null);
            setMpRivalPerk(null);
            setMpRivalReady(false);
            engineRef.current?.returnToTitle();
            setMpPhase('lobby');
          },
          onPlayerState: (st) => {
            if (st.matchId !== mpMatchIdRef.current) return;
            if (mpModeRef.current === 'zone_rush') {
              setMpRivalRush({
                username: st.username,
                zone: st.zone,
                hp: st.hp,
                maxHp: st.maxHp,
                alive: st.alive,
                enemiesDefeated: st.enemiesDefeated,
              });
            } else if (mpModeRef.current === 'duo_rift') {
              duoRiftEngineRef.current?.applyRemoteState(st);
            } else {
              mpArenaEngineRef.current?.applyRemoteState(st);
            }
          },
          onSlash: (slash) => {
            if (mpModeRef.current === 'duo_rift') {
              duoRiftEngineRef.current?.applyRemoteSlash(slash);
            } else {
              mpArenaEngineRef.current?.applyRemoteSlash(slash);
            }
          },
          onHit: (hit) => {
            mpArenaEngineRef.current?.applyRemoteHit(hit);
          },
          onWorldSync: (world) => {
            duoRiftEngineRef.current?.applyWorldSync(world);
          },
          onCoopEnemyDamage: (payload) => {
            duoRiftEngineRef.current?.applyRemoteEnemyDamage(payload);
          },
          onCoopProjectileSpawn: (payload) => {
            duoRiftEngineRef.current?.applyRemoteProjectileSpawn(payload);
          },
          onCoopHitFx: (fx) => {
            duoRiftEngineRef.current?.applyRemoteHitFx(fx);
          },
          onCoopRevive: (rv) => {
            duoRiftEngineRef.current?.applyRemoteRevive(rv);
          },
          onEliminated: (el) => {
            if (el.matchId !== mpMatchIdRef.current) return;
            mpElimsRef.current[el.playerId] = el;
            tryResolveMatch();
          },
          onMatchResult: (res) => {
            finalizeMatchResult(res);
          },
        },
      });

      mpSessionRef.current = session;
      const res = await session.connect();
      setMpBusy(false);

      if (!res.ok) {
        session.close();
        mpSessionRef.current = null;
        setMpError(res.error || 'Could not join room.');
        return;
      }

      setMpRoomCode(session.code);
      setMpIsHost(isHost);
      setMpMode(initialMode);
      setActiveModal(null);
      setMpPhase('lobby');
    },
    [finalizeMatchResult, tryResolveMatch]
  );

  // Cleanup multiplayer session on unmount
  useEffect(() => {
    return () => {
      mpArenaEngineRef.current?.destroy();
      duoRiftEngineRef.current?.destroy();
      mpSessionRef.current?.close();
    };
  }, []);

  // Mount shared-arena MpArenaEngine for Bullet Hell Dodge & Fair 1v1 Arena
  useEffect(() => {
    if (mpPhase !== 'playing' || (mpMode !== 'bullet_hell' && mpMode !== 'duel_1v1')) return;
    const canvas = mpArenaCanvasRef.current;
    const session = mpSessionRef.current;
    const user = authUserRef.current;
    if (!canvas || !session || !user || !mpMatchId) return;

    const rivalMeta = mpPlayersRef.current.find((p) => p.userId !== user.id);
    const engine = new MpArenaEngine(
      canvas,
      {
        mode: mpMode,
        matchId: mpMatchId,
        seed: mpMatchSeed,
        startAt: mpMatchStartAt,
        localUserId: user.id,
        localUsername: getDisplayUsernameFromUser(user) || 'Ranger',
        localSkinId: saveRef.current.selectedSkin,
        localWeaponId: saveRef.current.selectedWeapon,
        localWeaponEvolved: Boolean(
          saveRef.current.weaponMastery?.[saveRef.current.selectedWeapon]?.evolved
        ),
        localIsHost: mpIsHost,
        localPerk: mpMode === 'duel_1v1' ? mpLocalPerkRef.current : null,
        rivalUserId: rivalMeta?.userId ?? 'rival',
        rivalUsername: rivalMeta?.username ?? 'Rival',
        rivalSkinId: rivalMeta?.skinId ?? 'cryo',
        rivalWeaponId: rivalMeta?.weaponId ?? 'plasma_blade',
        rivalWeaponEvolved: Boolean(rivalMeta?.weaponEvolved),
        rivalPerk: mpMode === 'duel_1v1' ? mpRivalPerkRef.current : null,
      },
      {
        onHudUpdate: (snap) => setMpArenaHud(snap),
        onEmitState: (st) => session.sendPlayerState(st),
        onEmitSlash: (slash) => session.sendSlash(slash),
        onEmitHit: (hit) => session.sendHit(hit),
        onLocalEliminated: (survivalTime, finalHp) => {
          const el: RoomEliminatedPayload = {
            matchId: mpMatchId,
            playerId: user.id,
            zone: 1,
            enemiesDefeated: 0,
            survivalTime,
            hp: finalHp,
          };
          mpElimsRef.current[user.id] = el;
          session.sendEliminated(el);
          tryResolveMatch();
        },
      },
      () => saveRef.current.settings.screenShake
    );

    mpArenaEngineRef.current = engine;
    engine.startLoop();

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      engine.destroy();
      mpArenaEngineRef.current = null;
    };
  }, [mpIsHost, mpMatchId, mpMatchSeed, mpMatchStartAt, mpMode, mpPhase, tryResolveMatch]);

  // Mount DUO RIFT 2-player co-op engine
  useEffect(() => {
    if (mpPhase !== 'playing' || mpMode !== 'duo_rift') return;
    const canvas = duoRiftCanvasRef.current;
    const session = mpSessionRef.current;
    const user = authUserRef.current;
    if (!canvas || !session || !user || !mpMatchId) return;

    const displayName = getDisplayUsernameFromUser(user) || 'Ranger';
    const localMeta: MpPlayerMeta = mpPlayersRef.current.find((p) => p.userId === user.id) ?? {
      userId: user.id,
      username: displayName,
      skinId: saveRef.current.selectedSkin,
      weaponId: saveRef.current.selectedWeapon,
      weaponEvolved: Boolean(
        saveRef.current.weaponMastery?.[saveRef.current.selectedWeapon]?.evolved
      ),
      isHost: mpIsHost,
      perk: null,
      ready: true,
      joinedAt: Date.now(),
    };
    const partnerMeta: MpPlayerMeta = mpPlayersRef.current.find((p) => p.userId !== user.id) ?? {
      userId: 'partner',
      username: 'Partner',
      skinId: 'cryo',
      weaponId: 'plasma_blade',
      isHost: !mpIsHost,
      perk: null,
      ready: true,
      joinedAt: Date.now(),
    };

    const engine = new DuoRiftEngine({
      canvas,
      session,
      matchId: mpMatchId,
      seed: mpMatchSeed,
      startAt: mpMatchStartAt,
      isHost: mpIsHost,
      difficulty: mpDifficultyRef.current,
      localMeta,
      partnerMeta,
      save: saveRef.current,
      onHudUpdate: (snap) => setDuoRiftHud(snap),
      onMasteryXpGain: handleMasteryXpGain,
      onRunEnded: (payload) => {
        const res: MpMatchResult = {
          matchId: mpMatchId,
          mode: 'duo_rift',
          winnerId: null,
          winnerName: 'Co-Op Squad',
          reason: payload.reason,
          rewardWinner: payload.coopPayout,
          rewardRunnerUp: payload.coopPayout,
          duoDifficulty: mpDifficultyRef.current,
          rawShardsEarned: payload.rawShardsEarned,
          coopPayout: payload.coopPayout,
          stats: payload.stats,
        };
        session.sendMatchResult(res);
        finalizeMatchResult(res);
      },
    });

    duoRiftEngineRef.current = engine;
    engine.startLoop();

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      engine.destroy();
      duoRiftEngineRef.current = null;
    };
  }, [finalizeMatchResult, handleMasteryXpGain, mpDifficulty, mpIsHost, mpMatchId, mpMatchSeed, mpMatchStartAt, mpMode, mpPhase]);

  // Zone Rush live state broadcast & elimination hook
  useEffect(() => {
    if (mpPhase !== 'playing' || mpMode !== 'zone_rush') return;
    const session = mpSessionRef.current;
    const user = authUserRef.current;
    if (!session || !user || !mpMatchId) return;

    const now = Date.now();
    const isOut = hud.screen === 'GAME_OVER' || hud.hp <= 0;

    if (isOut && !mpLocalEliminatedInRushRef.current) {
      mpLocalEliminatedInRushRef.current = true;
      const el: RoomEliminatedPayload = {
        matchId: mpMatchId,
        playerId: user.id,
        zone: hud.zone,
        enemiesDefeated: hud.enemiesDefeatedRun,
        survivalTime: 0,
        hp: 0,
      };
      mpElimsRef.current[user.id] = el;
      session.sendEliminated(el);
      tryResolveMatch();
    }

    const rushSig = `${hud.zone}|${Math.round(hud.hp)}|${hud.maxHp}|${isOut ? 0 : 1}|${hud.enemiesDefeatedRun}`;
    const shouldEmit =
      isOut ||
      (rushSig !== mpRushLastSigRef.current && now - mpRushLastEmitRef.current >= 65) ||
      now - mpRushLastEmitRef.current >= 260;

    if (shouldEmit) {
      mpRushLastEmitRef.current = now;
      mpRushLastSigRef.current = rushSig;
      session.sendPlayerState({
        userId: user.id,
        username: getDisplayUsernameFromUser(user) || 'Ranger',
        skinId: saveRef.current.selectedSkin,
        weaponId: saveRef.current.selectedWeapon,
        matchId: mpMatchId,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        facing: 1,
        aimAngle: 0,
        moving: false,
        dashing: false,
        hp: hud.hp,
        maxHp: hud.maxHp,
        shieldHp: 0,
        maxShieldHp: 0,
        alive: !isOut,
        zone: hud.zone,
        enemiesDefeated: hud.enemiesDefeatedRun,
        survivalTime: 0,
        perk: null,
        ts: now,
      });
    }
  }, [hud, mpMatchId, mpMode, mpPhase, tryResolveMatch]);

  // Inject programmatic 512x512 pixel-art app icon for iPad Home Screen & favicon
  useEffect(() => {
    injectPixelAppIcon();
  }, []);

  // Sync audio enabled flag with saved settings
  useEffect(() => {
    sound.setEnabled(save.settings.sfxEnabled);
  }, [save.settings.sfxEnabled]);

  // Prevent iPad Safari pull-to-refresh, pinch zooming, and double-tap zoom
  useEffect(() => {
    const preventGesture = (e: Event) => e.preventDefault();
    const preventTouchMove = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.closest('.modal-scroll') || target.tagName === 'INPUT')) {
        if (e.touches.length > 1) {
          e.preventDefault();
        }
        return;
      }
      e.preventDefault();
    };

    document.addEventListener('gesturestart', preventGesture, { passive: false });
    document.addEventListener('gesturechange', preventGesture, { passive: false });
    document.addEventListener('gestureend', preventGesture, { passive: false });
    document.addEventListener('touchmove', preventTouchMove, { passive: false });

    let lastTouchEnd = 0;
    const preventDoubleTapZoom = (e: TouchEvent) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 280) {
        const target = e.target as HTMLElement | null;
        if (!target || target.tagName !== 'INPUT') {
          e.preventDefault();
        }
      }
      lastTouchEnd = now;
    };
    document.addEventListener('touchend', preventDoubleTapZoom, { passive: false });

    return () => {
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
      document.removeEventListener('gestureend', preventGesture);
      document.removeEventListener('touchmove', preventTouchMove);
      document.removeEventListener('touchend', preventDoubleTapZoom);
    };
  }, []);

  // Mount Canvas Game Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ZoneInfinityEngine(canvas, () => saveRef.current, {
      onHudUpdate: (snapshot) => {
        hudRef.current = snapshot;
        setHud(snapshot);
      },
      onAddCryogons: (amount) => {
        if (amount <= 0) return;
        commitSave((prev) => ({
          ...prev,
          cryogons: prev.cryogons + amount,
        }));
      },
      onRecordProgress: (zone, mode, killsDelta) => {
        let isNewRecord = false;
        commitSave((prev) => {
          const nextHigh = Math.max(prev.highestZone, zone);
          const nextHighNm =
            mode === 'nightmare'
              ? Math.max(prev.highestZoneNightmare, zone)
              : prev.highestZoneNightmare;
          const nextHighExt =
            mode === 'extraction'
              ? Math.max(prev.highestZoneExtraction, zone)
              : prev.highestZoneExtraction;
          if (
            (mode === 'normal' && zone > prev.highestZone && zone > 1) ||
            (mode === 'nightmare' && zone > prev.highestZoneNightmare && zone > 0) ||
            (mode === 'extraction' && zone > prev.highestZoneExtraction && zone > 0)
          ) {
            isNewRecord = true;
          }
          return {
            ...prev,
            highestZone: nextHigh,
            highestZoneNightmare: nextHighNm,
            highestZoneExtraction: nextHighExt,
            totalKills: prev.totalKills + killsDelta,
          };
        });
        if (killsDelta > 0) {
          bumpDailyQuest('blade_master', killsDelta, 'add');
        }
        return isNewRecord;
      },
      onExtractionComplete: (bankedAmount, zone) => {
        commitSave((prev) => ({
          ...prev,
          maxExtractedHaul: Math.max(prev.maxExtractedHaul, bankedAmount),
        }));
        bumpDailyQuest('risk_taker', 1, 'add');
        void pushCloudSave();
        const id = Date.now();
        setExtractToast({ amount: bankedAmount, zone, id });
        window.setTimeout(() => {
          setExtractToast((curr) => (curr && curr.id === id ? null : curr));
        }, 3200);
      },
      onDashPerformed: () => {
        bumpDailyQuest('close_call', 1, 'add');
      },
      onCryogonsCollected: (amount) => {
        bumpDailyQuest('crystal_hunter', amount, 'add');
      },
      onZoneCleared: (zonesClearedThisRun) => {
        bumpDailyQuest('zone_pusher', zonesClearedThisRun, 'max');
      },
      onBossDefeated: (mode) => {
        if (mode === 'nightmare') {
          commitSave((prev) => ({
            ...prev,
            nightmareBossKills: prev.nightmareBossKills + 1,
          }));
        }
      },
      onMasteryXpGain: handleMasteryXpGain,
    });

    engineRef.current = engine;
    engine.startLoop();

    const params = new URLSearchParams(window.location.search);
    if (params.has('autostart')) {
      engine.startNewRun('normal');
    }

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__zi = {
        jumpToBossZone: (zone: number) => engine.debugJumpToBossZone(zone),
        damageActiveBoss: (amount: number) => engine.debugDamageActiveBoss(amount),
        getHud: () => hudRef.current,
      };
    }

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      if (import.meta.env.DEV) {
        delete (window as unknown as Record<string, unknown>).__zi;
      }
      engine.destroy();
      engineRef.current = null;
    };
  }, [bumpDailyQuest, commitSave, handleMasteryXpGain, pushCloudSave]);

  // Desktop keyboard support + Pause toggle
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (activeModal) {
          setActiveModal(null);
          return;
        }
        if (hud.screen === 'PLAYING') {
          engineRef.current?.pauseGame();
        } else if (hud.screen === 'PAUSED') {
          engineRef.current?.resumeGame();
        }
        return;
      }

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          e.code
        )
      ) {
        e.preventDefault();
      }

      sound.unlock();
      if (mpPhase === 'playing' && mpMode === 'duo_rift') {
        duoRiftEngineRef.current?.setKeyDown(e.code);
      } else if (mpPhase === 'playing' && (mpMode === 'bullet_hell' || mpMode === 'duel_1v1')) {
        mpArenaEngineRef.current?.setKeyDown(e.code);
      } else {
        engineRef.current?.setKeyDown(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (mpPhase === 'playing' && mpMode === 'duo_rift') {
        duoRiftEngineRef.current?.setKeyUp(e.code);
      } else if (mpPhase === 'playing' && (mpMode === 'bullet_hell' || mpMode === 'duel_1v1')) {
        mpArenaEngineRef.current?.setKeyUp(e.code);
      } else {
        engineRef.current?.setKeyUp(e.code);
      }
    };

    const onBlur = () => {
      engineRef.current?.clearInputs();
      mpArenaEngineRef.current?.clearInputs();
      duoRiftEngineRef.current?.clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [activeModal, hud.screen, mpMode, mpPhase]);

  // Handlers
  const handleStartRun = (mode: GameMode) => {
    sound.unlock();
    sound.playButton();
    setActiveModal(null);
    commitSave((prev) => ({
      ...prev,
      totalRuns: prev.totalRuns + 1,
    }));
    engineRef.current?.startNewRun(mode);
  };

  const handleReturnHome = () => {
    sound.playButton();
    setActiveModal(null);
    if (mpPhaseRef.current !== 'idle') {
      handleLeaveMultiplayer();
      return;
    }
    engineRef.current?.returnToTitle();
    void pushCloudSave();
  };

  const handleBuyUpgrade = (key: UpgradeKey) => {
    const def = UPGRADE_DEFINITIONS.find((u) => u.key === key);
    if (!def) return;
    const currentLvl = saveRef.current.upgrades[key];
    if (currentLvl >= def.maxLevel) return;
    const cost = getUpgradeCost(def, currentLvl, saveRef.current.highestZone);
    if (saveRef.current.cryogons < cost) return;

    sound.playUpgrade();
    commitSave((prev) => ({
      ...prev,
      cryogons: prev.cryogons - cost,
      upgrades: {
        ...prev.upgrades,
        [key]: prev.upgrades[key] + 1,
      },
    }));
    void pushCloudSave();
  };

  const handleBuyOrEquipSkin = (skinId: SkinId) => {
    const skin = SKIN_DEFINITIONS.find((s) => s.id === skinId);
    if (!skin) return;
    if (saveRef.current.unlockedSkins.includes(skinId)) {
      sound.playButton();
      commitSave((prev) => ({ ...prev, selectedSkin: skinId }));
      void pushCloudSave();
      return;
    }
    if (saveRef.current.cryogons < skin.cost) return;

    sound.playUpgrade();
    commitSave((prev) => ({
      ...prev,
      cryogons: prev.cryogons - skin.cost,
      unlockedSkins: [...prev.unlockedSkins, skinId],
      selectedSkin: skinId,
    }));
    void pushCloudSave();
  };

  const handleBuyOrEquipWeapon = (weaponId: WeaponId) => {
    const weapon = WEAPON_DEFINITIONS.find((w) => w.id === weaponId);
    if (!weapon) return;
    if (saveRef.current.unlockedWeapons.includes(weaponId)) {
      sound.playButton();
      commitSave((prev) => ({ ...prev, selectedWeapon: weaponId }));
      void pushCloudSave();
      return;
    }
    if (saveRef.current.cryogons < weapon.cost) return;

    sound.playUpgrade();
    commitSave((prev) => ({
      ...prev,
      cryogons: prev.cryogons - weapon.cost,
      unlockedWeapons: [...prev.unlockedWeapons, weaponId],
      selectedWeapon: weaponId,
    }));
    void pushCloudSave();
  };

  const handleEvolveWeapon = (weaponId: WeaponId) => {
    if (!saveRef.current.unlockedWeapons.includes(weaponId)) return;
    const entry = saveRef.current.weaponMastery?.[weaponId];
    if (!canEvolveWeapon(entry)) return;
    sound.playWeaponEvolve();
    const evo = WEAPON_EVOLUTIONS[weaponId];
    commitSave((prev) => ({
      ...prev,
      selectedWeapon: weaponId,
      weaponMastery: {
        ...prev.weaponMastery,
        [weaponId]: {
          masteryLevel: MASTERY_MAX_LEVEL,
          masteryXP: 0,
          evolved: true,
        },
      },
    }));
    enqueueToasts([
      {
        kind: 'achievement',
        title: `EVOLVED: ${evo.evolvedName}!`,
        subtitle: '+35% DMG & signature evolved ability unlocked',
        reward: 0,
      },
    ]);
    void pushCloudSave();
  };

  const handleRedeemCode = (rawCode: string): { ok: boolean; message: string } => {
    const code = rawCode.trim().toUpperCase();
    const match = PROMO_CODES.find((c) => c.code === code);
    if (!match) {
      sound.playPlayerHurt();
      return { ok: false, message: 'Invalid code. Check spelling and try again.' };
    }
    if (saveRef.current.redeemedCodes.includes(code)) {
      return { ok: false, message: 'Code has already been redeemed.' };
    }

    sound.playZoneClear();
    commitSave((prev) => ({
      ...prev,
      cryogons: prev.cryogons + match.rewardCryogons,
      redeemedCodes: [...prev.redeemedCodes, code],
      unlockedSkins:
        match.unlockSkin && !prev.unlockedSkins.includes(match.unlockSkin)
          ? [...prev.unlockedSkins, match.unlockSkin]
          : prev.unlockedSkins,
      selectedSkin: match.unlockSkin ?? prev.selectedSkin,
    }));
    setHud((h) => ({ ...h, cryogonsTotal: saveRef.current.cryogons }));
    void pushCloudSave();
    return { ok: true, message: `Claimed: ${match.label}!` };
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    sound.playButton();
    commitSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  };

  const handleClaimDailyQuest = (id: DailyQuestId) => {
    const entry = saveRef.current.dailyQuests.quests.find((q) => q.id === id);
    if (!entry || entry.claimed) return;
    const def = getDailyQuestDef(id);
    if (entry.progress < def.target) return;

    sound.playUpgrade();
    commitSave((prev) => ({
      ...prev,
      cryogons: prev.cryogons + def.reward,
      dailyQuests: {
        ...prev.dailyQuests,
        quests: prev.dailyQuests.quests.map((q) =>
          q.id === id ? { ...q, claimed: true, notified: true } : q
        ),
      },
    }));
    void pushCloudSave();
  };

  const handleClaimAchievement = (id: AchievementId) => {
    const def = getAchievementDef(id);
    if (saveRef.current.claimedAchievements.includes(id)) return;
    if (!isAchievementUnlocked(saveRef.current, def)) return;

    sound.playAchievement();
    commitSave((prev) => ({
      ...prev,
      cryogons: prev.cryogons + def.reward,
      claimedAchievements: [...prev.claimedAchievements, id],
      notifiedAchievements: prev.notifiedAchievements.includes(id)
        ? prev.notifiedAchievements
        : [...prev.notifiedAchievements, id],
    }));
    void pushCloudSave();
  };

  const handleResetSave = () => {
    sound.playButton();
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    toastQueueRef.current = [];
    setActiveToast(null);
    const fresh = createDefaultSave();
    saveRef.current = fresh;
    if (!authUserRef.current) {
      clearGuestSaveData();
      clearGuestFriendsList();
      friendsRef.current = [];
      setFriends([]);
    }
    setSave(fresh);
    if (authUserRef.current) {
      void pushCloudSave();
    }
    setHud((prev) => ({
      ...prev,
      cryogonsTotal: 0,
      highestZone: 0,
      highestZoneNightmare: 0,
      highestZoneExtraction: 0,
    }));
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (hud.screen !== 'PLAYING' || e.pointerType === 'touch') return;
    sound.unlock();
    engineRef.current?.setPointerAim(e.clientX, e.clientY);
    engineRef.current?.setAttackHeld(true);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (hud.screen !== 'PLAYING' || e.pointerType === 'touch') return;
    engineRef.current?.setPointerAim(e.clientX, e.clientY);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') return;
    engineRef.current?.setAttackHeld(false);
  };

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden bg-[#060d18] select-none touch-none overscroll-x-none">
      {/* Full-Viewport Live Pixel-Art Canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full pixel-canvas touch-none"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
      />

      {/* TITLE MENU */}
      {hud.screen === 'TITLE_MENU' && mpPhase === 'idle' && (
        <TitleScreen
          cryogons={save.cryogons}
          highestZone={save.highestZone}
          highestZoneNightmare={save.highestZoneNightmare}
          highestZoneExtraction={save.highestZoneExtraction}
          hasQuestReward={hasClaimableRewards(save)}
          username={getDisplayUsernameFromUser(authUser)}
          isOnline={isOnline}
          onStart={() => {
            sound.unlock();
            sound.playButton();
            setActiveModal('play_choice');
          }}
          onOpenShop={() => {
            sound.unlock();
            sound.playButton();
            setActiveModal('shop');
          }}
          onOpenQuests={() => {
            sound.unlock();
            sound.playButton();
            commitSave((prev) => ({
              ...prev,
              dailyQuests: ensureFreshDailyQuests(prev.dailyQuests),
            }));
            setActiveModal('quests');
          }}
          onOpenCodes={() => {
            sound.unlock();
            sound.playButton();
            setActiveModal('codes');
          }}
          onOpenSettings={() => {
            sound.unlock();
            sound.playButton();
            setActiveModal('settings');
          }}
          onOpenAuth={() => {
            sound.unlock();
            sound.playButton();
            setActiveModal('auth');
          }}
        />
      )}

      {/* ACTIVE HUD & MULTI-TOUCH CONTROLS */}
      {(hud.screen === 'PLAYING' ||
        hud.screen === 'PAUSED' ||
        hud.screen === 'EXTRACTION_CHOICE') && (
        <Hud
          hud={{ ...hud, cryogonsTotal: save.cryogons }}
          onPause={() => {
            sound.playButton();
            engineRef.current?.pauseGame();
          }}
          onHome={handleReturnHome}
          onExtractHoldChange={(held) => {
            sound.unlock();
            engineRef.current?.setExtractHeld(held);
          }}
        />
      )}

      {hud.screen === 'PLAYING' && (
        <TouchControls
          dashCooldownRatio={hud.dashCooldownRatio}
          dashReady={hud.dashReady}
          opacity={save.settings.joystickOpacity}
          swapControls={save.settings.swapControls}
          controlScale={save.settings.controlScale}
          onJoystickChange={(x, y) => engineRef.current?.setJoystickInput(x, y)}
          onAttackChange={(held) => {
            sound.unlock();
            engineRef.current?.setAttackHeld(held);
          }}
          onDash={() => {
            sound.unlock();
            engineRef.current?.triggerDash();
          }}
        />
      )}

      {/* PAUSE OVERLAY */}
      {hud.screen === 'PAUSED' && !activeModal && (
        <PauseModal
          zone={hud.zone}
          biomeName={hud.biomeName}
          mode={hud.mode}
          unbankedCryogons={hud.unbankedCryogons}
          sfxEnabled={save.settings.sfxEnabled}
          onResume={() => {
            sound.playButton();
            engineRef.current?.resumeGame();
          }}
          onRestart={() => handleStartRun(hud.mode)}
          onToggleSfx={() =>
            handleUpdateSettings({ sfxEnabled: !save.settings.sfxEnabled })
          }
          onHome={handleReturnHome}
        />
      )}

      {/* ZONE CLEAR EXTRACTION CHOICE */}
      {hud.screen === 'EXTRACTION_CHOICE' && !activeModal && (
        <ExtractionChoiceModal
          zone={hud.zone}
          biomeName={hud.biomeName}
          unbankedCryogons={hud.unbankedCryogons}
          onExtract={() => engineRef.current?.confirmExtractAndClaim()}
          onPushDeeper={() => engineRef.current?.pushDeeperNextZone()}
        />
      )}

      {/* ZONE RUSH RIVAL PROGRESS BAR */}
      {mpPhase === 'playing' && mpMode === 'zone_rush' && (
        <>
          <ZoneRushRivalBar
            localName={getDisplayUsernameFromUser(authUser) || 'You'}
            localZone={hud.zone}
            localHp={hud.hp}
            localMaxHp={hud.maxHp}
            localAlive={hud.screen !== 'GAME_OVER' && hud.hp > 0}
            rivalName={
              mpRivalRush?.username ??
              mpPlayers.find((p) => p.userId !== authUser?.id)?.username ??
              'Rival'
            }
            rivalZone={mpRivalRush?.zone ?? 1}
            rivalHp={mpRivalRush?.hp ?? 100}
            rivalMaxHp={mpRivalRush?.maxHp ?? 100}
            rivalAlive={mpRivalRush?.alive ?? true}
          />
          {hud.screen === 'GAME_OVER' && !mpResult && (
            <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm pointer-events-auto">
              <div className="pixel-panel px-8 py-6 text-center max-w-md flex flex-col gap-3">
                <div className="font-pixel text-lg text-rose-300">
                  YOU FELL AT ZONE {hud.zone}
                </div>
                <p className="text-sm text-sky-100/90">
                  Waiting for your rival to finish their run so we can crown the Zone Rush winner...
                </p>
                <button
                  type="button"
                  onClick={handleLeaveMultiplayer}
                  className="pixel-btn mt-2 min-h-[48px] px-5 bg-slate-900 border-slate-500 text-slate-200 font-pixel text-xs cursor-pointer"
                >
                  LEAVE ROOM
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* DUO RIFT (2-PLAYER CO-OP) */}
      {mpPhase === 'playing' && mpMode === 'duo_rift' && (
        <div className="fixed inset-0 z-15 bg-[#060d18]">
          <canvas
            ref={duoRiftCanvasRef}
            className="block w-full h-full pixel-canvas touch-none"
            onPointerDown={(e) => {
              if (e.pointerType === 'touch') return;
              sound.unlock();
              duoRiftEngineRef.current?.setPointerAim(e.clientX, e.clientY);
              duoRiftEngineRef.current?.setAttackHeld(true);
            }}
            onPointerMove={(e) => {
              if (e.pointerType === 'touch') return;
              duoRiftEngineRef.current?.setPointerAim(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (e.pointerType === 'touch') return;
              duoRiftEngineRef.current?.setAttackHeld(false);
            }}
            onPointerCancel={() => duoRiftEngineRef.current?.setAttackHeld(false)}
          />
          {duoRiftHud && (
            <DuoRiftHudOverlay
              hud={duoRiftHud}
              localName={getDisplayUsernameFromUser(authUser) || 'You'}
              onLeave={() => {
                sound.playButton();
                if (duoRiftEngineRef.current) {
                  duoRiftEngineRef.current.requestFinishAndBank();
                } else {
                  handleLeaveMultiplayer();
                }
              }}
            />
          )}
          <TouchControls
            dashCooldownRatio={duoRiftHud?.dashCooldownRatio ?? 1}
            dashReady={duoRiftHud?.dashReady ?? true}
            opacity={save.settings.joystickOpacity}
            swapControls={save.settings.swapControls}
            controlScale={save.settings.controlScale}
            onJoystickChange={(x, y) => duoRiftEngineRef.current?.setJoystickInput(x, y)}
            onAttackChange={(held) => {
              sound.unlock();
              duoRiftEngineRef.current?.setAttackHeld(held);
            }}
            onDash={() => {
              sound.unlock();
              duoRiftEngineRef.current?.triggerDash();
            }}
          />
        </div>
      )}

      {/* SHARED-ARENA MULTIPLAYER (BULLET HELL DODGE & FAIR 1V1) */}
      {mpPhase === 'playing' && (mpMode === 'bullet_hell' || mpMode === 'duel_1v1') && (
        <div className="fixed inset-0 z-15 bg-[#060d18]">
          <canvas
            ref={mpArenaCanvasRef}
            className="block w-full h-full pixel-canvas touch-none"
            onPointerDown={(e) => {
              if (e.pointerType === 'touch') return;
              sound.unlock();
              mpArenaEngineRef.current?.setPointerAim(e.clientX, e.clientY);
              if (mpMode === 'duel_1v1') mpArenaEngineRef.current?.setAttackHeld(true);
            }}
            onPointerMove={(e) => {
              if (e.pointerType === 'touch') return;
              mpArenaEngineRef.current?.setPointerAim(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (e.pointerType === 'touch') return;
              mpArenaEngineRef.current?.setAttackHeld(false);
            }}
            onPointerCancel={() => mpArenaEngineRef.current?.setAttackHeld(false)}
          />
          {mpArenaHud && (
            <MpArenaHudOverlay
              hud={mpArenaHud}
              localName={getDisplayUsernameFromUser(authUser) || 'You'}
              onLeave={handleLeaveMultiplayer}
            />
          )}
          <TouchControls
            dashCooldownRatio={mpArenaHud?.dashCooldownRatio ?? 1}
            dashReady={mpArenaHud?.dashReady ?? true}
            opacity={save.settings.joystickOpacity}
            swapControls={save.settings.swapControls}
            controlScale={save.settings.controlScale}
            disableAttack={mpMode === 'bullet_hell'}
            onJoystickChange={(x, y) => mpArenaEngineRef.current?.setJoystickInput(x, y)}
            onAttackChange={(held) => {
              sound.unlock();
              mpArenaEngineRef.current?.setAttackHeld(held);
            }}
            onDash={() => {
              sound.unlock();
              mpArenaEngineRef.current?.triggerDash();
            }}
          />
        </div>
      )}

      {/* GAME OVER SUMMARY (SOLO ONLY) */}
      {hud.screen === 'GAME_OVER' && mpPhase === 'idle' && !activeModal && (
        <GameOverModal
          hud={{ ...hud, cryogonsTotal: save.cryogons }}
          onPlayAgain={() => handleStartRun(hud.mode)}
          onOpenShop={() => {
            sound.playButton();
            setActiveModal('shop');
          }}
          onHome={handleReturnHome}
        />
      )}

      {/* MODALS */}
      {activeModal === 'play_choice' && (
        <PlayChoiceModal
          isLoggedIn={Boolean(authUser)}
          isOnline={isOnline}
          username={getDisplayUsernameFromUser(authUser)}
          onClose={() => {
            sound.playButton();
            setActiveModal(null);
          }}
          onSelectSolo={() => {
            sound.playButton();
            setActiveModal('mode_select');
          }}
          onSelectMultiplayer={() => {
            sound.playButton();
            setMpError(null);
            setActiveModal('mp_hub');
          }}
          onOpenAuth={() => {
            sound.playButton();
            setActiveModal('auth');
          }}
        />
      )}

      {activeModal === 'mp_hub' && (
        <MultiplayerHubModal
          busy={mpBusy}
          error={mpError}
          onClose={() => {
            sound.playButton();
            setActiveModal(null);
          }}
          onCreateRoom={(mode) => {
            sound.unlock();
            sound.playButton();
            const code = generateRoomCode();
            void connectToRoom(code, true, mode);
          }}
          onJoinRoom={(code) => {
            sound.unlock();
            sound.playButton();
            void connectToRoom(code, false, 'zone_rush');
          }}
          onOpenFriends={() => {
            sound.playButton();
            setShowFriends(true);
          }}
        />
      )}

      {mpPhase === 'lobby' && (
        <MultiplayerLobbyModal
          roomCode={mpRoomCode}
          mode={mpMode}
          difficulty={mpDifficulty}
          isHost={mpIsHost}
          players={mpPlayers}
          localUserId={authUser?.id ?? ''}
          onSelectMode={(nextMode) => {
            sound.playButton();
            setMpMode(nextMode);
            mpSessionRef.current?.setMode(nextMode);
          }}
          onSelectDifficulty={(nextDiff) => {
            sound.playButton();
            setMpDifficulty(nextDiff);
            mpSessionRef.current?.setDifficulty(nextDiff);
          }}
          onStartMatch={() => {
            sound.unlock();
            sound.playButton();
            const session = mpSessionRef.current;
            if (!session || !mpIsHost) return;
            if (mpMode === 'duel_1v1') {
              setMpLocalPerk(null);
              setMpRivalPerk(null);
              setMpRivalReady(false);
              session.setPhase('perk_select');
              setMpPhase('perk_select');
            } else {
              const payload = session.broadcastMatchStart(mpMode, 3000, mpDifficulty);
              mpElimsRef.current = {};
              mpResultAwardedRef.current = null;
              mpLocalEliminatedInRushRef.current = false;
              setMpResult(null);
              setMpMatchId(payload.matchId);
              setMpMatchSeed(payload.seed);
              setMpMatchStartAt(payload.startAt);
              setMpRivalRush(null);
              setDuoRiftHud(null);
              setMpPhase('playing');
              if (mpMode === 'zone_rush') {
                engineRef.current?.startNewRun('normal');
              } else {
                engineRef.current?.returnToTitle();
              }
            }
          }}
          onLeave={() => {
            sound.playButton();
            handleLeaveMultiplayer();
          }}
          onOpenFriends={() => {
            sound.playButton();
            setShowFriends(true);
          }}
        />
      )}

      {mpPhase === 'perk_select' && (
        <DuelPerkModal
          selectedPerk={mpLocalPerk}
          rivalUsername={
            mpPlayers.find((p) => p.userId !== authUser?.id)?.username ?? 'Rival'
          }
          rivalReady={mpRivalReady}
          rivalPerk={mpRivalPerk}
          isHost={mpIsHost}
          onPickPerk={(perk) => {
            sound.playButton();
            setMpLocalPerk(perk);
            void mpSessionRef.current?.updatePerk(perk, true);
          }}
          onConfirmCountdown={() => {
            sound.unlock();
            sound.playButton();
            const session = mpSessionRef.current;
            if (!session || !mpIsHost || !mpLocalPerk || !mpRivalReady) return;
            const payload = session.broadcastMatchStart('duel_1v1', 5000);
            mpElimsRef.current = {};
            mpResultAwardedRef.current = null;
            setMpResult(null);
            setMpMatchId(payload.matchId);
            setMpMatchSeed(payload.seed);
            setMpMatchStartAt(payload.startAt);
            engineRef.current?.returnToTitle();
            setMpPhase('playing');
          }}
          onLeave={() => {
            sound.playButton();
            handleLeaveMultiplayer();
          }}
        />
      )}

      {mpPhase === 'results' && mpResult && (
        <MultiplayerResultModal
          result={mpResult}
          localUserId={authUser?.id ?? ''}
          onRematch={() => {
            sound.playButton();
            mpSessionRef.current?.broadcastRematch();
            mpSessionRef.current?.setPhase('lobby');
            mpArenaEngineRef.current?.destroy();
            mpArenaEngineRef.current = null;
            duoRiftEngineRef.current?.destroy();
            duoRiftEngineRef.current = null;
            mpElimsRef.current = {};
            mpResultAwardedRef.current = null;
            mpLocalEliminatedInRushRef.current = false;
            setMpResult(null);
            setDuoRiftHud(null);
            setMpArenaHud(null);
            setMpRivalRush(null);
            setMpLocalPerk(null);
            setMpRivalPerk(null);
            setMpRivalReady(false);
            engineRef.current?.returnToTitle();
            setMpPhase('lobby');
          }}
          onLeave={() => {
            sound.playButton();
            handleLeaveMultiplayer();
          }}
        />
      )}

      {activeModal === 'mode_select' && (
        <ModeSelectModal
          onClose={() => {
            sound.playButton();
            setActiveModal(null);
          }}
          onSelectMode={handleStartRun}
          highestZone={save.highestZone}
          highestZoneNightmare={save.highestZoneNightmare}
          highestZoneExtraction={save.highestZoneExtraction}
        />
      )}

      {/* EXTRACTION SUCCESS TOAST */}
      {extractToast && hud.screen === 'TITLE_MENU' && (
        <div
          key={extractToast.id}
          className="fixed top-20 inset-x-0 z-50 flex justify-center px-4 pointer-events-none"
        >
          <div className="animate-banner-pop px-6 py-3 bg-emerald-950/95 border-2 border-emerald-300 shadow-2xl text-center">
            <div className="font-pixel text-sm sm:text-base text-emerald-200">
              EXTRACTED +{extractToast.amount.toLocaleString()} CRYOGONS
            </div>
            <div className="mt-0.5 text-xs font-semibold text-white/85">
              Zone {extractToast.zone} Haul Safely Banked
            </div>
          </div>
        </div>
      )}

      {/* LIVE QUEST / ACHIEVEMENT UNLOCK TOAST */}
      {activeToast && (
        <div
          key={activeToast.id}
          className={`fixed inset-x-0 z-50 flex justify-center px-4 pointer-events-none ${
            extractToast && hud.screen === 'TITLE_MENU' ? 'top-40' : 'top-20'
          }`}
        >
          <div
            className={`animate-banner-pop px-5 py-2.5 border-2 shadow-2xl text-center ${
              activeToast.kind === 'achievement'
                ? 'bg-amber-950/95 border-amber-300'
                : 'bg-cyan-950/95 border-cyan-300'
            }`}
          >
            <div
              className={`font-pixel text-xs sm:text-sm ${
                activeToast.kind === 'achievement'
                  ? 'text-amber-200'
                  : 'text-cyan-200'
              }`}
            >
              {activeToast.title}
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-white/90">
              {activeToast.subtitle}
            </div>
          </div>
        </div>
      )}

      {activeModal === 'shop' && (
        <ShopModal
          save={save}
          onClose={() => {
            sound.playButton();
            setActiveModal(null);
          }}
          onBuyUpgrade={handleBuyUpgrade}
          onBuyOrEquipSkin={handleBuyOrEquipSkin}
          onBuyOrEquipWeapon={handleBuyOrEquipWeapon}
          onEvolveWeapon={handleEvolveWeapon}
        />
      )}

      {activeModal === 'quests' && (
        <QuestsModal
          save={save}
          onClose={() => {
            sound.playButton();
            setActiveModal(null);
          }}
          onClaimDailyQuest={handleClaimDailyQuest}
          onClaimAchievement={handleClaimAchievement}
        />
      )}

      {activeModal === 'codes' && (
        <CodesModal
          onClose={() => {
            sound.playButton();
            setActiveModal(null);
          }}
          onRedeemCode={handleRedeemCode}
          redeemedCount={save.redeemedCodes.length}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={save.settings}
          onClose={() => {
            sound.playButton();
            setActiveModal(null);
          }}
          onUpdateSettings={handleUpdateSettings}
          onResetSave={handleResetSave}
          onRedeemCode={handleRedeemCode}
        />
      )}

      {activeModal === 'auth' && (
        <AuthModal
          user={authUser}
          isOnline={isOnline}
          cloudSyncing={cloudSyncing}
          lastCloudSyncLabel={lastCloudSyncLabel}
          cloudSyncError={cloudSyncError}
          onClose={() => {
            sound.playButton();
            setActiveModal(null);
          }}
          onAuthChange={(nextUser, isNewSignup = false) => {
            if (nextUser) {
              if (isNewSignup) {
                pendingSignupUserIdRef.current = nextUser.id;
              }
              authUserRef.current = nextUser;
              setAuthUser(nextUser);
              if (loadedUserIdRef.current !== nextUser.id) {
                loadedUserIdRef.current = nextUser.id;
                void syncFromCloudOnLogin(nextUser, isNewSignup);
              }
            } else {
              handleLeaveMultiplayer();
              loadedUserIdRef.current = null;
              pendingSignupUserIdRef.current = null;
              authUserRef.current = null;
              setAuthUser(null);
              setLastCloudSyncLabel(null);
              setCloudSyncError(null);
              if (toastTimerRef.current !== null) {
                window.clearTimeout(toastTimerRef.current);
                toastTimerRef.current = null;
              }
              toastQueueRef.current = [];
              setActiveToast(null);
              setExtractToast(null);
              const guestSave = loadGuestSaveData();
              const guestFriends = loadGuestFriendsList();
              saveRef.current = guestSave;
              setSave(guestSave);
              friendsRef.current = guestFriends;
              setFriends(guestFriends);
              setHud({
                ...INITIAL_HUD,
                cryogonsTotal: guestSave.cryogons,
                highestZone: guestSave.highestZone,
                highestZoneNightmare: guestSave.highestZoneNightmare,
                highestZoneExtraction: guestSave.highestZoneExtraction,
              });
              engineRef.current?.returnToTitle();
            }
          }}
          onManualSync={() => {
            sound.playButton();
            void pushCloudSave();
          }}
        />
      )}

      {showFriends && (
        <FriendsModal
          currentUsername={getDisplayUsernameFromUser(authUser)}
          isOnline={isOnline}
          roomCode={mpPhase === 'lobby' && mpRoomCode ? mpRoomCode : undefined}
          friends={friends}
          onUpdateFriends={(next) => {
            friendsRef.current = next;
            setFriends(next);
            if (!authUserRef.current) {
              saveGuestFriendsList(next);
            }
          }}
          onFriendsChange={() => {
            if (authUserRef.current) {
              void pushCloudSave();
            }
          }}
          onClose={() => {
            sound.playButton();
            setShowFriends(false);
          }}
        />
      )}

      {/* INITIAL SCI-FI LOADING SCREEN */}
      {showLoading && <LoadingScreen onComplete={handleLoadingComplete} />}

      {/* MOBILE PORTRAIT ROTATE PROMPT */}
      {!showLoading && <RotatePrompt />}
    </div>
  );
}
