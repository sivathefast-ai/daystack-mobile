import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import {
  fetchModuleStateFromCloud,
  getCurrentMobileUserId,
  initMobileAuth,
  pushModuleStateToCloud,
  subscribeMobileUserScope,
} from '@/lib/supabase';
import {
  buildSampleWorkoutSessions,
  DEFAULT_WEEKLY_SPLIT,
  SEED_EXERCISES,
  SEED_ROUTINES,
} from '../data/seed-exercises';
import {
  DEFAULT_FITNESS_PREFERENCES,
  type ActiveWorkoutState,
  type BodyMeasurementEntry,
  type BodyWeightEntry,
  type CardioLog,
  type DailyReadinessEntry,
  type DailySplitOverride,
  type DayOfWeekKey,
  type EquipmentType,
  type Exercise,
  type FitnessPreferences,
  type FitnessStoreData,
  type LoggedSet,
  type MuscleGroup,
  type RoutineExercise,
  type RoutineSetTemplate,
  type SplitScheduleMode,
  type WorkoutExerciseLog,
  type WorkoutPRRecord,
  type WorkoutRoutine,
  type WorkoutSession,
} from '../types/fitness';
import {
  computeWorkoutMetrics,
  detectWorkoutPRs,
  getPreviousExerciseSets,
  recomputeWorkoutPRsFrom,
} from '../utils/fitness';

const BASE_STORAGE_KEY = 'utility-hub:fitness-root-v1';

function getStorageKey(userId: string | null): string {
  return userId ? `${BASE_STORAGE_KEY}:${userId}` : BASE_STORAGE_KEY;
}

export function createFitnessId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultFitnessStoreData(): FitnessStoreData {
  return {
    version: 1,
    exercises: SEED_EXERCISES.map((ex) => ({
      ...ex,
      secondaryMuscles: [...ex.secondaryMuscles],
    })),
    routines: SEED_ROUTINES.map((r) => ({
      ...r,
      exercises: r.exercises.map((e) => ({
        ...e,
        sets: e.sets.map((s) => ({ ...s })),
      })),
    })),
    weeklySplit: DEFAULT_WEEKLY_SPLIT.map((d) => ({ ...d })),
    dailySplitOverrides: {},
    nextSplitSlotIndex: null,
    workouts: [],
    activeWorkout: null,
    cardioLogs: [],
    bodyWeights: [],
    bodyMeasurements: [],
    progressPhotos: [],
    readinessLogs: [],
    preferences: { ...DEFAULT_FITNESS_PREFERENCES },
  };
}

const LEGACY_SPLIT_ROUTINES: Record<number, string | null> = {
  1: 'routine-ppl-push',
  2: 'routine-ppl-pull',
  3: null,
  4: 'routine-ppl-legs',
  5: 'routine-ppl-push',
  6: 'routine-ppl-pull',
  0: null,
};

function isLegacyDefaultWeeklySplit(
  split: FitnessStoreData['weeklySplit']
): boolean {
  if (split.length !== 7) return false;
  const seenDays = new Set<number>();
  return split.every((entry) => {
    if (seenDays.has(entry.day)) return false;
    seenDays.add(entry.day);
    return (
      Object.prototype.hasOwnProperty.call(LEGACY_SPLIT_ROUTINES, entry.day) &&
      entry.routineId === LEGACY_SPLIT_ROUTINES[entry.day]
    );
  });
}

function mergeWithDefaults(raw: unknown): FitnessStoreData {
  const defaults = createDefaultFitnessStoreData();
  if (!raw || typeof raw !== 'object') return defaults;
  const candidate = raw as Partial<FitnessStoreData>;

  const storedExercises = Array.isArray(candidate.exercises)
    ? (candidate.exercises as Exercise[])
    : [];
  const storedMap = new Map(storedExercises.map((e) => [e.id, e]));
  for (const seed of defaults.exercises) {
    const existing = storedMap.get(seed.id);
    if (!existing) {
      storedMap.set(seed.id, seed);
    } else if (
      (seed.id === 'ex-wrist-curl' &&
        !existing.isCustom &&
        existing.primaryMuscle === 'Forearms') ||
      ((seed.id === 'ex-back-squat' || seed.id === 'ex-front-squat') &&
        !existing.isCustom &&
        existing.secondaryMuscles.includes('Core'))
    ) {
      storedMap.set(seed.id, seed);
    }
  }

  let routines =
    Array.isArray(candidate.routines) && candidate.routines.length > 0
      ? (candidate.routines as WorkoutRoutine[])
      : defaults.routines;
  if (
    Array.isArray(candidate.routines) &&
    candidate.routines.length > 0 &&
    routines.some((r) => r.id === 'routine-ppl-push')
  ) {
    const routineIds = new Set(routines.map((r) => r.id));
    const missingSeedRoutines = defaults.routines.filter(
      (r) =>
        (r.id === 'routine-ul-upper' || r.id === 'routine-ul-lower') &&
        !routineIds.has(r.id)
    );
    if (missingSeedRoutines.length > 0) {
      routines = [...routines, ...missingSeedRoutines];
    }
  }

  const hasValidStoredSplit =
    Array.isArray(candidate.weeklySplit) && candidate.weeklySplit.length === 7;
  const migratedFromLegacySplit =
    hasValidStoredSplit &&
    isLegacyDefaultWeeklySplit(
      candidate.weeklySplit as FitnessStoreData['weeklySplit']
    );
  const weeklySplit =
    hasValidStoredSplit && !migratedFromLegacySplit
      ? (candidate.weeklySplit as FitnessStoreData['weeklySplit'])
      : defaults.weeklySplit;

  const preferences = {
    ...DEFAULT_FITNESS_PREFERENCES,
    ...(candidate.preferences ?? {}),
  };
  if (migratedFromLegacySplit && preferences.weeklyWorkoutGoal === 4) {
    preferences.weeklyWorkoutGoal = DEFAULT_FITNESS_PREFERENCES.weeklyWorkoutGoal;
  }

  return {
    version: 1,
    exercises: Array.from(storedMap.values()),
    routines,
    weeklySplit,
    workouts: Array.isArray(candidate.workouts)
      ? (candidate.workouts as WorkoutSession[])
      : [],
    activeWorkout:
      candidate.activeWorkout && typeof candidate.activeWorkout === 'object'
        ? (candidate.activeWorkout as ActiveWorkoutState)
        : null,
    cardioLogs: Array.isArray(candidate.cardioLogs)
      ? (candidate.cardioLogs as CardioLog[])
      : [],
    bodyWeights: Array.isArray(candidate.bodyWeights)
      ? (candidate.bodyWeights as BodyWeightEntry[])
      : [],
    bodyMeasurements: Array.isArray(candidate.bodyMeasurements)
      ? (candidate.bodyMeasurements as BodyMeasurementEntry[])
      : [],
    progressPhotos: Array.isArray(candidate.progressPhotos)
      ? candidate.progressPhotos
      : [],
    readinessLogs: Array.isArray(candidate.readinessLogs)
      ? (candidate.readinessLogs as DailyReadinessEntry[])
      : [],
    dailySplitOverrides:
      candidate.dailySplitOverrides &&
      typeof candidate.dailySplitOverrides === 'object' &&
      !Array.isArray(candidate.dailySplitOverrides)
        ? (candidate.dailySplitOverrides as Record<string, DailySplitOverride>)
        : {},
    nextSplitSlotIndex:
      typeof candidate.nextSplitSlotIndex === 'number' &&
      candidate.nextSplitSlotIndex >= 0 &&
      candidate.nextSplitSlotIndex < 7
        ? candidate.nextSplitSlotIndex
        : null,
    preferences,
  };
}

