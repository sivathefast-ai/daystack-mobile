import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import { getTodayIsoDate } from '@/lib/format';
import {
  fetchModuleStateFromCloud,
  getCurrentMobileUserId,
  initMobileAuth,
  pushModuleStateToCloud,
  subscribeMobileUserScope,
} from '@/lib/supabase';
import {
  buildSampleHobbySessions,
  buildStarterTasks,
  SEED_HOBBIES,
  SEED_LIFE_GOALS,
  SEED_PROJECTS,
} from '../data/seed';
import {
  DEFAULT_TODO_HOBBY_PREFERENCES,
  type FocusSessionRecord,
  type HobbyProfile,
  type HobbyProjectMilestone,
  type HobbySessionLog,
  type LifeGoalItem,
  type TaskProject,
  type TaskStatus,
  type TodoHobbyPreferences,
  type TodoHobbyStoreData,
  type TodoTask,
} from '../types/tracker';
import { computeNextRecurrenceDate } from '../utils/tracker';

const BASE_STORAGE_KEY = 'utility-hub:todo-hobby-root-v1';

function getStorageKey(userId: string | null): string {
  return userId ? `${BASE_STORAGE_KEY}:${userId}` : BASE_STORAGE_KEY;
}

export function createTodoId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultStoreData(seedDate = '2026-01-01'): TodoHobbyStoreData {
  return {
    version: 1,
    projects: SEED_PROJECTS.map((p) => ({
      ...p,
      sections: p.sections.map((s) => ({ ...s })),
    })),
    tasks: buildStarterTasks(seedDate),
    hobbies: SEED_HOBBIES.map((h) => ({
      ...h,
      skippedDates: [...h.skippedDates],
      milestones: h.milestones.map((m) => ({
        ...m,
        checklist: m.checklist.map((c) => ({ ...c })),
      })),
    })),
    hobbySessions: [],
    focusHistory: [],
    lifeGoals: SEED_LIFE_GOALS.map((g) => ({
      ...g,
      milestones: g.milestones.map((m) => ({ ...m })),
    })),
    preferences: { ...DEFAULT_TODO_HOBBY_PREFERENCES },
  };
}

function mergeWithDefaults(raw: unknown): TodoHobbyStoreData {
  const defaults = createDefaultStoreData();
  if (!raw || typeof raw !== 'object') return defaults;
  const rec = raw as Partial<TodoHobbyStoreData>;
  const projects =
    Array.isArray(rec.projects) && rec.projects.length > 0
      ? (rec.projects as TaskProject[])
      : defaults.projects;

  return {
    version: 1,
    projects,
    tasks: Array.isArray(rec.tasks) ? (rec.tasks as TodoTask[]) : defaults.tasks,
    hobbies: Array.isArray(rec.hobbies)
      ? (rec.hobbies as HobbyProfile[])
      : defaults.hobbies,
    hobbySessions: Array.isArray(rec.hobbySessions)
      ? (rec.hobbySessions as HobbySessionLog[])
      : [],
    focusHistory: Array.isArray(rec.focusHistory)
      ? (rec.focusHistory as FocusSessionRecord[])
      : [],
    lifeGoals: Array.isArray(rec.lifeGoals)
      ? (rec.lifeGoals as LifeGoalItem[])
      : defaults.lifeGoals,
    preferences: {
      ...DEFAULT_TODO_HOBBY_PREFERENCES,
      ...(rec.preferences ?? {}),
    },
  };
}

export interface TodoStoreSnapshot {
  data: TodoHobbyStoreData;
  isHydrated: boolean;
}

const SERVER_DATA = createDefaultStoreData();
const SERVER_SNAPSHOT: TodoStoreSnapshot = {
  data: SERVER_DATA,
  isHydrated: false,
};

let clientData: TodoHobbyStoreData = SERVER_DATA;
let hydrated = false;
let currentSnapshot: TodoStoreSnapshot = SERVER_SNAPSHOT;
let initStarted = false;
let activeScopeUserId: string | null = null;
let authBound = false;
let cloudPushTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function notify() {
  currentSnapshot = { data: clientData, isHydrated: hydrated };
  listeners.forEach((cb) => cb());
}

function subscribeTodoStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getTodoSnapshot(): TodoStoreSnapshot {
  return currentSnapshot;
}

function getServerTodoSnapshot(): TodoStoreSnapshot {
  return SERVER_SNAPSHOT;
}

function scheduleCloudPush(userId: string | null, next: TodoHobbyStoreData) {
  if (!userId) return;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => {
    cloudPushTimer = null;
    if (activeScopeUserId !== userId) return;
    void pushModuleStateToCloud(userId, 'todo', next);
  }, 700);
}

async function persistState(
  next: TodoHobbyStoreData,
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
    void initializeTodoStore();
  });
}

export async function initializeTodoStore(): Promise<void> {
  if (initStarted) return;
  initStarted = true;
  bindAuthListener();

  activeScopeUserId = getCurrentMobileUserId();
  const scopeId = activeScopeUserId;
  let loaded: TodoHobbyStoreData | null = null;

  try {
    const raw = await AsyncStorage.getItem(getStorageKey(scopeId));
    if (raw) loaded = mergeWithDefaults(JSON.parse(raw));
  } catch {
    // Ignore
  }

  if (scopeId) {
    const cloud = await fetchModuleStateFromCloud<TodoHobbyStoreData>(
      scopeId,
      'todo'
    );
    if (activeScopeUserId !== scopeId) return;
    if (cloud.exists && cloud.data) {
      loaded = mergeWithDefaults(cloud.data);
      try {
        await AsyncStorage.setItem(
          getStorageKey(scopeId),
          JSON.stringify(loaded)
        );
      } catch {
        // Ignore
      }
    } else if (loaded && !cloud.error) {
      void pushModuleStateToCloud(scopeId, 'todo', loaded);
    }
  }

  if (activeScopeUserId !== scopeId) return;
  clientData = loaded ?? createDefaultStoreData(getTodayIsoDate());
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

export async function syncTodoNowWithCloud(): Promise<void> {
  const scopeId = activeScopeUserId;
  if (!scopeId) return;
  const cloud = await fetchModuleStateFromCloud<TodoHobbyStoreData>(
    scopeId,
    'todo'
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
    await pushModuleStateToCloud(scopeId, 'todo', clientData);
  }
}

export function useTodoHobbyState(): TodoStoreSnapshot {
  useEffect(() => {
    void initializeTodoStore();
  }, []);

  return useSyncExternalStore(
    subscribeTodoStore,
    getTodoSnapshot,
    getServerTodoSnapshot
  );
}

// ============================================================================
// Sample Data & Preferences
// ============================================================================

export function loadSampleHobbySessions(todayIso: string) {
  const samples = buildSampleHobbySessions(todayIso);
  const existing = new Set(clientData.hobbySessions.map((s) => s.id));
  const merged = [...clientData.hobbySessions];
  for (const item of samples) {
    if (!existing.has(item.id)) merged.push(item);
  }
  merged.sort((a, b) => b.date.localeCompare(a.date));
  void persistState({ ...clientData, hobbySessions: merged });
}

export function updateTodoHobbyPreferences(
  patch: Partial<TodoHobbyPreferences>
) {
  void persistState({
    ...clientData,
    preferences: { ...clientData.preferences, ...patch },
  });
}

export function getTodoStoreSnapshotData(): TodoHobbyStoreData {
  return clientData;
}

export function exportTodoBackupJson(): string {
  return JSON.stringify(clientData, null, 2);
}

export function importTodoBackupPayload(
  raw: unknown
): { ok: true; taskCount: number; hobbyCount: number } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid to-do & hobby backup object.' };
  }
  const obj = raw as Partial<TodoHobbyStoreData>;
  if (!Array.isArray(obj.tasks) && !Array.isArray(obj.hobbies)) {
    return {
      ok: false,
      error: 'Backup does not look like a To-Do & Hobby Tracker file.',
    };
  }
  const next = mergeWithDefaults(obj);
  void persistState(next);
  return {
    ok: true,
    taskCount: next.tasks.length,
    hobbyCount: next.hobbies.length,
  };
}

