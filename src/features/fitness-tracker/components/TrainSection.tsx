import {
  Dumbbell,
  Flame,
  Play,
  Plus,
  Sparkles,
  Trophy,
} from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { MetricCard } from '@/components/ui/MetricCard';
import { formatLocalDate, getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  loadSampleWorkoutHistory,
  startEmptyWorkout,
  startWorkoutFromRoutine,
} from '../storage/store';
import {
  DAY_OF_WEEK_LABELS,
  type FitnessStoreData,
  type WorkoutSession,
} from '../types/fitness';
import {
  computeWeeklyStats,
  formatDurationVerbose,
  formatVolume,
  getPlannedRoutineForToday,
  toLocalDateKey,
} from '../utils/fitness';

interface TrainSectionProps {
  data: FitnessStoreData;
  onOpenActiveWorkout: () => void;
  onSelectWorkout: (workout: WorkoutSession) => void;
}

export function TrainSection({
  data,
  onOpenActiveWorkout,
  onSelectWorkout,
}: TrainSectionProps) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();
  const { weightUnit, weekStartsOn, weeklyWorkoutGoal } = data.preferences;

  const weekly = useMemo(
    () => computeWeeklyStats(data.workouts, today, weekStartsOn),
    [data.workouts, today, weekStartsOn]
  );

  const planned = useMemo(
    () => getPlannedRoutineForToday(data.routines, data.weeklySplit, today),
    [data.routines, data.weeklySplit, today]
  );

  return (
    <View style={styles.root}>
      {/* Active Workout Banner */}
      {data.activeWorkout ? (
        <Pressable onPress={onOpenActiveWorkout}>
          <Card
            style={[
              styles.activeBanner,
              {
                backgroundColor: theme.utility.success.bg,
                borderColor: theme.utility.success.border,
              },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={[
                  styles.bannerTitle,
                  { color: theme.utility.success.text },
                ]}
              >
                Live Workout In Progress
              </Text>
              <Text
                style={[styles.tinyText, { color: theme.utility.success.text }]}
                numberOfLines={1}
              >
                {data.activeWorkout.name} ·{' '}
                {data.activeWorkout.exercises.length} exercise(s)
              </Text>
            </View>
            <Button
              label="Resume"
              size="sm"
              hierarchy="primary"
              onPress={onOpenActiveWorkout}
            />
          </Card>
        </Pressable>
      ) : null}

      {/* KPIs */}
      <View style={styles.kpiRow}>
        <MetricCard
          style={{ flex: 1 }}
          label="This Week"
          value={`${weekly.workoutsThisWeek} / ${weeklyWorkoutGoal}`}
          supportingText={`${weekly.weeklyStreak}w streak · ${weekly.weeklySets} sets`}
          icon={<Flame size={16} color={theme.utility.warning.text} />}
        />
        <MetricCard
          style={{ flex: 1 }}
          label="Weekly Volume"
          value={formatVolume(weekly.weeklyVolume, weightUnit)}
          supportingText={`${data.workouts.length} total workouts`}
          icon={<Dumbbell size={16} color={theme.fgBrandPrimary} />}
        />
      </View>

      {/* Today's Plan / Quick Start */}
      <Card style={styles.card} padding="lg">
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, gap: 2 }}>
            <Badge
              label={`${DAY_OF_WEEK_LABELS[planned.dayOfWeek].full} Plan`}
              color={planned.routine ? planned.routine.color : 'gray'}
              size="sm"
            />
            <Text style={[styles.planTitle, { color: theme.textPrimary }]}>
              {planned.routine
                ? planned.routine.name
                : planned.splitLabel ?? 'Rest Day'}
            </Text>
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              {planned.routine
                ? `${planned.routine.exercises.length} exercises queued`
                : 'Recover today, or start an ad-hoc session anytime.'}
            </Text>
          </View>
        </View>

        <View style={styles.btnRow}>
          {planned.routine ? (
            <Button
              label="Start Today's Plan"
              hierarchy="primary"
              onPress={() => {
                startWorkoutFromRoutine(planned.routine!.id);
                onOpenActiveWorkout();
              }}
              iconLeading={<Play size={14} color={Palette.white} />}
              style={{ flex: 1 }}
            />
          ) : null}
          <Button
            label={planned.routine ? 'Quick Workout' : 'Start Empty Workout'}
            hierarchy={planned.routine ? 'secondary-gray' : 'primary'}
            onPress={() => {
              startEmptyWorkout();
              onOpenActiveWorkout();
            }}
            iconLeading={
              <Plus
                size={14}
                color={planned.routine ? theme.textSecondary : Palette.white}
              />
            }
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      {/* Workout History */}
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Workout History ({data.workouts.length})
          </Text>
        </View>

        {data.workouts.length === 0 ? (
          <View style={{ gap: Space.md, alignItems: 'flex-start' }}>
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              No completed workouts yet. Start your first session or load 3 sample PPL sessions.
            </Text>
            <Button
              label="Load Sample Workouts"
              size="sm"
              hierarchy="secondary-color"
              onPress={loadSampleWorkoutHistory}
              iconLeading={
                <Sparkles size={14} color={theme.utility.brand.text} />
              }
            />
          </View>
        ) : (
          <View style={{ gap: Space.sm }}>
            {data.workouts.slice(0, 15).map((wo) => (
              <Pressable
                key={wo.id}
                onPress={() => onSelectWorkout(wo)}
                style={({ pressed }) => [
                  styles.woRow,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.rowBetween}>
                    <Text
                      style={[styles.woTitle, { color: theme.textPrimary }]}
                      numberOfLines={1}
                    >
                      {wo.name}
                    </Text>
                    {wo.prsAchieved.length > 0 ? (
                      <View style={styles.prBadge}>
                        <Trophy size={11} color={theme.utility.warning.text} />
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: theme.utility.warning.text,
                          }}
                        >
                          {wo.prsAchieved.length} PR
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {formatLocalDate(
                      toLocalDateKey(wo.completedAt ?? wo.startedAt)
                    )}{' '}
                    · {formatDurationVerbose(wo.durationSec)} ·{' '}
                    {wo.completedSetsCount} sets ·{' '}
                    {formatVolume(wo.totalVolume, weightUnit)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.xl,
  },
  activeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: Space.md,
  },
  card: {
    gap: Space.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  planTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 4,
  },
  btnRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  tinyText: {
    fontSize: 12,
  },
  woRow: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.md,
  },
  woTitle: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  prBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
});
