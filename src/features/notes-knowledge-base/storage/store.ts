import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import {
  fetchModuleStateFromCloud,
  getCurrentMobileUserId,
  initMobileAuth,
  pushModuleStateToCloud,
  subscribeMobileUserScope,
} from '@/lib/supabase';
import type { BadgeColor } from '@/theme/tokens';
import { buildSeedNotes, SEED_FOLDERS } from '../data/seed';
import {
  DEFAULT_NOTES_PREFERENCES,
  type NoteColorAccent,
  type NoteFolder,
  type NoteItem,
  type NoteSnapshot,
  type NotesPreferences,
  type NotesStoreData,
} from '../types/notes';
import { normalizeTagInput } from '../utils/markdown';

const BASE_STORAGE_KEY = 'utility-hub:notes-kb-root-v1';

function getStorageKey(userId: string | null): string {
  return userId ? `${BASE_STORAGE_KEY}:${userId}` : BASE_STORAGE_KEY;
}

export function createNoteId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultStoreData(
  seedIso = '2026-01-01T09:00:00.000Z'
): NotesStoreData {
  return {
    version: 1,
    folders: SEED_FOLDERS.map((f) => ({ ...f })),
    notes: buildSeedNotes(seedIso),
    preferences: { ...DEFAULT_NOTES_PREFERENCES },
  };
}

function mergeWithDefaults(raw: unknown): NotesStoreData {
  const defaults = createDefaultStoreData();
  if (!raw || typeof raw !== 'object') return defaults;
  const rec = raw as Partial<NotesStoreData>;
  const folders =
    Array.isArray(rec.folders) && rec.folders.length > 0
      ? (rec.folders as NoteFolder[])
      : defaults.folders;
  return {
    version: 1,
    folders,
    notes: Array.isArray(rec.notes) ? (rec.notes as NoteItem[]) : defaults.notes,
    preferences: {
      ...DEFAULT_NOTES_PREFERENCES,
      ...(rec.preferences ?? {}),
    },
  };
}

export interface NotesStoreSnapshot {
  data: NotesStoreData;
  isHydrated: boolean;
}

const SERVER_DATA: NotesStoreData = createDefaultStoreData();
const SERVER_SNAPSHOT: NotesStoreSnapshot = {
  data: SERVER_DATA,
  isHydrated: false,
};

let clientData: NotesStoreData = SERVER_DATA;
let hydrated = false;
let currentSnapshot: NotesStoreSnapshot = SERVER_SNAPSHOT;
let initStarted = false;
let activeScopeUserId: string | null = null;
let authBound = false;
let cloudPushTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function notify() {
  currentSnapshot = { data: clientData, isHydrated: hydrated };
  listeners.forEach((cb) => cb());
}

function subscribeNotesStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getNotesSnapshot(): NotesStoreSnapshot {
  return currentSnapshot;
}

function getServerNotesSnapshot(): NotesStoreSnapshot {
  return SERVER_SNAPSHOT;
}

function scheduleCloudPush(userId: string | null, next: NotesStoreData) {
  if (!userId) return;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => {
    cloudPushTimer = null;
    if (activeScopeUserId !== userId) return;
    void pushModuleStateToCloud(userId, 'notes', next);
  }, 700);
}

async function persistState(
  next: NotesStoreData,
  syncCloud = true
): Promise<void> {
  const scopeId = activeScopeUserId;
  clientData = next;
  hydrated = true;
  notify();

  try {
    await AsyncStorage.setItem(getStorageKey(scopeId), JSON.stringify(next));
  } catch {
    // Ignore storage error
  }

  if (syncCloud && scopeId) {
    scheduleCloudPush(scopeId, next);
  }
}

