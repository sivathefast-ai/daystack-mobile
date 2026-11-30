import type {
  Exercise,
  MuscleGroup,
  WorkoutSession,
} from '../types/fitness';
import { computeSetVolume } from './fitness';

export type RecoveryStatus =
  | 'fatigued'
  | 'recovering'
  | 'ready_soon'
  | 'ready'
  | 'fresh';

export interface MuscleExerciseContribution {
  workoutId: string;
  workoutName: string;
  completedAt: string;
  exerciseId: string;
  exerciseName: string;
  role: 'primary' | 'secondary';
  workingSets: number;
  failureSets: number;
  volume: number;
}

export interface MuscleRecoveryState {
  muscle: MuscleGroup;
  recoveryPct: number;
  status: RecoveryStatus;
  elapsedMs: number;
  remainingMs: number;
  totalWindowHours: number;
  lastTrainedAt: string | null;
  readyAt: string | null;
  directSets: number;
  secondarySets: number;
  totalVolume: number;
  contributions: MuscleExerciseContribution[];
}

export const ANATOMICAL_MUSCLES: MuscleGroup[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Neck',
  'Core',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
];

export const BASE_RECOVERY_HOURS: Record<MuscleGroup, number> = {
  Chest: 56,
  Back: 60,
  Quads: 64,
  Hamstrings: 64,
  Glutes: 56,
  Shoulders: 48,
  Biceps: 36,
  Triceps: 36,
  Forearms: 30,
  Neck: 32,
  Calves: 32,
  Core: 30,
  'Full Body': 60,
  Cardio: 24,
};

export function classifyRecoveryStatus(
  pct: number,
  hasRecentSession: boolean
): RecoveryStatus {
  if (!hasRecentSession) return 'fresh';
  if (pct >= 100) return 'ready';
  if (pct >= 85) return 'ready_soon';
  if (pct >= 45) return 'recovering';
  return 'fatigued';
}