export function resetTodoHobbyData(
  mode: 'starter' | 'empty',
  todayIso: string
) {
  if (mode === 'starter') {
    void persistState(createDefaultStoreData(todayIso));
    return;
  }
  void persistState({
    version: 1,
    projects: [
      {
        id: 'proj-inbox',
        name: 'Inbox',
        color: 'brand',
        icon: 'inbox',
        isSystem: true,
        sections: [],
        createdAt: new Date().toISOString(),
      },
    ],
    tasks: [],
    hobbies: [],
    hobbySessions: [],
    focusHistory: [],
    lifeGoals: [],
    preferences: { ...DEFAULT_TODO_HOBBY_PREFERENCES },
  });
}

// ============================================================================
// Projects
// ============================================================================

export function addTaskProject(
  input: Omit<TaskProject, 'id' | 'sections' | 'createdAt'>
): TaskProject {
  const created: TaskProject = {
    ...input,
    id: createTodoId('proj'),
    sections: [],
    createdAt: new Date().toISOString(),
  };
  void persistState({
    ...clientData,
    projects: [...clientData.projects, created],
  });
  return created;
}

export function deleteTaskProject(projectId: string) {
  const proj = clientData.projects.find((p) => p.id === projectId);
  if (!proj || proj.isSystem) return;
  void persistState({
    ...clientData,
    projects: clientData.projects.filter((p) => p.id !== projectId),
    tasks: clientData.tasks.map((t) =>
      t.projectId === projectId
        ? { ...t, projectId: 'proj-inbox', sectionId: undefined }
        : t
    ),
  });
}

// ============================================================================
// Tasks & Subtasks
// ============================================================================

export function addTask(
  input: Omit<TodoTask, 'id' | 'createdAt' | 'timeSpentMinutes'>
): TodoTask {
  const task: TodoTask = {
    ...input,
    id: createTodoId('task'),
    timeSpentMinutes: 0,
    createdAt: new Date().toISOString(),
  };
  void persistState({
    ...clientData,
    tasks: [task, ...clientData.tasks],
  });
  return task;
}

export function updateTask(
  taskId: string,
  patch: Partial<Omit<TodoTask, 'id' | 'createdAt'>>
) {
  void persistState({
    ...clientData,
    tasks: clientData.tasks.map((t) =>
      t.id === taskId ? { ...t, ...patch } : t
    ),
  });
}

export function duplicateTask(taskId: string) {
  const source = clientData.tasks.find((t) => t.id === taskId);
  if (!source) return;
  const copy: TodoTask = {
    ...source,
    id: createTodoId('task'),
    title: `${source.title} (Copy)`,
    status: 'todo',
    completedAt: undefined,
    createdAt: new Date().toISOString(),
    subtasks: source.subtasks.map((s) => ({
      ...s,
      id: createTodoId('sub'),
      completed: false,
    })),
  };
  void persistState({
    ...clientData,
    tasks: [copy, ...clientData.tasks],
  });
}

export function deleteTask(taskId: string) {
  void persistState({
    ...clientData,
    tasks: clientData.tasks.filter((t) => t.id !== taskId),
  });
}

export function toggleTaskCompleted(taskId: string, todayIso: string) {
  const target = clientData.tasks.find((t) => t.id === taskId);
  if (!target) return;
  const markingDone = target.status !== 'done';
  const nowIso = new Date().toISOString();

  const nextTasks = clientData.tasks.map((t) =>
    t.id === taskId
      ? {
          ...t,
          status: markingDone ? ('done' as const) : ('todo' as const),
          completedAt: markingDone ? nowIso : undefined,
        }
      : t
  );

  if (markingDone && target.recurrence.kind !== 'none') {
    const baseDate = target.dueDate ?? todayIso;
    const nextDate = computeNextRecurrenceDate(baseDate, target.recurrence);
    if (nextDate) {
      nextTasks.unshift({
        ...target,
        id: createTodoId('task'),
        status: 'todo',
        dueDate: nextDate,
        completedAt: undefined,
        timeSpentMinutes: 0,
        createdAt: nowIso,
        subtasks: target.subtasks.map((s) => ({
          ...s,
          id: createTodoId('sub'),
          completed: false,
        })),
      });
    }
  }

  void persistState({ ...clientData, tasks: nextTasks });
}