export interface FitnessStoreSnapshot {
  data: FitnessStoreData;
  isHydrated: boolean;
}

const SERVER_DATA = createDefaultFitnessStoreData();
const SERVER_SNAPSHOT: FitnessStoreSnapshot = {
  data: SERVER_DATA,
  isHydrated: false,
};

let clientData: FitnessStoreData = SERVER_DATA;
let hydrated = false;
let currentSnapshot: FitnessStoreSnapshot = SERVER_SNAPSHOT;
let initStarted = false;
let activeScopeUserId: string | null = null;
let authBound = false;
let cloudPushTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function notify() {
  currentSnapshot = { data: clientData, isHydrated: hydrated };
  listeners.forEach((cb) => cb());
}

function subscribeFitnessStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getFitnessSnapshot(): FitnessStoreSnapshot {
  return currentSnapshot;
}

function getServerFitnessSnapshot(): FitnessStoreSnapshot {
  return SERVER_SNAPSHOT;
}

function scheduleCloudPush(userId: string | null, next: FitnessStoreData) {
  if (!userId) return;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => {
    cloudPushTimer = null;
    if (activeScopeUserId !== userId) return;
    void pushModuleStateToCloud(userId, 'fitness', next);
  }, 700);
}

async function persistState(
  next: FitnessStoreData,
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
    clientData = createDefaultFitnessStoreData();
    notify();
    void initializeFitnessStore();
  });
}