export function formatHoursMinutes(ms: number): string {
  const safeSec = Math.max(0, Math.floor(ms / 1000));
  const totalMins = Math.floor(safeSec / 60);
  const days = Math.floor(totalMins / (60 * 24));
  const hrs = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hrs}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export function formatExactTimestamp(isoOrMs: string | number): string {
  const dt = new Date(isoOrMs);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getRecoveryWindowHours(
  muscle: MuscleGroup,
  directSets: number,
  secondarySets: number,
  failureSets: number,
  avgRpe: number
): number {
  const base = BASE_RECOVERY_HOURS[muscle] ?? 48;
  const effectiveBase = directSets > 0 ? base : Math.round(base * 0.65);

  const extraVolumeHours =
    directSets > 3 ? Math.min(16, Math.round((directSets - 3) * 1.6)) : 0;
  const secondaryHours =
    secondarySets > 0 ? Math.min(6, Math.round(secondarySets * 0.75)) : 0;
  const failureBonus = Math.min(8, failureSets * 2.5);
  const rpeMultiplier = avgRpe >= 8.5 ? 1.1 : avgRpe >= 7.5 ? 1.04 : 1.0;

  return Math.max(
    18,
    Math.min(
      84,
      Math.round(
        (effectiveBase + extraVolumeHours + secondaryHours + failureBonus) *
          rpeMultiplier
      )
    )
  );
}

export function computeAllMuscleRecoveryStates(
  workouts: WorkoutSession[],
  exercisesMap: Map<string, Exercise>,
  nowMs: number
): Record<MuscleGroup, MuscleRecoveryState> {
  const lookbackMs = 7 * 24 * 60 * 60 * 1000;
  const recentWorkouts = workouts
    .filter((w) => {
      const doneMs = new Date(w.completedAt ?? w.startedAt).getTime();
      return (
        Number.isFinite(doneMs) &&
        doneMs <= nowMs &&
        nowMs - doneMs <= lookbackMs
      );
    })
    .sort((a, b) =>
      (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
    );

  const result = {} as Record<MuscleGroup, MuscleRecoveryState>;

  for (const muscle of ANATOMICAL_MUSCLES) {
    let remainingFatigueRatio = 0;
    let latestTrainedAt: string | null = null;
    let latestReadyMs = 0;
    let totalDirect = 0;
    let totalSecondary = 0;
    let totalVol = 0;
    let primaryWindowHours = BASE_RECOVERY_HOURS[muscle];
    const contributions: MuscleExerciseContribution[] = [];

    for (const wo of recentWorkouts) {
      const completedIso = wo.completedAt ?? wo.startedAt;
      const doneMs = new Date(completedIso).getTime();
      const elapsedMs = Math.max(0, nowMs - doneMs);

      let woDirectSets = 0;
      let woSecondarySets = 0;
      let woFailureSets = 0;
      let rpeSum = 0;
      let rpeCount = 0;

      for (const exLog of wo.exercises) {
        const ex = exercisesMap.get(exLog.exerciseId);
        if (!ex) continue;

        const activeSets = exLog.sets.filter((s) => s.completed);
        if (activeSets.length === 0) continue;

        const workingSets = activeSets.filter((s) => s.type !== 'warmup').length;
        const setCountForStress =
          workingSets > 0 ? workingSets : activeSets.length;

        const isDirect = ex.primaryMuscle === muscle;
        const isFullBodyAssist =
          ex.primaryMuscle === 'Full Body' &&
          ['Quads', 'Back', 'Shoulders', 'Chest', 'Core'].includes(muscle);
        const isSecondary =
          ex.secondaryMuscles.includes(muscle) || isFullBodyAssist;

        if (!isDirect && !isSecondary) continue;

        let exVolume = 0;
        let exFailures = 0;
        for (const s of activeSets) {
          exVolume += computeSetVolume(s, ex.trackingType);
          if (s.type === 'failure') exFailures += 1;
          if (typeof s.rpe === 'number' && Number.isFinite(s.rpe)) {
            rpeSum += s.rpe;
            rpeCount += 1;
          }
        }

        if (isDirect) woDirectSets += setCountForStress;
        else woSecondarySets += setCountForStress;
        woFailureSets += exFailures;
        totalVol += exVolume;

        contributions.push({
          workoutId: wo.id,
          workoutName: wo.name,
          completedAt: completedIso,
          exerciseId: ex.id,
          exerciseName: ex.name,
          role: isDirect ? 'primary' : 'secondary',
          workingSets: setCountForStress,
          failureSets: exFailures,
          volume: Math.round(exVolume),
        });
      }

      if (woDirectSets === 0 && woSecondarySets === 0) continue;

      const avgRpe = rpeCount > 0 ? rpeSum / rpeCount : 7.5;
      const windowHours = getRecoveryWindowHours(
        muscle,
        woDirectSets,
        woSecondarySets,
        woFailureSets,
        avgRpe
      );
      const windowMs = windowHours * 3600 * 1000;
      const sessionRemainingRatio = Math.max(0, 1 - elapsedMs / windowMs);
      const sessionReadyMs = doneMs + windowMs;

      if (!latestTrainedAt) {
        latestTrainedAt = completedIso;
        primaryWindowHours = windowHours;
      }
      if (sessionReadyMs > latestReadyMs) {
        latestReadyMs = sessionReadyMs;
      }

      remainingFatigueRatio = Math.min(
        1,
        remainingFatigueRatio + sessionRemainingRatio
      );
      totalDirect += woDirectSets;
      totalSecondary += woSecondarySets;
    }

    const hasRecentSession = latestTrainedAt !== null;
    const recoveryPct = hasRecentSession
      ? Math.max(
          0,
          Math.min(100, Math.round((1 - remainingFatigueRatio) * 100))
        )
      : 100;

    const latestDoneMs = latestTrainedAt
      ? new Date(latestTrainedAt).getTime()
      : nowMs;
    const elapsedSinceLast = hasRecentSession
      ? Math.max(0, nowMs - latestDoneMs)
      : 0;
    const remainingMs =
      hasRecentSession && recoveryPct < 100
        ? Math.max(0, latestReadyMs - nowMs)
        : 0;

    result[muscle] = {
      muscle,
      recoveryPct,
      status: classifyRecoveryStatus(recoveryPct, hasRecentSession),
      elapsedMs: elapsedSinceLast,
      remainingMs,
      totalWindowHours: primaryWindowHours,
      lastTrainedAt: latestTrainedAt,
      readyAt: latestTrainedAt ? new Date(latestReadyMs).toISOString() : null,
      directSets: totalDirect,
      secondarySets: totalSecondary,
      totalVolume: Math.round(totalVol),
      contributions,
    };
  }

  return result;
}
