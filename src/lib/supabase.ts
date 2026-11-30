import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useSyncExternalStore } from 'react';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

export type CloudModuleKey = 'finance' | 'fitness' | 'todo' | 'notes';
export type SyncState = 'local' | 'syncing' | 'synced' | 'error';

export interface AuthUserSummary {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthSnapshot {
  status: 'unconfigured' | 'loading' | 'signed-out' | 'signed-in';
  user: AuthUserSummary | null;
}

let supabaseClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabaseMobileClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!supabaseClient) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  return supabaseClient;
}

const SERVER_AUTH_SNAPSHOT: AuthSnapshot = {
  status: isSupabaseConfigured() ? 'loading' : 'unconfigured',
  user: null,
};
let authSnapshot: AuthSnapshot = SERVER_AUTH_SNAPSHOT;

let authInitialized = false;
const authListeners = new Set<() => void>();
const userScopeListeners = new Set<(userId: string | null) => void>();

const SERVER_SYNC_SNAPSHOT: { status: SyncState; error: string | null; lastSyncedAt: string | null } = {
  status: 'local',
  error: null,
  lastSyncedAt: null,
};
let syncStatusState = SERVER_SYNC_SNAPSHOT;
const syncListeners = new Set<() => void>();

export function setFinanceSyncStatus(status: SyncState, error: string | null = null) {
  syncStatusState = {
    status,
    error,
    lastSyncedAt: status === 'synced' ? new Date().toISOString() : syncStatusState.lastSyncedAt,
  };
  syncListeners.forEach((cb) => cb());
}

function subscribeSyncStatus(cb: () => void): () => void {
  syncListeners.add(cb);
  return () => {
    syncListeners.delete(cb);
  };
}

export function useFinanceSyncStatus() {
  return useSyncExternalStore(
    subscribeSyncStatus,
    () => syncStatusState,
    () => SERVER_SYNC_SNAPSHOT
  );
}

function toSummary(
  user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | null
): AuthUserSummary | null {
  if (!user) return null;
  const metaName =
    typeof user.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name
      : typeof user.user_metadata?.full_name === 'string'
        ? user.user_metadata.full_name
        : '';
  const email = user.email ?? '';
  return {
    id: user.id,
    email,
    displayName: metaName.trim() || email.split('@')[0] || 'Account',
  };
}

function emitAuth(prevId: string | null) {
  authListeners.forEach((l) => l());
  const nextId = authSnapshot.user?.id ?? null;
  if (prevId !== nextId) {
    userScopeListeners.forEach((cb) => cb(nextId));
  }
}

export function initMobileAuth() {
  if (authInitialized) return;
  authInitialized = true;
  const client = getSupabaseMobileClient();
  if (!client) {
    authSnapshot = { status: 'unconfigured', user: null };
    authListeners.forEach((l) => l());
    return;
  }

  void client.auth.getUser().then(({ data }) => {
    const prev = authSnapshot.user?.id ?? null;
    const summary = toSummary(data.user ?? null);
    authSnapshot = {
      status: summary ? 'signed-in' : 'signed-out',
      user: summary,
    };
    emitAuth(prev);
  });

  client.auth.onAuthStateChange((_event, session) => {
    const prev = authSnapshot.user?.id ?? null;
    const summary = toSummary(session?.user ?? null);
    authSnapshot = {
      status: summary ? 'signed-in' : 'signed-out',
      user: summary,
    };
    emitAuth(prev);
  });
}

export function getCurrentMobileUserId(): string | null {
  return authSnapshot.user?.id ?? null;
}

export function subscribeMobileUserScope(cb: (userId: string | null) => void): () => void {
  userScopeListeners.add(cb);
  return () => userScopeListeners.delete(cb);
}

function subscribeMobileAuth(cb: () => void): () => void {
  authListeners.add(cb);
  return () => {
    authListeners.delete(cb);
  };
}

export function useMobileAuth(): AuthSnapshot {
  useEffect(() => {
    initMobileAuth();
  }, []);

  return useSyncExternalStore(
    subscribeMobileAuth,
    () => authSnapshot,
    () => SERVER_AUTH_SNAPSHOT
  );
}

export async function signInMobile(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseMobileClient();
  if (!client) return { ok: false, error: 'Supabase not configured in .env.local' };
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function signUpMobile(
  email: string,
  password: string,
  displayName?: string
): Promise<{ ok: boolean; error?: string; needsConfirmation?: boolean }> {
  const client = getSupabaseMobileClient();
  if (!client) return { ok: false, error: 'Supabase not configured in .env.local' };
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: displayName ? { data: { display_name: displayName.trim() } } : undefined,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, needsConfirmation: !data.session };
}

export async function signOutMobile(): Promise<void> {
  const client = getSupabaseMobileClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function fetchModuleStateFromCloud<T>(
  userId: string,
  moduleKey: CloudModuleKey
): Promise<{ exists: boolean; data: T | null; error?: string }> {
  const client = getSupabaseMobileClient();
  if (!client) return { exists: false, data: null };

  setFinanceSyncStatus('syncing', null);
  try {
    const { data, error } = await client
      .from('user_module_states')
      .select('data')
      .eq('user_id', userId)
      .eq('module', moduleKey)
      .maybeSingle();

    if (error) {
      setFinanceSyncStatus('error', error.message);
      return { exists: false, data: null, error: error.message };
    }
    setFinanceSyncStatus('synced', null);
    if (!data) return { exists: false, data: null };
    return { exists: true, data: data.data as T };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Cloud fetch failed';
    setFinanceSyncStatus('error', msg);
    return { exists: false, data: null, error: msg };
  }
}

export async function pushModuleStateToCloud<T>(
  userId: string,
  moduleKey: CloudModuleKey,
  data: T
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseMobileClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };

  setFinanceSyncStatus('syncing', null);
  try {
    const { error } = await client.from('user_module_states').upsert(
      {
        user_id: userId,
        module: moduleKey,
        data,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,module' }
    );

    if (error) {
      setFinanceSyncStatus('error', error.message);
      return { ok: false, error: error.message };
    }
    setFinanceSyncStatus('synced', null);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Cloud save failed';
    setFinanceSyncStatus('error', msg);
    return { ok: false, error: msg };
  }
}