function bindAuthListener() {
  if (authBound) return;
  authBound = true;
  initMobileAuth();
  subscribeMobileUserScope((nextUserId) => {
    if (nextUserId === activeScopeUserId && initStarted) return;
    if (cloudPushTimer) {
      clearTimeout(cloudPushTimer);
      cloudPushTimer = null;
    }
    activeScopeUserId = nextUserId;
    initStarted = false;
    hydrated = false;
    clientData = createDefaultStoreData();
    notify();
    void initializeNotesStore();
  });
}

export async function initializeNotesStore(): Promise<void> {
  if (initStarted) return;
  initStarted = true;
  bindAuthListener();

  activeScopeUserId = getCurrentMobileUserId();
  const scopeId = activeScopeUserId;
  let loaded: NotesStoreData | null = null;

  try {
    const raw = await AsyncStorage.getItem(getStorageKey(scopeId));
    if (raw) loaded = mergeWithDefaults(JSON.parse(raw));
  } catch {
    // Ignore
  }

  if (scopeId) {
    const cloud = await fetchModuleStateFromCloud<NotesStoreData>(
      scopeId,
      'notes'
    );
    if (activeScopeUserId !== scopeId) return;
    if (cloud.exists && cloud.data) {
      loaded = mergeWithDefaults(cloud.data);
      try {
        await AsyncStorage.setItem(getStorageKey(scopeId), JSON.stringify(loaded));
      } catch {
        // Ignore
      }
    } else if (loaded && !cloud.error) {
      void pushModuleStateToCloud(scopeId, 'notes', loaded);
    }
  }

  if (activeScopeUserId !== scopeId) return;
  clientData = loaded ?? createDefaultStoreData(new Date().toISOString());
  hydrated = true;
  notify();

  if (!loaded) {
    try {
      await AsyncStorage.setItem(
        getStorageKey(scopeId),
        JSON.stringify(clientData)
      );
    } catch {
      // Ignore
    }
  }
}

export async function syncNotesNowWithCloud(): Promise<void> {
  const scopeId = activeScopeUserId;
  if (!scopeId) return;
  const cloud = await fetchModuleStateFromCloud<NotesStoreData>(
    scopeId,
    'notes'
  );
  if (cloud.exists && cloud.data) {
    const normalized = mergeWithDefaults(cloud.data);
    clientData = normalized;
    hydrated = true;
    notify();
    await AsyncStorage.setItem(
      getStorageKey(scopeId),
      JSON.stringify(normalized)
    );
  } else if (!cloud.error) {
    await pushModuleStateToCloud(scopeId, 'notes', clientData);
  }
}

export function useNotesState(): NotesStoreSnapshot {
  useEffect(() => {
    void initializeNotesStore();
  }, []);

  return useSyncExternalStore(
    subscribeNotesStore,
    getNotesSnapshot,
    getServerNotesSnapshot
  );
}

// ============================================================================
// Preferences
// ============================================================================

export function updateNotesPreferences(patch: Partial<NotesPreferences>) {
  void persistState({
    ...clientData,
    preferences: { ...clientData.preferences, ...patch },
  });
}

// ============================================================================
// Folders CRUD
// ============================================================================

export function addNoteFolder(input: {
  name: string;
  color: BadgeColor;
  parentId?: string | null;
}): NoteFolder {
  const created: NoteFolder = {
    id: createNoteId('folder'),
    name: input.name.trim() || 'Untitled Folder',
    color: input.color,
    parentId: input.parentId ?? null,
    createdAt: new Date().toISOString(),
  };
  void persistState({
    ...clientData,
    folders: [...clientData.folders, created],
  });
  return created;
}

export function updateNoteFolder(
  folderId: string,
  patch: Partial<Pick<NoteFolder, 'name' | 'color' | 'parentId'>>
) {
  void persistState({
    ...clientData,
    folders: clientData.folders.map((f) =>
      f.id === folderId
        ? {
            ...f,
            ...patch,
            name: patch.name !== undefined ? patch.name.trim() || f.name : f.name,
          }
        : f
    ),
  });
}