export function setTaskStatus(
  taskId: string,
  nextStatus: TaskStatus,
  todayIso: string
) {
  const target = clientData.tasks.find((t) => t.id === taskId);
  if (!target || target.status === nextStatus) return;

  if (nextStatus === 'done') {
    toggleTaskCompleted(taskId, todayIso);
    return;
  }

  void persistState({
    ...clientData,
    tasks: clientData.tasks.map((t) =>
      t.id === taskId
        ? { ...t, status: nextStatus, completedAt: undefined }
        : t
    ),
  });
}

export function toggleSubtaskCompleted(taskId: string, subtaskId: string) {
  void persistState({
    ...clientData,
    tasks: clientData.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            subtasks: t.subtasks.map((s) =>
              s.id === subtaskId ? { ...s, completed: !s.completed } : s
            ),
          }
        : t
    ),
  });
}

export function addSubtaskToTask(taskId: string, title: string) {
  const trimmed = title.trim();
  if (!trimmed) return;
  void persistState({
    ...clientData,
    tasks: clientData.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            subtasks: [
              ...t.subtasks,
              { id: createTodoId('sub'), title: trimmed, completed: false },
            ],
          }
        : t
    ),
  });
}

export function deleteSubtaskFromTask(taskId: string, subtaskId: string) {
  void persistState({
    ...clientData,
    tasks: clientData.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            subtasks: t.subtasks.filter((s) => s.id !== subtaskId),
          }
        : t
    ),
  });
}

// ============================================================================
// Hobbies, Milestones & Session Logging
// ============================================================================

export function addHobbyProfile(
  input: Omit<
    HobbyProfile,
    'id' | 'milestones' | 'streakFreezesRemaining' | 'skippedDates' | 'createdAt'
  >
): HobbyProfile {
  const created: HobbyProfile = {
    ...input,
    id: createTodoId('hobby'),
    milestones: [],
    streakFreezesRemaining: 2,
    skippedDates: [],
    createdAt: new Date().toISOString(),
  };
  void persistState({
    ...clientData,
    hobbies: [created, ...clientData.hobbies],
  });
  return created;
}

export function updateHobbyProfile(
  hobbyId: string,
  patch: Partial<Omit<HobbyProfile, 'id' | 'createdAt'>>
) {
  void persistState({
    ...clientData,
    hobbies: clientData.hobbies.map((h) =>
      h.id === hobbyId ? { ...h, ...patch } : h
    ),
  });
}

export function deleteHobbyProfile(hobbyId: string) {
  void persistState({
    ...clientData,
    hobbies: clientData.hobbies.filter((h) => h.id !== hobbyId),
    hobbySessions: clientData.hobbySessions.filter(
      (s) => s.hobbyId !== hobbyId
    ),
  });
}

export function logHobbySession(
  input: Omit<HobbySessionLog, 'id' | 'createdAt'>
): HobbySessionLog {
  const log: HobbySessionLog = {
    ...input,
    id: createTodoId('hs'),
    createdAt: new Date().toISOString(),
  };

  let nextHobbies = clientData.hobbies;
  if (input.milestoneId && input.quantity && input.quantity > 0) {
    nextHobbies = clientData.hobbies.map((h) => {
      if (h.id !== input.hobbyId) return h;
      return {
        ...h,
        milestones: h.milestones.map((m) => {
          if (m.id !== input.milestoneId) return m;
          const nextVal = m.currentValue + input.quantity!;
          return {
            ...m,
            currentValue: nextVal,
            completed: nextVal >= m.targetValue,
          };
        }),
      };
    });
  }

  const nextSessions = [log, ...clientData.hobbySessions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );

  void persistState({
    ...clientData,
    hobbies: nextHobbies,
    hobbySessions: nextSessions,
  });
  return log;
}

