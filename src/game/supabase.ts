const SUPABASE_URL = 'https://zrlxfkbymrwvzlcuvnde.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-n-Ihq47bRSkTjZQBejFJg_FMZx4VWK';

import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
  isSaveDataEmpty,
  sanitizeFriendsList,
  sanitizeSaveData,
  type FriendEntry,
} from './storage';
import type { SaveData } from './types';

export const SYNTHETIC_EMAIL_DOMAIN = '@zoneinfinity.game';
export const PLAYER_SAVES_TABLE = 'player_saves';

declare global {
  interface Window {
    supabase?: {
      createClient: (
        url: string,
        key: string,
        options?: {
          auth?: {
            persistSession?: boolean;
            autoRefreshToken?: boolean;
          };
        }
      ) => SupabaseClient;
    };
  }
}

let cachedClient: SupabaseClient | null = null;

/**
 * Lazily creates the Supabase client from the @supabase/supabase-js browser CDN
 * script loaded in index.html. Returns null cleanly when offline or before the
 * CDN script has finished loading.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  if (typeof window === 'undefined' || !window.supabase?.createClient) {
    return null;
  }
  cachedClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  return cachedClient;
}

export interface ResolvedAuthIdentity {
  email: string;
  displayUsername: string;
  isEmail: boolean;
}

/**
 * Resolves the "Username or Email" input for Supabase Auth:
 * - If the input contains '@', pass it directly as the email and derive the
 *   display username from the text before '@'.
 * - If there is no '@', append '@zoneinfinity.game' behind the scenes so
 *   username-only accounts work seamlessly.
 */
export function resolveAuthIdentity(
  rawInput: string
): { ok: true; identity: ResolvedAuthIdentity } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please enter a username or email address.' };
  }

  if (trimmed.includes('@')) {
    const atIdx = trimmed.indexOf('@');
    const localPart = trimmed.slice(0, atIdx).trim();
    const domainPart = trimmed.slice(atIdx + 1).trim();
    if (!localPart || !domainPart || !domainPart.includes('.') || /\s/.test(trimmed)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    return {
      ok: true,
      identity: {
        email: trimmed.toLowerCase(),
        displayUsername: localPart,
        isEmail: true,
      },
    };
  }

  if (trimmed.length < 3) {
    return { ok: false, error: 'Username must be at least 3 characters.' };
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return {
      ok: false,
      error: 'Username can only contain letters, numbers, dots, underscores, or hyphens.',
    };
  }

  return {
    ok: true,
    identity: {
      email: `${trimmed.toLowerCase()}${SYNTHETIC_EMAIL_DOMAIN}`,
      displayUsername: trimmed,
      isEmail: false,
    },
  };
}

export function getDisplayUsernameFromUser(user: User | null): string {
  if (!user) return '';
  const metaName = user.user_metadata?.username;
  if (typeof metaName === 'string' && metaName.trim().length > 0) {
    return metaName.trim();
  }
  const email = user.email ?? '';
  if (email.includes('@')) {
    return email.slice(0, email.indexOf('@'));
  }
  return 'Ranger';
}

export async function checkSupabaseConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
      method: 'GET',
      headers: { apikey: SUPABASE_ANON_KEY },
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);
    const contentType = res.headers.get('content-type') ?? '';
    return res.ok || (res.status < 500 && contentType.includes('json'));
  } catch {
    return false;
  }
}

export interface CloudSavePayload extends SaveData {
  friends?: FriendEntry[];
}

export interface CloudSaveResult {
  ok: boolean;
  save: SaveData | null;
  friends: FriendEntry[];
  offline?: boolean;
  error?: string;
}

function formatSupabaseError(error: { message?: string; code?: string; details?: string } | null, fallback: string): string {
  if (!error) return fallback;
  const parts: string[] = [];
  if (error.message) parts.push(error.message);
  if (error.code && !error.message?.includes(error.code)) parts.push(`(${error.code})`);
  if (error.details && !error.message?.includes(error.details)) parts.push(`— ${error.details}`);
  return parts.length > 0 ? parts.join(' ') : fallback;
}

export async function loadCloudSave(userId: string): Promise<CloudSaveResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, save: null, friends: [], offline: true, error: 'Offline — no internet connection.' };
  }
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      save: null,
      friends: [],
      error: 'Supabase client is not loaded yet. Check network or ad-blockers.',
    };
  }
  try {
    const { data, error } = await client
      .from(PLAYER_SAVES_TABLE)
      .select('user_id, username, save_data, updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        save: null,
        friends: [],
        error: formatSupabaseError(error, 'Failed to fetch cloud save.'),
      };
    }

    let raw: unknown = data?.save_data;
    if (typeof raw === 'string') {
      try {
        raw = JSON.parse(raw);
      } catch {
        raw = null;
      }
    }

    if (!data || isSaveDataEmpty(raw)) {
      return { ok: true, save: null, friends: [] };
    }

    const parsedObj = raw as Partial<CloudSavePayload>;
    return {
      ok: true,
      save: sanitizeSaveData(parsedObj),
      friends: sanitizeFriendsList(parsedObj.friends),
    };
  } catch (err) {
    const message = err instanceof Error && err.message ? err.message : String(err);
    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    return {
      ok: false,
      save: null,
      friends: [],
      offline,
      error: message || 'Failed to fetch cloud save.',
    };
  }
}

export async function upsertCloudSave(
  userId: string,
  username: string,
  saveData: SaveData,
  friends?: FriendEntry[]
): Promise<{ ok: boolean; offline?: boolean; error?: string }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, offline: true, error: 'Offline — saved locally only.' };
  }
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: 'Supabase client is not loaded yet. Check network or ad-blockers.',
    };
  }
  try {
    const payload: CloudSavePayload = {
      ...saveData,
      friends: sanitizeFriendsList(friends ?? []),
    };
    const { error } = await client.from(PLAYER_SAVES_TABLE).upsert(
      {
        user_id: userId,
        username,
        save_data: payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (error) {
      return {
        ok: false,
        error: formatSupabaseError(error, 'Failed to save progress to Supabase.'),
      };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error && err.message ? err.message : String(err);
    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    return {
      ok: false,
      offline,
      error: message || 'Failed to save progress to Supabase.',
    };
  }
}