export async function initializeFitnessStore(): Promise<void> {
  if (initStarted) return;
  initStarted = true;
  bindAuthListener();

  activeScopeUserId = getCurrentMobileUserId();
  const scopeId = activeScopeUserId;
  let loaded: FitnessStoreData | null = null;

  try {
    const raw = await AsyncStorage.getItem(getStorageKey(scopeId));
    if (raw) loaded = mergeWithDefaults(JSON.parse(raw));
  } catch {
    // Ignore
  }

  if (scopeId) {
    const cloud = await fetchModuleStateFromCloud<FitnessStoreData>(
      scopeId,
      'fitness'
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
      void pushModuleStateToCloud(scopeId, 'fitness', loaded);
    }
  }

  if (activeScopeUserId !== scopeId) return;
  clientData = loaded ?? createDefaultFitnessStoreData();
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

export async function syncFitnessNowWithCloud(): Promise<void> {
  const scopeId = activeScopeUserId;
  if (!scopeId) return;
  const cloud = await fetchModuleStateFromCloud<FitnessStoreData>(
    scopeId,
    'fitness'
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
    await pushModuleStateToCloud(scopeId, 'fitness', clientData);
  }
}

export function useFitnessState(): FitnessStoreSnapshot {
  useEffect(() => {
    void initializeFitnessStore();
  }, []);

  return useSyncExternalStore(
    subscribeFitnessStore,
    getFitnessSnapshot,
    getServerFitnessSnapshot
  );
}

// ============================================================================
// Actions
// ============================================================================

export function updateFitnessPreferences(patch: Partial<FitnessPreferences>) {
  void persistState({
    ...clientData,
    preferences: { ...clientData.preferences, ...patch },
  });
}

export function loadSampleWorkoutHistory() {
  const samples = buildSampleWorkoutSessions();
  const existingIds = new Set(clientData.workouts.map((w) => w.id));
  const merged = [...clientData.workouts];
  for (const s of samples) {
    if (!existingIds.has(s.id)) merged.push(s);
  }
  merged.sort((a, b) =>
    (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
  );
  void persistState({ ...clientData, workouts: merged });
}

export function startEmptyWorkout(name = 'Quick Workout'): ActiveWorkoutState {
  const active: ActiveWorkoutState = {
    id: createFitnessId('wo'),
    name: name.trim() || 'Quick Workout',
    startedAt: new Date().toISOString(),
    notes: '',
    exercises: [],
  };
  void persistState({ ...clientData, activeWorkout: active });
  return active;
}

export function startWorkoutFromRoutine(
  routineId: string,
  options?: { splitSlotIndex?: number }
): ActiveWorkoutState | null {
  const routine = clientData.routines.find((r) => r.id === routineId);
  if (!routine) return null;

  const exercises: WorkoutExerciseLog[] = routine.exercises
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((re, idx) => {
      const exerciseDef = clientData.exercises.find(
        (e) => e.id === re.exerciseId
      );
      const isBw =
        typeof re.isBodyweight === 'boolean'
          ? re.isBodyweight
          : exerciseDef?.trackingType === 'bodyweight_assisted' &&
            !re.sets.some((s) => (s.targetWeight ?? 0) !== 0);
      const prevSets = getPreviousExerciseSets(
        clientData.workouts,
        re.exerciseId
      );
      const sets: LoggedSet[] = re.sets.map((template, sIdx) => {
        const prev = prevSets[sIdx];
        return {
          id: createFitnessId('set'),
          type: template.type,
          weight: isBw ? undefined : (prev?.weight ?? template.targetWeight),
          reps: prev?.reps ?? template.targetReps,
          durationSec: prev?.durationSec ?? template.targetDurationSec,
          distance: prev?.distance ?? template.targetDistance,
          completed: false,
        };
      });

      return {
        id: createFitnessId('wex'),
        exerciseId: re.exerciseId,
        order: idx,
        supersetGroupId: re.supersetGroupId,
        restSeconds: re.restSeconds,
        isBodyweight: isBw || undefined,
        notes: re.notes,
        sets,
      };
    });

  const active: ActiveWorkoutState = {
    id: createFitnessId('wo'),
    name: routine.name,
    routineId: routine.id,
    splitSlotIndex: options?.splitSlotIndex,
    startedAt: new Date().toISOString(),
    notes: routine.notes ?? '',
    exercises,
  };

  void persistState({ ...clientData, activeWorkout: active });
  return active;
}

export function startWorkoutFromPastSession(
  workoutId: string
): ActiveWorkoutState | null {
  const past = clientData.workouts.find((w) => w.id === workoutId);
  if (!past) return null;

  const exercises: WorkoutExerciseLog[] = past.exercises.map((ex, idx) => ({
    id: createFitnessId('wex'),
    exerciseId: ex.exerciseId,
    order: idx,
    supersetGroupId: ex.supersetGroupId,
    restSeconds: ex.restSeconds,
    isBodyweight: ex.isBodyweight,
    notes: ex.notes,
    sets: ex.sets.map((s) => ({
      id: createFitnessId('set'),
      type: s.type,
      weight: ex.isBodyweight ? undefined : s.weight,
      reps: s.reps,
      durationSec: s.durationSec,
      distance: s.distance,
      completed: false,
    })),
  }));

  const active: ActiveWorkoutState = {
    id: createFitnessId('wo'),
    name: past.name,
    routineId: past.routineId,
    startedAt: new Date().toISOString(),
    notes: past.notes,
    exercises,
  };

  void persistState({ ...clientData, activeWorkout: active });
  return active;
}

export function updateActiveWorkout(
  updater: (current: ActiveWorkoutState) => ActiveWorkoutState
) {
  if (!clientData.activeWorkout) return;
  const nextActive = updater(clientData.activeWorkout);
  void persistState({ ...clientData, activeWorkout: nextActive });
}

export function discardActiveWorkout() {
  if (!clientData.activeWorkout) return;
  void persistState({ ...clientData, activeWorkout: null });
}

export function finishActiveWorkout(options: {
  updateBaseRoutine: boolean;
  completedAtIso?: string;
  durationSecOverride?: number;
}): { savedSession: WorkoutSession; prs: WorkoutPRRecord[] } | null {
  const active = clientData.activeWorkout;
  if (!active) return null;

  const cleanedExercises: WorkoutExerciseLog[] = active.exercises
    .map((ex, idx) => ({
      ...ex,
      order: idx,
      sets: ex.sets.filter((s) => s.completed),
    }))
    .filter((ex) => ex.sets.length > 0);

  const completedAt = options.completedAtIso ?? new Date().toISOString();
  const completedMs = new Date(completedAt).getTime();
  const startedMs = new Date(active.startedAt).getTime();

  let durationSec: number;
  if (
    typeof options.durationSecOverride === 'number' &&
    options.durationSecOverride > 0
  ) {
    durationSec = Math.round(options.durationSecOverride);
  } else if (options.completedAtIso) {
    const totalCompletedSets = cleanedExercises.reduce(
      (sum, ex) => sum + ex.sets.length,
      0
    );
    durationSec = Math.max(300, totalCompletedSets * 120);
  } else {
    durationSec = Math.max(1, Math.floor((completedMs - startedMs) / 1000));
  }

  const resolvedStartedAt = options.completedAtIso
    ? new Date(completedMs - durationSec * 1000).toISOString()
    : active.startedAt;

  const exercisesMap = new Map(clientData.exercises.map((e) => [e.id, e]));
  const { totalVolume, completedSetsCount } = computeWorkoutMetrics(
    cleanedExercises,
    exercisesMap
  );

  const prs = detectWorkoutPRs(
    active.id,
    cleanedExercises,
    clientData.workouts,
    exercisesMap,
    clientData.preferences,
    completedAt
  );

  const savedSession: WorkoutSession = {
    id: active.id,
    name: active.name.trim() || 'Workout',
    routineId: active.routineId,
    splitSlotIndex: active.splitSlotIndex,
    startedAt: resolvedStartedAt,
    completedAt,
    durationSec,
    notes: active.notes?.trim() || undefined,
    exercises: cleanedExercises,
    totalVolume,
    completedSetsCount,
    prsAchieved: prs,
  };

  let updatedRoutines = clientData.routines;
  if (
    options.updateBaseRoutine &&
    active.routineId &&
    cleanedExercises.length > 0
  ) {
    updatedRoutines = clientData.routines.map((routine) => {
      if (routine.id !== active.routineId) return routine;
      const nextExercises: RoutineExercise[] = cleanedExercises.map(
        (exLog, idx) => ({
          id: createFitnessId('re'),
          exerciseId: exLog.exerciseId,
          order: idx,
          supersetGroupId: exLog.supersetGroupId,
          restSeconds: exLog.restSeconds,
          isBodyweight: exLog.isBodyweight,
          notes: exLog.notes,
          sets: exLog.sets.map((s) => ({
            id: createFitnessId('rs'),
            type: s.type,
            targetWeight: s.weight,
            targetReps: s.reps,
            targetDurationSec: s.durationSec,
            targetDistance: s.distance,
          })),
        })
      );
      return {
        ...routine,
        exercises: nextExercises,
        updatedAt: completedAt,
      };
    });
  }

  const hasLaterWorkouts =
    Number.isFinite(completedMs) &&
    clientData.workouts.some(
      (w) => new Date(w.completedAt ?? w.startedAt).getTime() >= completedMs
    );

  const nextWorkouts = hasLaterWorkouts
    ? recomputeWorkoutPRsFrom(
        [savedSession, ...clientData.workouts],
        completedMs,
        exercisesMap,
        clientData.preferences
      )
    : [savedSession, ...clientData.workouts].sort((a, b) =>
        (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
      );

  const finalSaved =
    nextWorkouts.find((w) => w.id === savedSession.id) ?? savedSession;

  void persistState({
    ...clientData,
    workouts: nextWorkouts,
    routines: updatedRoutines,
    activeWorkout: null,
    nextSplitSlotIndex: null,
  });

  return { savedSession: finalSaved, prs: finalSaved.prsAchieved };
}

export function updateWorkoutSession(
  workoutId: string,
  updater: (session: WorkoutSession) => WorkoutSession
) {
  const exercisesMap = new Map(clientData.exercises.map((e) => [e.id, e]));
  let minAffectedMs = Number.POSITIVE_INFINITY;
  const updatedList = clientData.workouts.map((w) => {
    if (w.id !== workoutId) return w;
    const oldMs = new Date(w.completedAt ?? w.startedAt).getTime();
    const next = updater(w);
    const newMs = new Date(next.completedAt ?? next.startedAt).getTime();
    if (Number.isFinite(oldMs)) minAffectedMs = Math.min(minAffectedMs, oldMs);
    if (Number.isFinite(newMs)) minAffectedMs = Math.min(minAffectedMs, newMs);
    const { totalVolume, completedSetsCount } = computeWorkoutMetrics(
      next.exercises,
      exercisesMap
    );
    return {
      ...next,
      totalVolume,
      completedSetsCount,
    };
  });

  const nextWorkouts = recomputeWorkoutPRsFrom(
    updatedList,
    minAffectedMs,
    exercisesMap,
    clientData.preferences
  );
  void persistState({
    ...clientData,
    workouts: nextWorkouts,
  });
}

export function deleteWorkoutSession(workoutId: string) {
  const target = clientData.workouts.find((w) => w.id === workoutId);
  const remaining = clientData.workouts.filter((w) => w.id !== workoutId);
  if (!target) return;
  const deletedMs = new Date(target.completedAt ?? target.startedAt).getTime();
  const exercisesMap = new Map(clientData.exercises.map((e) => [e.id, e]));
  const nextWorkouts = recomputeWorkoutPRsFrom(
    remaining,
    deletedMs,
    exercisesMap,
    clientData.preferences
  );
  void persistState({
    ...clientData,
    workouts: nextWorkouts,
  });
}

export function saveWorkoutAsRoutine(workoutId: string): WorkoutRoutine | null {
  const wo = clientData.workouts.find((w) => w.id === workoutId);
  if (!wo) return null;
  const now = new Date().toISOString();
  const created: WorkoutRoutine = {
    id: createFitnessId('routine'),
    name: `${wo.name} (Routine)`,
    folder: 'From History',
    notes: wo.notes,
    color: 'brand',
    createdAt: now,
    updatedAt: now,
    exercises: wo.exercises.map((ex, idx) => ({
      id: createFitnessId('re'),
      exerciseId: ex.exerciseId,
      order: idx,
      supersetGroupId: ex.supersetGroupId,
      restSeconds: ex.restSeconds,
      isBodyweight: ex.isBodyweight,
      notes: ex.notes,
      sets: ex.sets.map((s) => ({
        id: createFitnessId('rs'),
        type: s.type,
        targetWeight: s.weight,
        targetReps: s.reps,
        targetDurationSec: s.durationSec,
        targetDistance: s.distance,
      })),
    })),
  };
  void persistState({
    ...clientData,
    routines: [created, ...clientData.routines],
  });
  return created;
}

export function addCustomExercise(
  input: Omit<Exercise, 'id' | 'isCustom' | 'createdAt'>
): Exercise {
  const next: Exercise = {
    ...input,
    id: createFitnessId('ex-custom'),
    isCustom: true,
    createdAt: new Date().toISOString(),
  };
  void persistState({
    ...clientData,
    exercises: [next, ...clientData.exercises],
  });
  return next;
}

export function updateExercise(
  exerciseId: string,
  patch: Partial<Omit<Exercise, 'id' | 'isCustom' | 'createdAt'>>
) {
  void persistState({
    ...clientData,
    exercises: clientData.exercises.map((ex) =>
      ex.id === exerciseId ? { ...ex, ...patch } : ex
    ),
  });
}

export function deleteCustomExercise(exerciseId: string) {
  const target = clientData.exercises.find((e) => e.id === exerciseId);
  if (!target || !target.isCustom) return;
  void persistState({
    ...clientData,
    exercises: clientData.exercises.filter((e) => e.id !== exerciseId),
    routines: clientData.routines.map((r) => ({
      ...r,
      exercises: r.exercises
        .filter((re) => re.exerciseId !== exerciseId)
        .map((re, idx) => ({ ...re, order: idx })),
    })),
  });
}

export function saveRoutine(
  input: Omit<WorkoutRoutine, 'id' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  }
): WorkoutRoutine {
  const now = new Date().toISOString();
  if (input.id) {
    let updated: WorkoutRoutine | null = null;
    const nextRoutines = clientData.routines.map((r) => {
      if (r.id !== input.id) return r;
      updated = {
        ...r,
        name: input.name.trim() || 'Untitled Routine',
        folder: input.folder.trim() || 'General',
        notes: input.notes?.trim() || undefined,
        color: input.color,
        exercises: input.exercises.map((ex, idx) => ({ ...ex, order: idx })),
        updatedAt: now,
      };
      return updated;
    });
    if (updated) {
      void persistState({ ...clientData, routines: nextRoutines });
      return updated;
    }
  }

  const created: WorkoutRoutine = {
    id: createFitnessId('routine'),
    name: input.name.trim() || 'Untitled Routine',
    folder: input.folder.trim() || 'General',
    notes: input.notes?.trim() || undefined,
    color: input.color,
    exercises: input.exercises.map((ex, idx) => ({ ...ex, order: idx })),
    createdAt: now,
    updatedAt: now,
  };

  void persistState({
    ...clientData,
    routines: [created, ...clientData.routines],
  });
  return created;
}

export function duplicateRoutine(routineId: string): WorkoutRoutine | null {
  const source = clientData.routines.find((r) => r.id === routineId);
  if (!source) return null;
  const now = new Date().toISOString();
  const clone: WorkoutRoutine = {
    id: createFitnessId('routine'),
    name: `${source.name} (Copy)`,
    folder: source.folder,
    notes: source.notes,
    color: source.color,
    createdAt: now,
    updatedAt: now,
    exercises: source.exercises.map((ex, idx) => ({
      ...ex,
      id: createFitnessId('re'),
      order: idx,
      sets: ex.sets.map((s) => ({ ...s, id: createFitnessId('rs') })),
    })),
  };
  void persistState({
    ...clientData,
    routines: [clone, ...clientData.routines],
  });
  return clone;
}

export function deleteRoutine(routineId: string) {
  const nextOverrides: Record<string, DailySplitOverride> = {};
  for (const [dateKey, ov] of Object.entries(
    clientData.dailySplitOverrides ?? {}
  )) {
    if (ov.routineId !== routineId) {
      nextOverrides[dateKey] = ov;
    }
  }
  void persistState({
    ...clientData,
    routines: clientData.routines.filter((r) => r.id !== routineId),
    weeklySplit: clientData.weeklySplit.map((entry) =>
      entry.routineId === routineId
        ? { ...entry, routineId: null, label: entry.label ?? 'Rest Day' }
        : entry
    ),
    dailySplitOverrides: nextOverrides,
  });
}

export function updateWeeklySplitDay(
  day: DayOfWeekKey,
  routineId: string | null,
  label?: string
) {
  void persistState({
    ...clientData,
    weeklySplit: clientData.weeklySplit.map((entry) =>
      entry.day === day
        ? {
            day,
            routineId,
            label: routineId ? undefined : label?.trim() || 'Rest Day',
          }
        : entry
    ),
    nextSplitSlotIndex: null,
  });
}

export function setDailySplitOverride(
  dateKey: string,
  routineId: string | null,
  label?: string
) {
  const cutoffMs = Date.now() - 21 * 24 * 60 * 60 * 1000;
  const pruned: Record<string, DailySplitOverride> = {};
  for (const [k, v] of Object.entries(clientData.dailySplitOverrides ?? {})) {
    const t = Date.parse(`${k}T00:00:00`);
    if (Number.isNaN(t) || t >= cutoffMs) {
      pruned[k] = v;
    }
  }
  pruned[dateKey] = {
    routineId,
    label: routineId ? undefined : label?.trim() || 'Rest Day',
  };
  void persistState({
    ...clientData,
    dailySplitOverrides: pruned,
  });
}

export function clearDailySplitOverride(dateKey: string) {
  if (!clientData.dailySplitOverrides?.[dateKey]) return;
  const nextOverrides = { ...clientData.dailySplitOverrides };
  delete nextOverrides[dateKey];
  void persistState({
    ...clientData,
    dailySplitOverrides: nextOverrides,
  });
}

export function setSplitScheduleMode(mode: SplitScheduleMode) {
  void persistState({
    ...clientData,
    nextSplitSlotIndex: null,
    preferences: {
      ...clientData.preferences,
      splitMode: mode,
    },
  });
}

export function setNextSplitSlotIndex(slotIndex: number | null) {
  void persistState({
    ...clientData,
    nextSplitSlotIndex: slotIndex,
  });
}

export function addCardioLog(
  input: Omit<CardioLog, 'id' | 'createdAt'>
): CardioLog {
  const created: CardioLog = {
    ...input,
    id: createFitnessId('cardio'),
    createdAt: new Date().toISOString(),
  };
  const nextLogs = [created, ...clientData.cardioLogs].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
  void persistState({ ...clientData, cardioLogs: nextLogs });
  return created;
}

export function deleteCardioLog(id: string) {
  void persistState({
    ...clientData,
    cardioLogs: clientData.cardioLogs.filter((c) => c.id !== id),
  });
}

export function upsertBodyWeight(date: string, weight: number): BodyWeightEntry {
  const existing = clientData.bodyWeights.find((b) => b.date === date);
  const entry: BodyWeightEntry = existing
    ? { ...existing, weight }
    : {
        id: createFitnessId('bw'),
        date,
        weight,
        createdAt: new Date().toISOString(),
      };
  const next = existing
    ? clientData.bodyWeights.map((b) => (b.id === existing.id ? entry : b))
    : [entry, ...clientData.bodyWeights];
  next.sort((a, b) => b.date.localeCompare(a.date));
  void persistState({ ...clientData, bodyWeights: next });
  return entry;
}

export function deleteBodyWeight(id: string) {
  void persistState({
    ...clientData,
    bodyWeights: clientData.bodyWeights.filter((b) => b.id !== id),
  });
}

export function addBodyMeasurement(
  input: Omit<BodyMeasurementEntry, 'id' | 'createdAt'>
): BodyMeasurementEntry {
  const entry: BodyMeasurementEntry = {
    ...input,
    id: createFitnessId('bm'),
    createdAt: new Date().toISOString(),
  };
  const next = [entry, ...clientData.bodyMeasurements].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
  void persistState({ ...clientData, bodyMeasurements: next });
  return entry;
}

export function deleteBodyMeasurement(id: string) {
  void persistState({
    ...clientData,
    bodyMeasurements: clientData.bodyMeasurements.filter((m) => m.id !== id),
  });
}

export function upsertReadinessLog(
  input: Omit<DailyReadinessEntry, 'id'>
): DailyReadinessEntry {
  const existing = clientData.readinessLogs.find((r) => r.date === input.date);
  const entry: DailyReadinessEntry = existing
    ? { ...existing, ...input }
    : { ...input, id: createFitnessId('ready') };
  const next = existing
    ? clientData.readinessLogs.map((r) => (r.id === existing.id ? entry : r))
    : [entry, ...clientData.readinessLogs];
  next.sort((a, b) => b.date.localeCompare(a.date));
  void persistState({ ...clientData, readinessLogs: next });
  return entry;
}

export function deleteReadinessLog(id: string) {
  void persistState({
    ...clientData,
    readinessLogs: clientData.readinessLogs.filter((r) => r.id !== id),
  });
}

export function getFitnessStoreSnapshotData(): FitnessStoreData {
  return clientData;
}

export function exportFitnessBackupJson(): string {
  return JSON.stringify(clientData, null, 2);
}

export function importFitnessBackupPayload(
  raw: unknown
): { ok: true; workoutCount: number; routineCount: number } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid fitness backup object.' };
  }
  const candidate = raw as Partial<FitnessStoreData>;
  if (!Array.isArray(candidate.workouts) && !Array.isArray(candidate.routines)) {
    return {
      ok: false,
      error: 'Backup does not look like a Fitness Tracker file.',
    };
  }
  const merged = mergeWithDefaults(candidate);
  void persistState(merged);
  return {
    ok: true,
    workoutCount: merged.workouts.length,
    routineCount: merged.routines.length,
  };
}