export function deleteNoteFolder(folderId: string) {
  const target = clientData.folders.find((f) => f.id === folderId);
  if (!target || target.isSystem) return;
  const fallbackId =
    clientData.folders.find((f) => f.isSystem)?.id ?? 'folder-general';
  void persistState({
    ...clientData,
    folders: clientData.folders
      .filter((f) => f.id !== folderId)
      .map((f) =>
        f.parentId === folderId
          ? { ...f, parentId: target.parentId ?? null }
          : f
      ),
    notes: clientData.notes.map((n) =>
      n.folderId === folderId ? { ...n, folderId: fallbackId } : n
    ),
  });
}

// ============================================================================
// Notes CRUD, Tags & Trash
// ============================================================================

export function createNote(input?: {
  title?: string;
  content?: string;
  folderId?: string;
  tags?: string[];
  color?: NoteColorAccent;
  pinned?: boolean;
}): NoteItem {
  const now = new Date().toISOString();
  const note: NoteItem = {
    id: createNoteId('note'),
    title: input?.title ?? '',
    content: input?.content ?? '',
    folderId: input?.folderId ?? 'folder-general',
    tags: input?.tags ?? [],
    color: input?.color ?? 'default',
    pinned: input?.pinned ?? false,
    trashed: false,
    attachments: [],
    createdAt: now,
    updatedAt: now,
  };
  void persistState({
    ...clientData,
    notes: [note, ...clientData.notes],
  });
  return note;
}

export function updateNote(
  noteId: string,
  patch: Partial<Omit<NoteItem, 'id' | 'createdAt'>>
) {
  const now = new Date().toISOString();
  void persistState({
    ...clientData,
    notes: clientData.notes.map((n) =>
      n.id === noteId
        ? {
            ...n,
            ...patch,
            updatedAt: now,
          }
        : n
    ),
  });
}

export function duplicateNote(noteId: string): NoteItem | null {
  const source = clientData.notes.find((n) => n.id === noteId);
  if (!source) return null;
  const now = new Date().toISOString();
  const copy: NoteItem = {
    ...source,
    id: createNoteId('note'),
    title: source.title ? `${source.title} (Copy)` : 'Untitled Note (Copy)',
    pinned: false,
    trashed: false,
    trashedAt: undefined,
    createdAt: now,
    updatedAt: now,
    tags: [...source.tags],
    attachments: source.attachments.map((a) => ({ ...a })),
  };
  void persistState({
    ...clientData,
    notes: [copy, ...clientData.notes],
  });
  return copy;
}

export function addTagToNote(noteId: string, rawTag: string) {
  const tag = normalizeTagInput(rawTag);
  if (!tag) return;
  const target = clientData.notes.find((n) => n.id === noteId);
  if (!target || target.tags.includes(tag)) return;
  updateNote(noteId, { tags: [...target.tags, tag] });
}

export function removeTagFromNote(noteId: string, tag: string) {
  const target = clientData.notes.find((n) => n.id === noteId);
  if (!target) return;
  updateNote(noteId, { tags: target.tags.filter((t) => t !== tag) });
}

export function moveNoteToTrash(noteId: string) {
  const now = new Date().toISOString();
  void persistState({
    ...clientData,
    notes: clientData.notes.map((n) =>
      n.id === noteId
        ? { ...n, trashed: true, pinned: false, trashedAt: now, updatedAt: now }
        : n
    ),
  });
}

export function restoreNoteFromTrash(noteId: string) {
  const now = new Date().toISOString();
  void persistState({
    ...clientData,
    notes: clientData.notes.map((n) =>
      n.id === noteId
        ? { ...n, trashed: false, trashedAt: undefined, updatedAt: now }
        : n
    ),
  });
}

export function deleteNotePermanently(noteId: string) {
  void persistState({
    ...clientData,
    notes: clientData.notes.filter((n) => n.id !== noteId),
  });
}