export function deleteHobbySession(sessionId: string) {
  void persistState({
    ...clientData,
    hobbySessions: clientData.hobbySessions.filter((s) => s.id !== sessionId),
  });
}

export function toggleHobbySkipDate(hobbyId: string, dateIso: string) {
  void persistState({
    ...clientData,
    hobbies: clientData.hobbies.map((h) => {
      if (h.id !== hobbyId) return h;
      const exists = h.skippedDates.includes(dateIso);
      if (exists) {
        return {
          ...h,
          skippedDates: h.skippedDates.filter((d) => d !== dateIso),
          streakFreezesRemaining: h.streakFreezesRemaining + 1,
        };
      }
      if (h.streakFreezesRemaining <= 0) return h;
      return {
        ...h,
        skippedDates: [...h.skippedDates, dateIso],
        streakFreezesRemaining: Math.max(0, h.streakFreezesRemaining - 1),
      };
    }),
  });
}

export function addHobbyMilestone(
  hobbyId: string,
  input: {
    title: string;
    targetValue: number;
    unitLabel: string;
    currentValue?: number;
  }
) {
  const trimmed = input.title.trim();
  if (!trimmed) return;
  const target = Math.max(1, input.targetValue);
  const current = Math.max(0, input.currentValue ?? 0);
  const milestone: HobbyProjectMilestone = {
    id: createTodoId('ms'),
    title: trimmed,
    currentValue: current,
    targetValue: target,
    unitLabel: input.unitLabel.trim() || 'units',
    checklist: [],
    completed: current >= target,
    createdAt: new Date().toISOString(),
  };
  void persistState({
    ...clientData,
    hobbies: clientData.hobbies.map((h) =>
      h.id === hobbyId ? { ...h, milestones: [milestone, ...h.milestones] } : h
    ),
  });
}

export function deleteHobbyMilestone(hobbyId: string, milestoneId: string) {
  void persistState({
    ...clientData,
    hobbies: clientData.hobbies.map((h) =>
      h.id === hobbyId
        ? { ...h, milestones: h.milestones.filter((m) => m.id !== milestoneId) }
        : h
    ),
  });
}

export function toggleHobbyMilestoneCheckItem(
  hobbyId: string,
  milestoneId: string,
  itemId: string
) {
  void persistState({
    ...clientData,
    hobbies: clientData.hobbies.map((h) => {
      if (h.id !== hobbyId) return h;
      return {
        ...h,
        milestones: h.milestones.map((m) =>
          m.id === milestoneId
            ? {
                ...m,
                checklist: m.checklist.map((c) =>
                  c.id === itemId ? { ...c, completed: !c.completed } : c
                ),
              }
            : m
        ),
      };
    }),
  });
}

// ============================================================================
// Focus & Pomodoro Timer Sessions
// ============================================================================

export function recordFocusSession(input: {
  mode: 'pomodoro' | 'stopwatch';
  targetType: 'task' | 'hobby' | 'none';
  targetId?: string;
  durationMinutes: number;
  todayIso: string;
  notes?: string;
}): FocusSessionRecord {
  const mins = Math.max(1, Math.round(input.durationMinutes));
  const record: FocusSessionRecord = {
    id: createTodoId('foc'),
    mode: input.mode,
    targetType: input.targetType,
    targetId: input.targetId,
    durationMinutes: mins,
    completedAt: new Date().toISOString(),
  };

  let nextTasks = clientData.tasks;
  if (input.targetType === 'task' && input.targetId) {
    nextTasks = clientData.tasks.map((t) =>
      t.id === input.targetId
        ? { ...t, timeSpentMinutes: t.timeSpentMinutes + mins }
        : t
    );
  }

  let nextSessions = clientData.hobbySessions;
  if (input.targetType === 'hobby' && input.targetId) {
    const hobby = clientData.hobbies.find((h) => h.id === input.targetId);
    const timerHobbyLog: HobbySessionLog = {
      id: createTodoId('hs'),
      hobbyId: input.targetId,
      date: input.todayIso,
      durationMinutes: mins,
      quantity: hobby?.trackingMode === 'habit' ? 1 : undefined,
      moodRating: 4,
      reflection:
        input.notes?.trim() ||
        `Completed ${mins}m ${input.mode === 'pomodoro' ? 'Pomodoro' : 'Stopwatch'} focus session.`,
      source: 'timer',
      createdAt: new Date().toISOString(),
    };
    nextSessions = [timerHobbyLog, ...clientData.hobbySessions];
  }

  void persistState({
    ...clientData,
    tasks: nextTasks,
    hobbySessions: nextSessions,
    focusHistory: [record, ...clientData.focusHistory],
  });
  return record;
}