export function resetAllFitnessData() {
  void persistState(createDefaultFitnessStoreData());
}

export interface SmartWorkoutImportItem {
  exercise: string;
  muscleGroup: string;
  sets: number | null;
  reps: number | null;
  repRange?: string | null;
  weightKg: number | null;
  setTargets?: { weightKg?: number | null; reps?: number | null }[] | null;
  durationMin: number | null;
  restSeconds?: number | null;
  supersetGroup?: string | null;
  isBodyweight?: boolean;
  note?: string;
}

function resolveMuscleGroupFromSmart(
  muscle: string,
  exerciseName: string
): MuscleGroup {
  const lower = exerciseName.toLowerCase();
  if (muscle === 'Wrists' || /wrist/.test(lower)) {
    return 'Wrists';
  }
  if (muscle === 'Arms') {
    if (/(skullcrusher|tricep|pushdown|overhead\s*extension|dip)/.test(lower)) {
      return 'Triceps';
    }
    return 'Biceps';
  }
  if (muscle === 'Legs') {
    if (/(rdl|romanian|leg\s*curl|hamstring)/.test(lower)) return 'Hamstrings';
    if (/(hip\s*thrust|glute)/.test(lower)) return 'Glutes';
    if (/(calf|calves)/.test(lower)) return 'Calves';
    return 'Quads';
  }
  const direct: MuscleGroup[] = [
    'Chest',
    'Back',
    'Quads',
    'Hamstrings',
    'Glutes',
    'Shoulders',
    'Biceps',
    'Triceps',
    'Forearms',
    'Wrists',
    'Neck',
    'Calves',
    'Core',
    'Full Body',
    'Cardio',
  ];
  return (direct.find((m) => m.toLowerCase() === muscle.toLowerCase()) ??
    'Full Body') as MuscleGroup;
}