export function emptyTrashNotes() {
  void persistState({
    ...clientData,
    notes: clientData.notes.filter((n) => !n.trashed),
  });
}

// ============================================================================
// Daily Notes & Version Snapshots
// ============================================================================

export function openOrCreateDailyNote(todayIso: string): NoteItem {
  const dailyTitle = `Daily Note · ${todayIso}`;
  const existing = clientData.notes.find(
    (n) =>
      !n.trashed && n.title.trim().toLowerCase() === dailyTitle.toLowerCase()
  );
  if (existing) return existing;

  return createNote({
    title: dailyTitle,
    folderId: 'folder-general',
    tags: ['daily'],
    color: 'blue',
    content: `# Daily Note · ${todayIso}

## Top Focus Today
- [ ] 
- [ ] 

## Notes & Highlights
- 

## End-of-Day Reflection
> [!NOTE]
> What moved forward today? What deserves attention tomorrow?`,
  });
}

export function saveNoteSnapshot(noteId: string, force = false): boolean {
  const target = clientData.notes.find((n) => n.id === noteId);
  if (!target || target.trashed) return false;

  const existing = target.snapshots ?? [];
  const latest = existing[0];
  if (
    !force &&
    latest &&
    latest.title === target.title &&
    latest.content === target.content
  ) {
    return false;
  }
  if (!force && latest) {
    const elapsedMs = Date.now() - new Date(latest.savedAt).getTime();
    if (elapsedMs < 5 * 60 * 1000) return false;
  }

  const snap: NoteSnapshot = {
    id: createNoteId('snap'),
    title: target.title,
    content: target.content,
    savedAt: new Date().toISOString(),
  };

  void persistState({
    ...clientData,
    notes: clientData.notes.map((n) =>
      n.id === noteId
        ? { ...n, snapshots: [snap, ...existing].slice(0, 20) }
        : n
    ),
  });
  return true;
}

export function restoreNoteSnapshot(noteId: string, snapshotId: string) {
  const target = clientData.notes.find((n) => n.id === noteId);
  const snap = target?.snapshots?.find((s) => s.id === snapshotId);
  if (!target || !snap) return;

  const currentBackup: NoteSnapshot = {
    id: createNoteId('snap'),
    title: target.title,
    content: target.content,
    savedAt: new Date().toISOString(),
  };

  const nextSnapshots = [currentBackup, ...(target.snapshots ?? [])].slice(
    0,
    20
  );
  void persistState({
    ...clientData,
    notes: clientData.notes.map((n) =>
      n.id === noteId
        ? {
            ...n,
            title: snap.title,
            content: snap.content,
            snapshots: nextSnapshots,
            updatedAt: new Date().toISOString(),
          }
        : n
    ),
  });
}

export function getNotesStoreSnapshotData(): NotesStoreData {
  return clientData;
}

export function exportNotesBackupJson(): string {
  return JSON.stringify(clientData, null, 2);
}

export function importNotesBackupPayload(
  raw: unknown
): { ok: true; noteCount: number } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid notes backup object.' };
  }
  const obj = raw as Partial<NotesStoreData>;
  if (!Array.isArray(obj.notes)) {
    return { ok: false, error: 'Backup is not a valid Notes & KB file.' };
  }
  const next = mergeWithDefaults(obj);
  void persistState(next);
  return { ok: true, noteCount: next.notes.length };
}

export function resetNotesWorkspace(mode: 'starter' | 'empty') {
  if (mode === 'starter') {
    void persistState(createDefaultStoreData(new Date().toISOString()));
    return;
  }
  void persistState({
    version: 1,
    folders: [
      {
        id: 'folder-general',
        name: 'General',
        color: 'brand',
        isSystem: true,
        createdAt: new Date().toISOString(),
      },
    ],
    notes: [],
    preferences: { ...DEFAULT_NOTES_PREFERENCES },
  });
}
