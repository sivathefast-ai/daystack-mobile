import {
  MUSCLE_GROUPS,
  type CardioLog,
  type DailySplitOverride,
  type DayOfWeekKey,
  type DistanceUnit,
  type Exercise,
  type ExerciseTrackingType,
  type FitnessPreferences,
  type LoggedSet,
  type MuscleGroup,
  type PRKind,
  type SplitScheduleMode,
  type WeightUnit,
  type WeeklySplitEntry,
  type WorkoutExerciseLog,
  type WorkoutPRRecord,
  type WorkoutRoutine,
  type WorkoutSession,
} from '../types/fitness';

export function calculateEstimated1RM(weight: number, reps: number): number {
  if (!Number.isFinite(weight) || !Number.isFinite(reps) || weight <= 0 || reps <= 0) {
    return 0;
  }
  if (reps <= 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatDurationVerbose(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return `${safe}s`;
}

export function formatVolume(volume: number, unit: WeightUnit): string {
  const rounded = Math.round(volume);
  return `${rounded.toLocaleString()} ${unit}`;
}

export function computeSetVolume(
  set: LoggedSet,
  trackingType: ExerciseTrackingType
): number {
  if (!set.completed || set.type === 'warmup') return 0;
  if (trackingType === 'weight_reps') {
    return Math.max(0, (set.weight ?? 0) * (set.reps ?? 0));
  }
  if (trackingType === 'bodyweight_assisted') {
    const added = set.weight ?? 0;
    return added > 0 ? added * (set.reps ?? 0) : 0;
  }
  return 0;
}

export function computeWorkoutMetrics(
  exercisesLogs: WorkoutExerciseLog[],
  exercisesMap: Map<string, Exercise>
): { totalVolume: number; completedSetsCount: number } {
  let totalVolume = 0;
  let completedSetsCount = 0;

  for (const log of exercisesLogs) {
    const exercise = exercisesMap.get(log.exerciseId);
    const trackingType: ExerciseTrackingType =
      exercise?.trackingType ?? 'weight_reps';
    for (const set of log.sets) {
      if (!set.completed) continue;
      completedSetsCount += 1;
      totalVolume += computeSetVolume(set, trackingType);
    }
  }

  return {
    totalVolume: Math.round(totalVolume),
    completedSetsCount,
  };
}

export function getPreviousExerciseSets(
  workouts: WorkoutSession[],
  exerciseId: string
): LoggedSet[] {
  const sorted = [...workouts].sort((a, b) =>
    (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
  );

  for (const workout of sorted) {
    const match = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (match && match.sets.some((s) => s.completed)) {
      return match.sets.filter((s) => s.completed);
    }
  }
  return [];
}

export function isBodyweightLog(
  log: {
    isBodyweight?: boolean;
    sets: { weight?: number; targetWeight?: number }[];
  },
  exercise?: Exercise
): boolean {
  if (typeof log.isBodyweight === 'boolean') return log.isBodyweight;
  if (exercise?.trackingType === 'bodyweight_assisted') {
    return !log.sets.some((s) => (s.weight ?? s.targetWeight ?? 0) !== 0);
  }
  return false;
}

export function formatPreviousSetSummary(
  prevSet: LoggedSet | undefined,
  trackingType: ExerciseTrackingType,
  weightUnit: WeightUnit,
  distanceUnit: DistanceUnit,
  isBodyweight?: boolean
): string {
  if (!prevSet) return '—';
  if (
    isBodyweight &&
    (trackingType === 'weight_reps' || trackingType === 'bodyweight_assisted') &&
    !(prevSet.weight && prevSet.weight !== 0)
  ) {
    return `BW × ${prevSet.reps ?? 0}`;
  }
  switch (trackingType) {
    case 'weight_reps':
      return `${prevSet.weight ?? 0} ${weightUnit} × ${prevSet.reps ?? 0}`;
    case 'bodyweight_assisted':
      if (prevSet.weight && prevSet.weight !== 0) {
        const sign = prevSet.weight > 0 ? '+' : '';
        return `${sign}${prevSet.weight} ${weightUnit} × ${prevSet.reps ?? 0}`;
      }
      return `${prevSet.reps ?? 0} reps`;
    case 'duration':
      return formatDurationClock(prevSet.durationSec ?? 0);
    case 'distance_time':
      return `${prevSet.distance ?? 0} ${distanceUnit} / ${formatDurationClock(
        prevSet.durationSec ?? 0
      )}`;
  }
}

export interface ExerciseBestMetrics {
  heaviestWeight: number;
  best1RM: number;
  bestSetVolume: number;
  bestSessionVolume: number;
  mostBwReps: number;
  longestDurationSec: number;
  longestDistance: number;
}

interface SessionExerciseMetrics {
  maxWeight: number;
  max1RM: number;
  maxSetVol: number;
  totalSessVol: number;
  maxBwReps: number;
  maxDur: number;
  maxDist: number;
}

function accumulateExerciseSessionMetrics(
  logs: WorkoutExerciseLog[],
  trackingType: ExerciseTrackingType
): SessionExerciseMetrics {
  let maxWeight = 0;
  let max1RM = 0;
  let maxSetVol = 0;
  let totalSessVol = 0;
  let maxBwReps = 0;
  let maxDur = 0;
  let maxDist = 0;

  for (const log of logs) {
    for (const s of log.sets) {
      if (!s.completed || s.type === 'warmup') continue;
      const w = s.weight ?? 0;
      const r = s.reps ?? 0;
      const sv = computeSetVolume(s, trackingType);
      totalSessVol += sv;

      if (
        trackingType === 'weight_reps' ||
        trackingType === 'bodyweight_assisted'
      ) {
        if (w > maxWeight) maxWeight = w;
        if (w > 0 && r > 0) {
          const e1rm = calculateEstimated1RM(w, r);
          if (e1rm > max1RM) max1RM = e1rm;
        }
        if (sv > maxSetVol) maxSetVol = sv;
        const isBwSet =
          Boolean(log.isBodyweight) ||
          (trackingType === 'bodyweight_assisted' && w === 0);
        if (isBwSet && r > maxBwReps) {
          maxBwReps = r;
        }
      }
      if ((s.durationSec ?? 0) > maxDur) maxDur = s.durationSec ?? 0;
      if ((s.distance ?? 0) > maxDist) maxDist = s.distance ?? 0;
    }
  }

  return {
    maxWeight,
    max1RM,
    maxSetVol,
    totalSessVol,
    maxBwReps,
    maxDur,
    maxDist,
  };
}

export function getExerciseHistoricalBests(
  workouts: WorkoutSession[],
  exerciseId: string,
  trackingType: ExerciseTrackingType
): ExerciseBestMetrics {
  const best: ExerciseBestMetrics = {
    heaviestWeight: 0,
    best1RM: 0,
    bestSetVolume: 0,
    bestSessionVolume: 0,
    mostBwReps: 0,
    longestDurationSec: 0,
    longestDistance: 0,
  };

  for (const wo of workouts) {
    const matchingLogs = wo.exercises.filter((e) => e.exerciseId === exerciseId);
    if (matchingLogs.length === 0) continue;
    const m = accumulateExerciseSessionMetrics(matchingLogs, trackingType);

    if (m.maxWeight > best.heaviestWeight) best.heaviestWeight = m.maxWeight;
    if (m.max1RM > best.best1RM) best.best1RM = m.max1RM;
    if (m.maxSetVol > best.bestSetVolume) best.bestSetVolume = m.maxSetVol;
    if (m.totalSessVol > best.bestSessionVolume) {
      best.bestSessionVolume = m.totalSessVol;
    }
    if (m.maxBwReps > best.mostBwReps) best.mostBwReps = m.maxBwReps;
    if (m.maxDur > best.longestDurationSec) best.longestDurationSec = m.maxDur;
    if (m.maxDist > best.longestDistance) best.longestDistance = m.maxDist;
  }

  return best;
}

export function detectWorkoutPRs(
  workoutId: string,
  exercisesLogs: WorkoutExerciseLog[],
  previousWorkouts: WorkoutSession[],
  exercisesMap: Map<string, Exercise>,
  prefs: FitnessPreferences,
  achievedAt: string
): WorkoutPRRecord[] {
  const prs: WorkoutPRRecord[] = [];
  const seenExercise = new Set<string>();
  const achievedMs = new Date(achievedAt).getTime();
  const priorWorkouts = Number.isFinite(achievedMs)
    ? previousWorkouts.filter((w) => {
        if (w.id === workoutId) return false;
        const t = new Date(w.completedAt ?? w.startedAt).getTime();
        if (!Number.isFinite(t)) return false;
        return t < achievedMs || (t === achievedMs && w.id.localeCompare(workoutId) < 0);
      })
    : previousWorkouts.filter((w) => w.id !== workoutId);

  for (const log of exercisesLogs) {
    if (seenExercise.has(log.exerciseId)) continue;
    seenExercise.add(log.exerciseId);

    const exercise = exercisesMap.get(log.exerciseId);
    if (!exercise) continue;
    const trackingType = exercise.trackingType;
    const hist = getExerciseHistoricalBests(
      priorWorkouts,
      log.exerciseId,
      trackingType
    );

    const matchingLogs = exercisesLogs.filter(
      (l) => l.exerciseId === log.exerciseId
    );
    const cur = accumulateExerciseSessionMetrics(matchingLogs, trackingType);

    const pushPr = (
      kind: PRKind,
      value: number,
      prev: number,
      unitLabel: string
    ) => {
      const roundedVal = Math.round(value * 10) / 10;
      const roundedPrev = Math.round(prev * 10) / 10;
      if (roundedVal <= 0 || roundedVal <= roundedPrev) return;
      prs.push({
        id: `pr-${workoutId}-${log.exerciseId}-${kind}`,
        workoutId,
        exerciseId: log.exerciseId,
        exerciseName: exercise.name,
        kind,
        value: roundedVal,
        previousBest: roundedPrev > 0 ? roundedPrev : undefined,
        unitLabel,
        achievedAt,
      });
    };

    if (
      trackingType === 'weight_reps' ||
      trackingType === 'bodyweight_assisted'
    ) {
      pushPr(
        'heaviest_weight',
        cur.maxWeight,
        hist.heaviestWeight,
        prefs.weightUnit
      );
      pushPr('best_1rm', cur.max1RM, hist.best1RM, prefs.weightUnit);
      pushPr(
        'best_set_volume',
        cur.maxSetVol,
        hist.bestSetVolume,
        prefs.weightUnit
      );
      pushPr(
        'best_session_volume',
        cur.totalSessVol,
        hist.bestSessionVolume,
        prefs.weightUnit
      );
      pushPr('most_reps', cur.maxBwReps, hist.mostBwReps, 'reps');
    }
    if (trackingType === 'duration' || trackingType === 'distance_time') {
      pushPr('longest_duration', cur.maxDur, hist.longestDurationSec, 'sec');
    }
    if (trackingType === 'distance_time') {
      pushPr(
        'longest_distance',
        cur.maxDist,
        hist.longestDistance,
        prefs.distanceUnit
      );
    }
  }

  return prs;
}

export function recomputeWorkoutPRsFrom(
  workouts: WorkoutSession[],
  fromTimestampMs: number,
  exercisesMap: Map<string, Exercise>,
  prefs: FitnessPreferences
): WorkoutSession[] {
  const sortedAsc = [...workouts].sort((a, b) => {
    const ta = new Date(a.completedAt ?? a.startedAt).getTime();
    const tb = new Date(b.completedAt ?? b.startedAt).getTime();
    if (ta !== tb) return ta - tb;
    return a.id.localeCompare(b.id);
  });

  const updatedAsc = sortedAsc.map((w, idx) => {
    const wt = new Date(w.completedAt ?? w.startedAt).getTime();
    if (Number.isFinite(fromTimestampMs) && wt < fromTimestampMs) {
      return w;
    }
    const prior = sortedAsc.slice(0, idx);
    const prs = detectWorkoutPRs(
      w.id,
      w.exercises,
      prior,
      exercisesMap,
      prefs,
      w.completedAt ?? w.startedAt
    );
    return { ...w, prsAchieved: prs };
  });

  return updatedAsc.sort((a, b) =>
    (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
  );
}

export function toLocalDateKey(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getStartOfWeek(
  referenceIsoDate: string,
  weekStartsOn: DayOfWeekKey
): Date {
  const [y, m, d] = referenceIsoDate.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const day = date.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  date.setDate(date.getDate() - diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function computeWeeklyStats(
  workouts: WorkoutSession[],
  todayIso: string,
  weekStartsOn: DayOfWeekKey
): {
  workoutsThisWeek: number;
  weeklyVolume: number;
  weeklySets: number;
  weeklyStreak: number;
} {
  const startOfThisWeek = getStartOfWeek(todayIso, weekStartsOn);
  const endOfThisWeek = new Date(startOfThisWeek);
  endOfThisWeek.setDate(endOfThisWeek.getDate() + 7);

  let workoutsThisWeek = 0;
  let weeklyVolume = 0;
  let weeklySets = 0;

  for (const w of workouts) {
    const dt = new Date(w.completedAt ?? w.startedAt);
    if (dt >= startOfThisWeek && dt < endOfThisWeek) {
      workoutsThisWeek += 1;
      weeklyVolume += w.totalVolume;
      weeklySets += w.completedSetsCount;
    }
  }

  const weekBuckets = new Map<string, number>();
  for (const w of workouts) {
    const key = toLocalDateKey(w.completedAt ?? w.startedAt);
    const wkStart = getStartOfWeek(key, weekStartsOn);
    const wkKey = toLocalDateKey(wkStart);
    weekBuckets.set(wkKey, (weekBuckets.get(wkKey) ?? 0) + 1);
  }

  let weeklyStreak = 0;
  const cursor = new Date(startOfThisWeek);
  const thisWeekCount = weekBuckets.get(toLocalDateKey(cursor)) ?? 0;
  if (thisWeekCount > 0) {
    weeklyStreak += 1;
  }
  cursor.setDate(cursor.getDate() - 7);
  while (true) {
    const count = weekBuckets.get(toLocalDateKey(cursor)) ?? 0;
    if (count >= 1) {
      weeklyStreak += 1;
      cursor.setDate(cursor.getDate() - 7);
    } else {
      break;
    }
  }

  return {
    workoutsThisWeek,
    weeklyVolume: Math.round(weeklyVolume),
    weeklySets,
    weeklyStreak,
  };
}

export interface PlateBreakdownItem {
  plateWeight: number;
  countPerSide: number;
}

export function calculatePlatesPerSide(
  targetWeight: number,
  barWeight: number,
  availablePlates: number[]
): {
  targetWeight: number;
  barWeight: number;
  achievableWeight: number;
  remainder: number;
  perSide: PlateBreakdownItem[];
} {
  const safeBar = Math.max(0, barWeight);
  const safeTarget = Math.max(safeBar, targetWeight);
  const sortedPlates = [...availablePlates]
    .filter((p) => p > 0)
    .sort((a, b) => b - a);

  let remainingPerSide = (safeTarget - safeBar) / 2;
  const perSide: PlateBreakdownItem[] = [];

  for (const plate of sortedPlates) {
    if (remainingPerSide + 1e-6 >= plate) {
      const count = Math.floor((remainingPerSide + 1e-6) / plate);
      if (count > 0) {
        perSide.push({ plateWeight: plate, countPerSide: count });
        remainingPerSide -= count * plate;
      }
    }
  }

  const loadedPerSide = perSide.reduce(
    (sum, item) => sum + item.plateWeight * item.countPerSide,
    0
  );
  const achievableWeight = Math.round((safeBar + loadedPerSide * 2) * 100) / 100;
  const remainder = Math.round((safeTarget - achievableWeight) * 100) / 100;

  return {
    targetWeight: safeTarget,
    barWeight: safeBar,
    achievableWeight,
    remainder,
    perSide,
  };
}

export const ORDERED_SPLIT_DAYS: DayOfWeekKey[] = [1, 2, 3, 4, 5, 6, 0];

function shiftIsoDateKey(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const yr = dt.getFullYear();
  const mo = String(dt.getMonth() + 1).padStart(2, '0');
  const da = String(dt.getDate()).padStart(2, '0');
  return `${yr}-${mo}-${da}`;
}

function diffIsoDateDays(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / 86400000);
}

export function getShortRoutineLabel(
  routine: WorkoutRoutine | null,
  fallbackLabel?: string
): string {
  if (!routine) {
    if (!fallbackLabel || /rest/i.test(fallbackLabel)) return 'Rest';
    return fallbackLabel.slice(0, 8);
  }
  const base = routine.name.split('(')[0].trim();
  const lower = base.toLowerCase();
  if (lower.startsWith('push')) return 'Push';
  if (lower.startsWith('pull')) return 'Pull';
  if (lower.startsWith('leg')) return 'Legs';
  if (lower.startsWith('upper')) return 'Upper';
  if (lower.startsWith('lower')) return 'Lower';
  if (lower.startsWith('full')) return 'Full';
  return base.length > 9 ? `${base.slice(0, 8)}…` : base;
}

export interface SplitCycleSlotStatus {
  slotIndex: number;
  day: DayOfWeekKey;
  routine: WorkoutRoutine | null;
  label: string;
  shortLabel: string;
  isRest: boolean;
  completedInCycle: boolean;
  isTodayTarget: boolean;
  isNextQueued: boolean;
}

export interface MissedSplitWorkout {
  dateKey: string;
  dayOfWeek: DayOfWeekKey;
  slotIndex: number;
  routine: WorkoutRoutine;
}

export interface TodaySplitResolution {
  mode: SplitScheduleMode;
  dayOfWeek: DayOfWeekKey;
  routine: WorkoutRoutine | null;
  splitLabel: string;
  targetSlotIndex: number | null;
  planSource: 'override' | 'rolling' | 'fixed' | 'manual_queue';
  hasOverride: boolean;
  nextRoutine: WorkoutRoutine | null;
  nextSlotIndex: number | null;
  nextLabel: string;
  todayWorkouts: WorkoutSession[];
  lastSplitWorkout: {
    workout: WorkoutSession;
    routineName: string;
    dateKey: string;
    daysAgo: number;
    slotIndex: number;
  } | null;
  missedWorkouts: MissedSplitWorkout[];
  cycleSlots: SplitCycleSlotStatus[];
}

export function resolveTodaySplitPlan(params: {
  routines: WorkoutRoutine[];
  weeklySplit: WeeklySplitEntry[];
  workouts: WorkoutSession[];
  todayIso: string;
  mode?: SplitScheduleMode;
  dailySplitOverrides?: Record<string, DailySplitOverride>;
  nextSplitSlotIndex?: number | null;
}): TodaySplitResolution {
  const {
    routines,
    weeklySplit,
    workouts,
    todayIso,
    mode = 'rolling',
    dailySplitOverrides = {},
    nextSplitSlotIndex = null,
  } = params;

  const [y, m, d] = todayIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const todayDow = dt.getDay() as DayOfWeekKey;

  const routineMap = new Map(routines.map((r) => [r.id, r]));
  const orderedSlots = ORDERED_SPLIT_DAYS.map((day, slotIndex) => {
    const entry = weeklySplit.find((s) => s.day === day);
    const routine = entry?.routineId
      ? routineMap.get(entry.routineId) ?? null
      : null;
    const label = routine ? routine.name : entry?.label ?? 'Rest Day';
    return {
      slotIndex,
      day,
      routine,
      label,
      shortLabel: getShortRoutineLabel(routine, label),
      isRest: !routine,
    };
  });

  const sortedWorkouts = [...workouts].sort((a, b) =>
    (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
  );
  const todayWorkouts = sortedWorkouts.filter(
    (w) => toLocalDateKey(w.completedAt ?? w.startedAt) === todayIso
  );

  const matchSlotForWorkout = (w: WorkoutSession): number | null => {
    if (
      typeof w.splitSlotIndex === 'number' &&
      w.splitSlotIndex >= 0 &&
      w.splitSlotIndex < orderedSlots.length
    ) {
      const slot = orderedSlots[w.splitSlotIndex];
      if (!w.routineId || slot.routine?.id === w.routineId) {
        return w.splitSlotIndex;
      }
    }
    if (!w.routineId) return null;
    const wDate = new Date(w.completedAt ?? w.startedAt);
    const wDow = wDate.getDay() as DayOfWeekKey;
    const exactDaySlot = orderedSlots.find(
      (s) => s.day === wDow && s.routine?.id === w.routineId
    );
    if (exactDaySlot) return exactDaySlot.slotIndex;
    const anySlot = orderedSlots.find((s) => s.routine?.id === w.routineId);
    return anySlot ? anySlot.slotIndex : null;
  };

  let lastSplitWorkout: TodaySplitResolution['lastSplitWorkout'] = null;
  for (const w of sortedWorkouts) {
    const slotIdx = matchSlotForWorkout(w);
    if (slotIdx !== null) {
      const dateKey = toLocalDateKey(w.completedAt ?? w.startedAt);
      lastSplitWorkout = {
        workout: w,
        routineName:
          orderedSlots[slotIdx]?.routine?.name ?? w.name,
        dateKey,
        daysAgo: Math.max(0, diffIsoDateDays(dateKey, todayIso)),
        slotIndex: slotIdx,
      };
      break;
    }
  }

  const firstTrainingIdx = orderedSlots.findIndex((s) => !s.isRest);
  const fixedSlotIdx = orderedSlots.findIndex((s) => s.day === todayDow);

  // Rolling slot calculation: advances past any Rest slots satisfied by elapsed rest days
  let rollingSlotIdx = firstTrainingIdx >= 0 ? firstTrainingIdx : 0;
  if (lastSplitWorkout) {
    let cursor = (lastSplitWorkout.slotIndex + 1) % orderedSlots.length;
    let restCredit = Math.max(0, lastSplitWorkout.daysAgo - 1);
    for (let step = 0; step < orderedSlots.length; step++) {
      const slot = orderedSlots[cursor];
      if (slot.isRest && restCredit > 0) {
        restCredit -= 1;
        cursor = (cursor + 1) % orderedSlots.length;
      } else {
        break;
      }
    }
    rollingSlotIdx = cursor;
  }

  const todayOverride = dailySplitOverrides[todayIso];
  const hasOverride = todayOverride !== undefined;

  let targetSlotIndex: number | null = null;
  let targetRoutine: WorkoutRoutine | null = null;
  let splitLabel = 'Rest Day';
  let planSource: TodaySplitResolution['planSource'] =
    mode === 'rolling' ? 'rolling' : 'fixed';

  if (hasOverride) {
    planSource = 'override';
    if (todayOverride.routineId) {
      targetRoutine = routineMap.get(todayOverride.routineId) ?? null;
      splitLabel = targetRoutine?.name ?? 'Workout';
      const matchingSlot = orderedSlots.find(
        (s) => s.routine?.id === todayOverride.routineId
      );
      targetSlotIndex = matchingSlot ? matchingSlot.slotIndex : null;
    } else {
      targetRoutine = null;
      splitLabel = todayOverride.label ?? 'Rest Day';
      targetSlotIndex = null;
    }
  } else if (
    mode === 'rolling' &&
    nextSplitSlotIndex !== null &&
    nextSplitSlotIndex >= 0 &&
    nextSplitSlotIndex < orderedSlots.length
  ) {
    planSource = 'manual_queue';
    targetSlotIndex = nextSplitSlotIndex;
    targetRoutine = orderedSlots[nextSplitSlotIndex].routine;
    splitLabel = orderedSlots[nextSplitSlotIndex].label;
  } else if (mode === 'rolling') {
    planSource = 'rolling';
    targetSlotIndex = rollingSlotIdx;
    targetRoutine = orderedSlots[rollingSlotIdx]?.routine ?? null;
    splitLabel = orderedSlots[rollingSlotIdx]?.label ?? 'Rest Day';
  } else {
    planSource = 'fixed';
    targetSlotIndex = fixedSlotIdx >= 0 ? fixedSlotIdx : null;
    targetRoutine =
      targetSlotIndex !== null
        ? orderedSlots[targetSlotIndex]?.routine ?? null
        : null;
    splitLabel =
      targetSlotIndex !== null
        ? orderedSlots[targetSlotIndex]?.label ?? 'Rest Day'
        : 'Rest Day';
  }

  // Compute Next Up after today / after rest
  let nextSlotIndex: number | null = null;
  if (todayWorkouts.length > 0 && lastSplitWorkout?.dateKey === todayIso) {
    nextSlotIndex =
      (lastSplitWorkout.slotIndex + 1) % orderedSlots.length;
  } else if (!targetRoutine) {
    const startCursor =
      ((targetSlotIndex ?? (fixedSlotIdx >= 0 ? fixedSlotIdx : 0)) + 1) %
      orderedSlots.length;
    for (let step = 0; step < orderedSlots.length; step++) {
      const idx = (startCursor + step) % orderedSlots.length;
      if (!orderedSlots[idx].isRest) {
        nextSlotIndex = idx;
        break;
      }
    }
  } else if (targetSlotIndex !== null) {
    nextSlotIndex = (targetSlotIndex + 1) % orderedSlots.length;
  } else {
    nextSlotIndex = rollingSlotIdx;
  }

  const nextSlot =
    nextSlotIndex !== null ? orderedSlots[nextSlotIndex] ?? null : null;
  const nextRoutine = nextSlot?.routine ?? null;
  const nextLabel = nextSlot?.label ?? 'Rest Day';

  // Missed workouts check (last 3 days)
  const workoutsByDate = new Map<string, WorkoutSession[]>();
  for (const w of sortedWorkouts) {
    const key = toLocalDateKey(w.completedAt ?? w.startedAt);
    const arr = workoutsByDate.get(key) ?? [];
    arr.push(w);
    workoutsByDate.set(key, arr);
  }

  const missedWorkouts: MissedSplitWorkout[] = [];
  if (mode === 'fixed') {
    for (let offset = 1; offset <= 3; offset++) {
      const dateKey = shiftIsoDateKey(todayIso, -offset);
      const ov = dailySplitOverrides[dateKey];
      if (ov) continue; // Explicitly handled/skipped/rested
      if ((workoutsByDate.get(dateKey) ?? []).length > 0) continue;

      const [py, pm, pd] = dateKey.split('-').map(Number);
      const pDow = new Date(py, (pm || 1) - 1, pd || 1).getDay() as DayOfWeekKey;
      const slot = orderedSlots.find((s) => s.day === pDow);
      if (!slot?.routine) continue;

      // Skip alert if user already made up this routine after that missed date
      const madeUpLater = sortedWorkouts.some((w) => {
        const wKey = toLocalDateKey(w.completedAt ?? w.startedAt);
        return wKey > dateKey && w.routineId === slot.routine?.id;
      });
      if (!madeUpLater) {
        missedWorkouts.push({
          dateKey,
          dayOfWeek: pDow,
          slotIndex: slot.slotIndex,
          routine: slot.routine,
        });
      }
    }
  }

  // Current cycle completed markers
  const cycleAnchorSlot = firstTrainingIdx >= 0 ? firstTrainingIdx : 0;
  let anchorDateKey: string | null = null;
  for (const w of sortedWorkouts) {
    const wKey = toLocalDateKey(w.completedAt ?? w.startedAt);
    const daysBack = diffIsoDateDays(wKey, todayIso);
    if (daysBack > 10) break;
    if (matchSlotForWorkout(w) === cycleAnchorSlot) {
      if (!(daysBack >= 6 && targetSlotIndex === cycleAnchorSlot)) {
        anchorDateKey = wKey;
      }
      break;
    }
  }

  const completedSlotIndexesInCycle = new Set<number>();
  const completedRoutineIdsInCycle = new Set<string>();
  const cycleCutoff = anchorDateKey ?? shiftIsoDateKey(todayIso, -5);
  for (const w of sortedWorkouts) {
    const wKey = toLocalDateKey(w.completedAt ?? w.startedAt);
    if (wKey < cycleCutoff) break;
    const slotIdx = matchSlotForWorkout(w);
    if (slotIdx !== null) completedSlotIndexesInCycle.add(slotIdx);
    if (w.routineId) completedRoutineIdsInCycle.add(w.routineId);
  }

  const cycleSlots: SplitCycleSlotStatus[] = orderedSlots.map((slot) => ({
    slotIndex: slot.slotIndex,
    day: slot.day,
    routine: slot.routine,
    label: slot.label,
    shortLabel: slot.shortLabel,
    isRest: slot.isRest,
    completedInCycle:
      !slot.isRest &&
      (completedSlotIndexesInCycle.has(slot.slotIndex) ||
        (slot.routine ? completedRoutineIdsInCycle.has(slot.routine.id) : false)),
    isTodayTarget: targetSlotIndex === slot.slotIndex,
    isNextQueued: nextSlotIndex === slot.slotIndex,
  }));

  return {
    mode,
    dayOfWeek: todayDow,
    routine: targetRoutine,
    splitLabel,
    targetSlotIndex,
    planSource,
    hasOverride,
    nextRoutine,
    nextSlotIndex,
    nextLabel,
    todayWorkouts,
    lastSplitWorkout,
    missedWorkouts,
    cycleSlots,
  };
}

export function getPlannedRoutineForToday(
  routines: WorkoutRoutine[],
  weeklySplit: WeeklySplitEntry[],
  todayIso: string
): {
  routine: WorkoutRoutine | null;
  splitLabel?: string;
  dayOfWeek: DayOfWeekKey;
} {
  const [y, m, d] = todayIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const dow = dt.getDay() as DayOfWeekKey;
  const entry = weeklySplit.find((s) => s.day === dow);
  if (!entry || !entry.routineId) {
    return {
      routine: null,
      splitLabel: entry?.label ?? 'Rest Day',
      dayOfWeek: dow,
    };
  }
  const routine = routines.find((r) => r.id === entry.routineId) ?? null;
  return { routine, splitLabel: entry.label, dayOfWeek: dow };
}

export interface ExerciseSessionHistoryPoint {
  workoutId: string;
  workoutName: string;
  dateKey: string;
  achievedAt: string;
  sets: LoggedSet[];
  maxWeight: number;
  best1RM: number;
  sessionVolume: number;
  maxBwReps: number;
  maxDurationSec: number;
  maxDistance: number;
}

export function getExerciseProgressionHistory(
  workouts: WorkoutSession[],
  exerciseId: string,
  trackingType: ExerciseTrackingType
): ExerciseSessionHistoryPoint[] {
  const points: ExerciseSessionHistoryPoint[] = [];

  for (const wo of workouts) {
    const matchingLogs = wo.exercises.filter((e) => e.exerciseId === exerciseId);
    if (matchingLogs.length === 0) continue;

    const allSets: LoggedSet[] = [];
    for (const log of matchingLogs) {
      for (const s of log.sets) {
        if (s.completed) allSets.push(s);
      }
    }
    if (allSets.length === 0) continue;

    const m = accumulateExerciseSessionMetrics(matchingLogs, trackingType);
    const achievedAt = wo.completedAt ?? wo.startedAt;
    points.push({
      workoutId: wo.id,
      workoutName: wo.name,
      dateKey: toLocalDateKey(achievedAt),
      achievedAt,
      sets: allSets,
      maxWeight: Math.round(m.maxWeight * 10) / 10,
      best1RM: Math.round(m.max1RM * 10) / 10,
      sessionVolume: Math.round(m.totalSessVol),
      maxBwReps: m.maxBwReps,
      maxDurationSec: m.maxDur,
      maxDistance: m.maxDist,
    });
  }

  return points.sort((a, b) => a.achievedAt.localeCompare(b.achievedAt));
}

export const PR_KIND_LABELS: Record<PRKind, string> = {
  heaviest_weight: 'Heaviest Weight',
  best_1rm: 'Best Est. 1RM',
  best_set_volume: 'Best Set Volume',
  best_session_volume: 'Best Session Volume',
  most_reps: 'Most Reps',
  longest_duration: 'Longest Duration',
  longest_distance: 'Longest Distance',
};

export function formatPrUnit(kind: PRKind, unitLabel: string): string {
  const isVol =
    kind === 'best_set_volume' || kind === 'best_session_volume';
  return isVol && !unitLabel.includes('vol') ? `${unitLabel} vol` : unitLabel;
}

export function formatPrValueWithUnit(
  value: number,
  kind: PRKind,
  unitLabel: string
): string {
  return `${value} ${formatPrUnit(kind, unitLabel)}`;
}

export interface GroupedPRMetric {
  value: number;
  unit: string;
  date: string;
  achievedAt: string;
}

export interface GroupedExercisePR {
  exerciseKey: string;
  exerciseName: string;
  latestAchievedAt: string;
  heaviestWeight: GroupedPRMetric | null;
  bestEst1RM: GroupedPRMetric | null;
  bestSetVolume: GroupedPRMetric | null;
  bestSessionVolume: GroupedPRMetric | null;
  extraPrs: {
    kind: PRKind;
    label: string;
    metric: GroupedPRMetric;
  }[];
}

function pickBetterMetric(
  current: GroupedPRMetric | null,
  candidate: GroupedPRMetric
): GroupedPRMetric {
  if (!current) return candidate;
  if (candidate.value > current.value) return candidate;
  if (
    candidate.value === current.value &&
    candidate.achievedAt.localeCompare(current.achievedAt) > 0
  ) {
    return candidate;
  }
  return current;
}

export function groupPRsByExercise(
  prs: WorkoutPRRecord[]
): GroupedExercisePR[] {
  const map = new Map<string, GroupedExercisePR>();

  for (const pr of prs) {
    const key = pr.exerciseId || pr.exerciseName;
    let group = map.get(key);
    if (!group) {
      group = {
        exerciseKey: key,
        exerciseName: pr.exerciseName,
        latestAchievedAt: pr.achievedAt,
        heaviestWeight: null,
        bestEst1RM: null,
        bestSetVolume: null,
        bestSessionVolume: null,
        extraPrs: [],
      };
      map.set(key, group);
    }

    if (pr.achievedAt.localeCompare(group.latestAchievedAt) > 0) {
      group.latestAchievedAt = pr.achievedAt;
    }

    const metric: GroupedPRMetric = {
      value: pr.value,
      unit: formatPrUnit(pr.kind, pr.unitLabel),
      date: toLocalDateKey(pr.achievedAt),
      achievedAt: pr.achievedAt,
    };

    switch (pr.kind) {
      case 'heaviest_weight':
        group.heaviestWeight = pickBetterMetric(group.heaviestWeight, metric);
        break;
      case 'best_1rm':
        group.bestEst1RM = pickBetterMetric(group.bestEst1RM, metric);
        break;
      case 'best_set_volume':
        group.bestSetVolume = pickBetterMetric(group.bestSetVolume, metric);
        break;
      case 'best_session_volume':
        group.bestSessionVolume = pickBetterMetric(
          group.bestSessionVolume,
          metric
        );
        break;
      default: {
        const existingIdx = group.extraPrs.findIndex((e) => e.kind === pr.kind);
        if (existingIdx >= 0) {
          group.extraPrs[existingIdx] = {
            ...group.extraPrs[existingIdx],
            metric: pickBetterMetric(
              group.extraPrs[existingIdx].metric,
              metric
            ),
          };
        } else {
          group.extraPrs.push({
            kind: pr.kind,
            label: PR_KIND_LABELS[pr.kind],
            metric,
          });
        }
        break;
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const dateCmp = b.latestAchievedAt.localeCompare(a.latestAchievedAt);
    if (dateCmp !== 0) return dateCmp;
    return a.exerciseName.localeCompare(b.exerciseName);
  });
}

export interface GeneratedWarmupSet {
  weight: number;
  reps: number;
  pctLabel: string;
}

export function generateWarmupSets(
  workingWeight: number,
  barWeight: number,
  increment = 2.5
): GeneratedWarmupSet[] {
  if (!Number.isFinite(workingWeight) || workingWeight <= barWeight) {
    return [{ weight: barWeight, reps: 10, pctLabel: 'Bar' }];
  }

  const roundToInc = (val: number) =>
    Math.max(barWeight, Math.round(val / increment) * increment);

  const rawSteps: { weight: number; reps: number; pctLabel: string }[] = [
    { weight: barWeight, reps: 10, pctLabel: 'Empty Bar' },
    { weight: roundToInc(workingWeight * 0.5), reps: 6, pctLabel: '50%' },
    { weight: roundToInc(workingWeight * 0.7), reps: 4, pctLabel: '70%' },
    { weight: roundToInc(workingWeight * 0.85), reps: 2, pctLabel: '85%' },
  ];

  const deduped: GeneratedWarmupSet[] = [];
  for (const step of rawSteps) {
    if (step.weight >= workingWeight) continue;
    const prev = deduped[deduped.length - 1];
    if (!prev || prev.weight !== step.weight) {
      deduped.push(step);
    }
  }
  return deduped;
}

export type AnalyticsDateRange = '1M' | '3M' | '6M' | '1Y' | 'ALL';

export function isDateInAnalyticsRange(
  dateKey: string,
  todayIso: string,
  range: AnalyticsDateRange
): boolean {
  if (range === 'ALL') return true;
  const [y, m, d] = todayIso.split('-').map(Number);
  const cutoff = new Date(y, (m || 1) - 1, d || 1);
  if (range === '1M') cutoff.setMonth(cutoff.getMonth() - 1);
  if (range === '3M') cutoff.setMonth(cutoff.getMonth() - 3);
  if (range === '6M') cutoff.setMonth(cutoff.getMonth() - 6);
  if (range === '1Y') cutoff.setFullYear(cutoff.getFullYear() - 1);
  return dateKey >= toLocalDateKey(cutoff);
}

export interface MuscleSetBalanceItem {
  muscle: MuscleGroup;
  directSets: number;
  assistedSets: number;
  effectiveSets: number;
  status: 'none' | 'under' | 'optimal' | 'high';
}

export function computeMuscleGroupWeeklySets(
  workouts: WorkoutSession[],
  exercisesMap: Map<string, Exercise>,
  todayIso: string,
  weekStartsOn: DayOfWeekKey
): MuscleSetBalanceItem[] {
  const weekStart = getStartOfWeek(todayIso, weekStartsOn);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const directMap = new Map<MuscleGroup, number>();
  const secondaryMap = new Map<MuscleGroup, number>();
  for (const m of MUSCLE_GROUPS) {
    directMap.set(m, 0);
    secondaryMap.set(m, 0);
  }

  for (const w of workouts) {
    const dt = new Date(w.completedAt ?? w.startedAt);
    if (dt < weekStart || dt >= weekEnd) continue;

    for (const exLog of w.exercises) {
      const ex = exercisesMap.get(exLog.exerciseId);
      if (!ex) continue;
      const workingSets = exLog.sets.filter(
        (s) => s.completed && s.type !== 'warmup'
      ).length;
      if (workingSets === 0) continue;

      directMap.set(
        ex.primaryMuscle,
        (directMap.get(ex.primaryMuscle) ?? 0) + workingSets
      );
      for (const sec of ex.secondaryMuscles) {
        secondaryMap.set(
          sec,
          (secondaryMap.get(sec) ?? 0) + workingSets * 0.5
        );
      }
    }
  }

  return MUSCLE_GROUPS.filter((m) => m !== 'Cardio').map((muscle) => {
    const directSets = directMap.get(muscle) ?? 0;
    const assistedSets = Math.round((secondaryMap.get(muscle) ?? 0) * 10) / 10;
    const effectiveSets = Math.round((directSets + assistedSets) * 10) / 10;
    let status: MuscleSetBalanceItem['status'] = 'none';
    if (effectiveSets > 0 && effectiveSets < 10) status = 'under';
    else if (effectiveSets >= 10 && effectiveSets <= 20) status = 'optimal';
    else if (effectiveSets > 20) status = 'high';

    return { muscle, directSets, assistedSets, effectiveSets, status };
  });
}

export interface HeatmapDayCell {
  dateKey: string;
  count: number;
  volume: number;
  cardioMins: number;
}

export function buildActivityHeatmap(
  workouts: WorkoutSession[],
  cardioLogs: CardioLog[],
  todayIso: string,
  weeksCount = 16
): HeatmapDayCell[][] {
  const counts = new Map<
    string,
    { count: number; volume: number; cardioMins: number }
  >();

  for (const w of workouts) {
    const k = toLocalDateKey(w.completedAt ?? w.startedAt);
    const cur = counts.get(k) ?? { count: 0, volume: 0, cardioMins: 0 };
    counts.set(k, {
      count: cur.count + 1,
      volume: cur.volume + w.totalVolume,
      cardioMins: cur.cardioMins,
    });
  }
  for (const c of cardioLogs) {
    const cur = counts.get(c.date) ?? { count: 0, volume: 0, cardioMins: 0 };
    counts.set(c.date, {
      count: cur.count + 1,
      volume: cur.volume,
      cardioMins: cur.cardioMins + Math.round(c.durationSec / 60),
    });
  }

  const [y, m, d] = todayIso.split('-').map(Number);
  const endSunday = new Date(y, (m || 1) - 1, d || 1);
  const endOffset = 6 - endSunday.getDay();
  endSunday.setDate(endSunday.getDate() + endOffset);

  const totalDays = weeksCount * 7;
  const startDate = new Date(endSunday);
  startDate.setDate(startDate.getDate() - totalDays + 1);

  const weeks: HeatmapDayCell[][] = [];
  const cursor = new Date(startDate);
  for (let w = 0; w < weeksCount; w++) {
    const col: HeatmapDayCell[] = [];
    for (let day = 0; day < 7; day++) {
      const k = toLocalDateKey(cursor);
      const item = counts.get(k) ?? { count: 0, volume: 0, cardioMins: 0 };
      col.push({ dateKey: k, ...item });
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(col);
  }
  return weeks;
}

export interface WeeklyTrendPoint {
  weekKey: string;
  label: string;
  volume: number;
  sessions: number;
}

export function computeWeeklyTrendSeries(
  workouts: WorkoutSession[],
  todayIso: string,
  range: AnalyticsDateRange,
  weekStartsOn: DayOfWeekKey
): WeeklyTrendPoint[] {
  const buckets = new Map<string, { volume: number; sessions: number }>();

  for (const w of workouts) {
    const dateKey = toLocalDateKey(w.completedAt ?? w.startedAt);
    if (!isDateInAnalyticsRange(dateKey, todayIso, range)) continue;
    const wkStart = toLocalDateKey(getStartOfWeek(dateKey, weekStartsOn));
    const cur = buckets.get(wkStart) ?? { volume: 0, sessions: 0 };
    buckets.set(wkStart, {
      volume: cur.volume + w.totalVolume,
      sessions: cur.sessions + 1,
    });
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([weekKey, stats]) => ({
      weekKey,
      label: weekKey.slice(5),
      volume: Math.round(stats.volume),
      sessions: stats.sessions,
    }));
}

export function formatPaceAndSpeed(
  distance: number | undefined,
  durationSec: number,
  distanceUnit: DistanceUnit
): { pace: string; speed: string } {
  if (!distance || distance <= 0 || durationSec <= 0) {
    return { pace: '—', speed: '—' };
  }
  const minsPerUnit = durationSec / 60 / distance;
  const paceMin = Math.floor(minsPerUnit);
  const paceSec = Math.round((minsPerUnit - paceMin) * 60);
  const fixedSec = paceSec === 60 ? 0 : paceSec;
  const fixedMin = paceSec === 60 ? paceMin + 1 : paceMin;
  const pace = `${fixedMin}:${String(fixedSec).padStart(2, '0')} /${distanceUnit}`;

  const speedVal = distance / (durationSec / 3600);
  const speedUnit = distanceUnit === 'km' ? 'km/h' : 'mph';
  const speed = `${speedVal.toFixed(1)} ${speedUnit}`;

  return { pace, speed };
}