function inferEquipmentFromName(name: string): EquipmentType {
  const lower = name.toLowerCase();
  if (/(cable|rope|pulldown|pushdown|cuff)/.test(lower)) return 'Cable';
  if (/(barbell|\bbb\b|ez-?bar)/.test(lower)) return 'Barbell';
  if (/(dumbbell|\bdb\b)/.test(lower)) return 'Dumbbell';
  if (/(machine|seal\s*row|hack|leg\s*press|leg\s*extension|leg\s*curl)/.test(lower))
    return 'Machine';
  if (/(kettlebell|kb\b)/.test(lower)) return 'Kettlebell';
  if (/(band)/.test(lower)) return 'Resistance Band';
  if (
    /(bodyweight|pull-?up|chin-?up|push-?up|dip|plank|crunch|pike|inverted\s*row|glute\s*bridge|mountain\s*climber|jumping\s*jack|burpee|leg\s*raise|russian\s*twist|hollow|wall\s*sit|handstand|superman|step-?up|jump\s*squat|lunge|dead\s*hang)/.test(
      lower
    )
  ) {
    return 'Bodyweight';
  }
  return 'Other';
}

const EXERCISE_NAME_ALIASES: Record<string, string> = {
  'bench press': 'ex-bench-press-bb',
  'incline barbell bench press': 'ex-incline-bench-bb',
  'incline barbell press': 'ex-incline-bench-bb',
  'incline bench press': 'ex-incline-bench-bb',
  'incline dumbbell bench press': 'ex-incline-bench-db',
  'incline db press': 'ex-incline-bench-db',
  'dumbbell bench press': 'ex-flat-press-db',
  'db bench press': 'ex-flat-press-db',
  'barbell rdl': 'ex-rdl-bb',
  'barbell romanian deadlift': 'ex-rdl-bb',
  'romanian deadlift barbell': 'ex-rdl-bb',
  'dumbbell rdl': 'ex-rdl-db',
  'db rdl': 'ex-rdl-db',
  'dumbbell romanian deadlift': 'ex-rdl-db',
  'romanian deadlift dumbbell': 'ex-rdl-db',
  'overhead press': 'ex-ohp-bb',
  ohp: 'ex-ohp-bb',
  'dumbbell shoulder press': 'ex-seated-ohp-db',
  'db shoulder press': 'ex-seated-ohp-db',
  dip: 'ex-dips',
  dips: 'ex-dips',
  pushup: 'ex-pushups',
  pushups: 'ex-pushups',
  'push up': 'ex-pushups',
  'push ups': 'ex-pushups',
  pullup: 'ex-pullups',
  pullups: 'ex-pullups',
  'pull up': 'ex-pullups',
  'pull ups': 'ex-pullups',
  chinup: 'ex-chinups',
  chinups: 'ex-chinups',
  'chin up': 'ex-chinups',
  'chin ups': 'ex-chinups',
  'air squat': 'ex-bodyweight-squat',
  'air squats': 'ex-bodyweight-squat',
  'bodyweight squat': 'ex-bodyweight-squat',
  'bodyweight squats': 'ex-bodyweight-squat',
  lunge: 'ex-bodyweight-lunges',
  lunges: 'ex-bodyweight-lunges',
  crunch: 'ex-crunches',
  crunches: 'ex-crunches',
  plank: 'ex-plank',
  'dead hang': 'ex-dead-hang',
};