// ============================================================================
// Bucket List & Lifetime Goals
// ============================================================================

export function addLifeGoal(
  input: Omit<LifeGoalItem, 'id' | 'createdAt'>
): LifeGoalItem {
  const created: LifeGoalItem = {
    ...input,
    id: createTodoId('goal'),
    achievedAt:
      input.status === 'achieved'
        ? input.achievedAt || new Date().toISOString()
        : undefined,
    createdAt: new Date().toISOString(),
  };
  void persistState({
    ...clientData,
    lifeGoals: [created, ...(clientData.lifeGoals ?? [])],
  });
  return created;
}

export function updateLifeGoal(
  goalId: string,
  patch: Partial<Omit<LifeGoalItem, 'id' | 'createdAt'>>
) {
  void persistState({
    ...clientData,
    lifeGoals: (clientData.lifeGoals ?? []).map((g) => {
      if (g.id !== goalId) return g;
      const nextStatus = patch.status ?? g.status;
      return {
        ...g,
        ...patch,
        achievedAt:
          nextStatus === 'achieved'
            ? patch.achievedAt ?? g.achievedAt ?? new Date().toISOString()
            : undefined,
      };
    }),
  });
}

export function deleteLifeGoal(goalId: string) {
  void persistState({
    ...clientData,
    lifeGoals: (clientData.lifeGoals ?? []).filter((g) => g.id !== goalId),
  });
}

export function toggleLifeGoalAchieved(goalId: string) {
  void persistState({
    ...clientData,
    lifeGoals: (clientData.lifeGoals ?? []).map((g) => {
      if (g.id !== goalId) return g;
      const achieving = g.status !== 'achieved';
      return {
        ...g,
        status: achieving ? 'achieved' : 'in_progress',
        achievedAt: achieving ? new Date().toISOString() : undefined,
      };
    }),
  });
}

export function toggleLifeGoalMilestone(goalId: string, milestoneId: string) {
  void persistState({
    ...clientData,
    lifeGoals: (clientData.lifeGoals ?? []).map((g) => {
      if (g.id !== goalId) return g;
      const milestones = g.milestones.map((m) =>
        m.id === milestoneId ? { ...m, completed: !m.completed } : m
      );
      return {
        ...g,
        milestones,
        status:
          g.status === 'dreaming' && milestones.some((m) => m.completed)
            ? 'in_progress'
            : g.status,
      };
    }),
  });
}

export function adjustLifeGoalProgress(goalId: string, delta: number) {
  void persistState({
    ...clientData,
    lifeGoals: (clientData.lifeGoals ?? []).map((g) => {
      if (g.id !== goalId) return g;
      const current = g.currentValue ?? 0;
      const next = Math.max(0, Math.round((current + delta) * 10) / 10);
      const reachedTarget =
        g.targetValue !== undefined && g.targetValue > 0 && next >= g.targetValue;
      return {
        ...g,
        currentValue: next,
        status: reachedTarget
          ? 'achieved'
          : next > 0 && g.status === 'dreaming'
            ? 'in_progress'
            : g.status,
        achievedAt: reachedTarget
          ? g.achievedAt ?? new Date().toISOString()
          : g.achievedAt,
      };
    }),
  });
}