function matchExistingExerciseExactOrNear(
  exercises: Exercise[],
  queryName: string
): Exercise | null {
  const cleanFull = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const cleanNoParen = (s: string) =>
    s
      .toLowerCase()
      .replace(/\([^)]*\)/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const qRaw = queryName.trim().toLowerCase();
  const exact = exercises.find((e) => e.name.toLowerCase() === qRaw);
  if (exact) return exact;

  const queryEquip = inferEquipmentFromName(queryName);
  const qFull = cleanFull(queryName);
  const qBase = cleanNoParen(queryName);

  const equipCompatible = (e: Exercise) =>
    queryEquip === 'Other' || e.equipment === queryEquip;

  const fullMatch = exercises.find((e) => {
    if (!equipCompatible(e)) return false;
    const eFull = cleanFull(e.name);
    return eFull === qFull || eFull === `${qFull}s` || `${eFull}s` === qFull;
  });
  if (fullMatch) return fullMatch;

  const baseExact = exercises.find((e) => {
    if (!equipCompatible(e)) return false;
    // Never strip parenthetical equipment (e.g. "(Barbell)" vs "(Dumbbell)") unless query matches that equipment
    if (
      /\((barbell|dumbbell|cable|machine|kettlebell|bodyweight)\)/i.test(
        e.name
      ) &&
      queryEquip === 'Other'
    ) {
      return false;
    }
    const eBase = cleanNoParen(e.name);
    return (
      eBase === qBase ||
      eBase === `${qBase}s` ||
      `${eBase}s` === qBase
    );
  });
  if (baseExact) return baseExact;

  const aliasId =
    EXERCISE_NAME_ALIASES[qFull] ?? EXERCISE_NAME_ALIASES[qBase];
  if (aliasId) {
    const aliased = exercises.find((e) => e.id === aliasId);
    if (aliased && equipCompatible(aliased)) return aliased;
  }

  return null;
}

export function saveSmartWorkoutBatch(input: {
  mode: 'routine' | 'completed' | 'start_live' | 'append_active';
  workoutName?: string;
  folder?: string;
  performedAtIso?: string;
  durationMinutes?: number;
  items: SmartWorkoutImportItem[];
}): {
  mode: 'routine' | 'completed' | 'start_live' | 'append_active';
  exerciseCount: number;
  name: string;
} | null {
  if (input.items.length === 0) return null;

  const now = new Date().toISOString();
  const prefs = clientData.preferences;
  let workingExercises = [...clientData.exercises];
  const createdExercises: Exercise[] = [];

  const supersetIdMap = new Map<string, string>();
  const getSupersetId = (group?: string | null): string | undefined => {
    const trimmed = group?.trim();
    if (!trimmed) return undefined;
    if (!supersetIdMap.has(trimmed)) {
      supersetIdMap.set(trimmed, createFitnessId('ss'));
    }
    return supersetIdMap.get(trimmed);
  };

  const resolvedLogs: WorkoutExerciseLog[] = [];
  const resolvedRoutineExercises: RoutineExercise[] = [];

  input.items.forEach((item, idx) => {
    const name = item.exercise.trim() || `Exercise ${idx + 1}`;
    let matched = matchExistingExerciseExactOrNear(workingExercises, name);
    if (!matched) {
      const inferredEquip = item.isBodyweight
        ? 'Bodyweight'
        : inferEquipmentFromName(name);
      const isDurationBw =
        inferredEquip === 'Bodyweight' &&
        /\b(plank|hold|wall\s*sit|dead\s*hang|mountain\s*climbers?|jumping\s*jacks?)\b/i.test(
          name
        );
      const createdEx: Exercise = {
        id: createFitnessId('ex-custom'),
        name,
        primaryMuscle: resolveMuscleGroupFromSmart(item.muscleGroup, name),
        secondaryMuscles: [],
        equipment: inferredEquip,
        trackingType:
          item.muscleGroup === 'Cardio'
            ? 'distance_time'
            : isDurationBw
              ? 'duration'
              : inferredEquip === 'Bodyweight'
                ? 'bodyweight_assisted'
                : 'weight_reps',
        isCustom: true,
        createdAt: now,
      };
      workingExercises = [createdEx, ...workingExercises];
      createdExercises.push(createdEx);
      matched = createdEx;
    }

    const setTargets = Array.isArray(item.setTargets)
      ? item.setTargets.slice(0, 20)
      : [];
    const setCount =
      setTargets.length > 0
        ? setTargets.length
        : Math.max(1, Math.min(20, item.sets ?? 3));
    const toDisplayWeight = (kg?: number | null) =>
      kg !== null && kg !== undefined && kg > 0
        ? prefs.weightUnit === 'lbs'
          ? Math.round(kg * 2.20462 * 10) / 10
          : kg
        : undefined;
    const isBwItem = Boolean(item.isBodyweight);
    const convertedWeight = isBwItem ? undefined : toDisplayWeight(item.weightKg);
    const durationSec =
      item.durationMin !== null && item.durationMin > 0
        ? Math.round(item.durationMin * 60)
        : undefined;
    const restSeconds =
      item.restSeconds && item.restSeconds > 0
        ? item.restSeconds
        : prefs.defaultRestSeconds;
    const supersetGroupId = getSupersetId(item.supersetGroup);
    const noteParts: string[] = [];
    if (item.repRange) noteParts.push(`Target ${item.repRange} reps`);
    if (item.note && item.note.trim() && item.note.trim() !== name) {
      noteParts.push(item.note.trim());
    }
    const mergedNote = noteParts.join(' · ') || undefined;

    const sets: LoggedSet[] = Array.from({ length: setCount }).map((_, sIdx) => {
      const target = setTargets[sIdx];
      return {
        id: createFitnessId('set'),
        type: 'normal',
        weight: isBwItem
          ? undefined
          : target?.weightKg !== undefined
            ? toDisplayWeight(target.weightKg)
            : convertedWeight,
        reps:
          target?.reps !== undefined && target.reps !== null
            ? target.reps
            : item.reps ?? undefined,
        durationSec,
        completed: input.mode === 'completed',
      };
    });

    resolvedLogs.push({
      id: createFitnessId('wex'),
      exerciseId: matched.id,
      order: idx,
      supersetGroupId,
      restSeconds,
      isBodyweight: isBwItem || undefined,
      notes: mergedNote,
      sets,
    });

    const routineSets: RoutineSetTemplate[] = Array.from({
      length: setCount,
    }).map((_, sIdx) => {
      const target = setTargets[sIdx];
      return {
        id: createFitnessId('rs'),
        type: 'normal',
        targetWeight: isBwItem
          ? undefined
          : target?.weightKg !== undefined
            ? toDisplayWeight(target.weightKg)
            : convertedWeight,
        targetReps:
          target?.reps !== undefined && target.reps !== null
            ? target.reps
            : item.reps ?? undefined,
        targetDurationSec: durationSec,
      };
    });

    resolvedRoutineExercises.push({
      id: createFitnessId('re'),
      exerciseId: matched.id,
      order: idx,
      supersetGroupId,
      restSeconds,
      isBodyweight: isBwItem || undefined,
      notes: mergedNote,
      sets: routineSets,
    });
  });

  const nextExercisesList =
    createdExercises.length > 0 ? workingExercises : clientData.exercises;
  const fallbackName =
    input.items.length === 1
      ? input.items[0].exercise
      : `Smart Routine (${input.items.length} exercises)`;
  const sessionName = input.workoutName?.trim() || fallbackName;

  if (input.mode === 'routine') {
    const newRoutine: WorkoutRoutine = {
      id: createFitnessId('routine'),
      name: sessionName,
      folder: input.folder?.trim() || 'Smart Imported',
      notes: 'Imported via Smart AI Quick Entry',
      color: 'indigo',
      createdAt: now,
      updatedAt: now,
      exercises: resolvedRoutineExercises,
    };
    void persistState({
      ...clientData,
      exercises: nextExercisesList,
      routines: [newRoutine, ...clientData.routines],
    });
    return {
      mode: 'routine',
      exerciseCount: resolvedRoutineExercises.length,
      name: newRoutine.name,
    };
  }

  if (input.mode === 'append_active' && clientData.activeWorkout) {
    const active = clientData.activeWorkout;
    const baseOrder = active.exercises.length;
    const appended = resolvedLogs.map((ex, i) => ({
      ...ex,
      order: baseOrder + i,
    }));
    void persistState({
      ...clientData,
      exercises: nextExercisesList,
      activeWorkout: {
        ...active,
        exercises: [...active.exercises, ...appended],
      },
    });
    return {
      mode: 'append_active',
      exerciseCount: appended.length,
      name: active.name,
    };
  }

  if (input.mode === 'start_live') {
    const active: ActiveWorkoutState = {
      id: createFitnessId('wo'),
      name: sessionName,
      startedAt: now,
      notes: 'Started from Smart AI Quick Entry',
      exercises: resolvedLogs,
    };
    void persistState({
      ...clientData,
      exercises: nextExercisesList,
      activeWorkout: active,
    });
    return {
      mode: 'start_live',
      exerciseCount: resolvedLogs.length,
      name: active.name,
    };
  }

  // 'completed' mode
  const completedAt = input.performedAtIso ?? now;
  const completedMs = new Date(completedAt).getTime();
  const totalDurMin = input.items.reduce(
    (s, it) => s + (it.durationMin && it.durationMin > 0 ? it.durationMin : 0),
    0
  );
  const exercisesMap = new Map(nextExercisesList.map((e) => [e.id, e]));
  const { totalVolume, completedSetsCount } = computeWorkoutMetrics(
    resolvedLogs,
    exercisesMap
  );
  const resolvedDurationSec =
    input.durationMinutes && input.durationMinutes > 0
      ? Math.round(input.durationMinutes * 60)
      : totalDurMin > 0
        ? Math.round(totalDurMin * 60)
        : Math.max(600, completedSetsCount * 120);
  const resolvedStartedAt = new Date(
    (Number.isFinite(completedMs) ? completedMs : Date.now()) -
      resolvedDurationSec * 1000
  ).toISOString();
  const woId = createFitnessId('wo');
  const prs = detectWorkoutPRs(
    woId,
    resolvedLogs,
    clientData.workouts,
    exercisesMap,
    prefs,
    completedAt
  );
  const completedSession: WorkoutSession = {
    id: woId,
    name: sessionName,
    startedAt: resolvedStartedAt,
    completedAt,
    durationSec: resolvedDurationSec,
    notes: 'Logged via Smart AI Quick Entry',
    exercises: resolvedLogs,
    totalVolume,
    completedSetsCount,
    prsAchieved: prs,
  };
  const hasLaterWorkouts =
    Number.isFinite(completedMs) &&
    clientData.workouts.some(
      (w) => new Date(w.completedAt ?? w.startedAt).getTime() >= completedMs
    );
  const nextWorkouts = hasLaterWorkouts
    ? recomputeWorkoutPRsFrom(
        [completedSession, ...clientData.workouts],
        completedMs,
        exercisesMap,
        prefs
      )
    : [completedSession, ...clientData.workouts].sort((a, b) =>
        (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
      );

  void persistState({
    ...clientData,
    exercises: nextExercisesList,
    workouts: nextWorkouts,
  });
  return {
    mode: 'completed',
    exerciseCount: resolvedLogs.length,
    name: completedSession.name,
  };
}
