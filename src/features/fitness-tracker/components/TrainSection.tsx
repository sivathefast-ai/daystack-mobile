import {
  CalendarDays,
  Check,
  Dumbbell,
  Flame,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { MetricCard } from '@/components/ui/MetricCard';
import { formatLocalDate, getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  clearDailySplitOverride,
  loadSampleWorkoutHistory,
  setDailySplitOverride,
  setNextSplitSlotIndex,
  setSplitScheduleMode,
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
  getShortRoutineLabel,
  resolveTodaySplitPlan,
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
  const { weightUnit, weekStartsOn, weeklyWorkoutGoal, splitMode = 'rolling' } =
    data.preferences;
  const [swapModalOpen, setSwapModalOpen] = useState(false);

  const weekly = useMemo(
    () => computeWeeklyStats(data.workouts, today, weekStartsOn),
    [data.workouts, today, weekStartsOn]
  );

  const plan = useMemo(
    () =>
      resolveTodaySplitPlan({
        routines: data.routines,
        weeklySplit: data.weeklySplit,
        workouts: data.workouts,
        todayIso: today,
        mode: splitMode,
        dailySplitOverrides: data.dailySplitOverrides,
        nextSplitSlotIndex: data.nextSplitSlotIndex,
      }),
    [
      data.routines,
      data.weeklySplit,
      data.workouts,
      today,
      splitMode,
      data.dailySplitOverrides,
      data.nextSplitSlotIndex,
    ]
  );

  const cycleDoneIds = useMemo(
    () =>
      new Set(
        plan.cycleSlots
          .filter((s) => s.completedInCycle && s.routine)
          .map((s) => s.routine!.id)
      ),
    [plan.cycleSlots]
  );

  const planBadgeLabel = plan.hasOverride
    ? "Today's Pick"
    : plan.planSource === 'manual_queue'
      ? 'Queued Next'
      : plan.mode === 'rolling'
        ? 'Rolling Split · Up Next'
        : `${DAY_OF_WEEK_LABELS[plan.dayOfWeek].full} Plan`;

  const latestTodayWorkout = plan.todayWorkouts[0] ?? null;
  const topMissed = plan.missedWorkouts[0] ?? null;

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

      {/* Today's Plan / Adaptive Split Queue */}
      <Card style={styles.card} padding="lg">
        <View style={styles.rowBetween}>
          <Badge
            label={planBadgeLabel}
            color={
              plan.hasOverride
                ? 'indigo'
                : plan.routine
                  ? plan.routine.color
                  : 'gray'
            }
            size="sm"
          />
          <View style={styles.headerActions}>
            <Pressable
              onPress={() =>
                setSplitScheduleMode(
                  plan.mode === 'rolling' ? 'fixed' : 'rolling'
                )
              }
              style={[
                styles.miniPill,
                {
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.borderSecondary,
                },
              ]}
            >
              <CalendarDays size={12} color={theme.textSecondary} />
              <Text style={[styles.miniPillText, { color: theme.textSecondary }]}>
                {plan.mode === 'rolling' ? 'Rolling' : 'Fixed'}
              </Text>
            </Pressable>
            {plan.hasOverride ||
            (plan.mode === 'rolling' && data.nextSplitSlotIndex != null) ? (
              <Pressable
                onPress={() => {
                  clearDailySplitOverride(today);
                  setNextSplitSlotIndex(null);
                }}
                style={[
                  styles.miniPill,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <RotateCcw size={12} color={theme.textSecondary} />
                <Text
                  style={[styles.miniPillText, { color: theme.textSecondary }]}
                >
                  Reset
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setSwapModalOpen(true)}
              style={[
                styles.miniPill,
                {
                  backgroundColor: theme.utility.brand.bg,
                  borderColor: theme.utility.brand.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.miniPillText,
                  { color: theme.utility.brand.text },
                ]}
              >
                Swap / Pick
              </Text>
            </Pressable>
          </View>
        </View>

        {latestTodayWorkout ? (
          <Pressable
            onPress={() => onSelectWorkout(latestTodayWorkout)}
            style={[
              styles.doneTodayBox,
              {
                backgroundColor: theme.utility.success.bg,
                borderColor: theme.utility.success.border,
              },
            ]}
          >
            <View style={styles.doneIconWrap}>
              <Check size={14} color={theme.utility.success.text} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={[
                  styles.doneTitle,
                  { color: theme.utility.success.text },
                ]}
                numberOfLines={1}
              >
                Done Today: {latestTodayWorkout.name}
              </Text>
              <Text
                style={[
                  styles.tinyText,
                  { color: theme.utility.success.text },
                ]}
              >
                {formatDurationVerbose(latestTodayWorkout.durationSec)} ·{' '}
                {latestTodayWorkout.completedSetsCount} sets · Next up:{' '}
                {plan.nextRoutine
                  ? getShortRoutineLabel(plan.nextRoutine)
                  : plan.nextLabel}
              </Text>
            </View>
          </Pressable>
        ) : (
          <View style={{ gap: 3 }}>
            <Text style={[styles.planTitle, { color: theme.textPrimary }]}>
              {plan.routine ? plan.routine.name : plan.splitLabel}
            </Text>
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              {plan.hasOverride
                ? 'Custom pick for today only · Tap Reset to return to queue'
                : plan.mode === 'rolling' &&
                    plan.lastSplitWorkout &&
                    plan.lastSplitWorkout.daysAgo >= 2
                  ? `Picked up after ${getShortRoutineLabel(null, plan.lastSplitWorkout.routineName)} (${plan.lastSplitWorkout.daysAgo}d ago) · Missed days auto-paused`
                  : plan.routine
                    ? `${plan.routine.exercises.length} exercises queued${
                        plan.nextRoutine
                          ? ` · Next: ${getShortRoutineLabel(plan.nextRoutine)}`
                          : plan.nextLabel
                            ? ` · Next: ${plan.nextLabel}`
                            : ''
                      }`
                    : `Recover today · Next training: ${
                        plan.nextRoutine
                          ? plan.nextRoutine.name.split('(')[0].trim()
                          : 'Pick any routine'
                      }`}
            </Text>
          </View>
        )}

        {/* Missed Fixed-Day Catch-Up Strip */}
        {topMissed && !plan.hasOverride && !latestTodayWorkout ? (
          <View
            style={[
              styles.missedBox,
              {
                backgroundColor: theme.utility.warning.bg,
                borderColor: theme.utility.warning.border,
              },
            ]}
          >
            <View style={{ flex: 1, gap: 1 }}>
              <Text
                style={[
                  styles.missedTitle,
                  { color: theme.utility.warning.text },
                ]}
                numberOfLines={1}
              >
                Missed {DAY_OF_WEEK_LABELS[topMissed.dayOfWeek].short}:{' '}
                {getShortRoutineLabel(topMissed.routine)}
              </Text>
              <Text
                style={[
                  styles.tinyText,
                  { color: theme.utility.warning.text },
                ]}
              >
                Catch up today or skip it
              </Text>
            </View>
            <Pressable
              onPress={() => setDailySplitOverride(today, topMissed.routine.id)}
              style={[
                styles.missedActionBtn,
                {
                  backgroundColor: theme.bgPrimary,
                  borderColor: theme.utility.warning.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.miniPillText,
                  { color: theme.utility.warning.text },
                ]}
              >
                Do Today
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                setDailySplitOverride(topMissed.dateKey, null, 'Skipped')
              }
              style={[
                styles.missedActionBtn,
                {
                  backgroundColor: 'transparent',
                  borderColor: theme.utility.warning.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.miniPillText,
                  { color: theme.utility.warning.text },
                ]}
              >
                Skip
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Interactive 7-Step Cycle Strip */}
        <View style={{ gap: Space.xs }}>
          <Text style={[styles.cycleCaption, { color: theme.textQuaternary }]}>
            SPLIT CYCLE · TAP ANY WORKOUT TO SET FOR TODAY
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cycleRow}
          >
            {plan.cycleSlots.map((slot) => {
              const active = slot.isTodayTarget;
              const done = slot.completedInCycle;
              return (
                <Pressable
                  key={slot.slotIndex}
                  onPress={() => {
                    if (slot.routine) {
                      setDailySplitOverride(today, slot.routine.id);
                    } else {
                      setDailySplitOverride(today, null, slot.label);
                    }
                  }}
                  style={[
                    styles.cycleChip,
                    {
                      backgroundColor: active
                        ? theme.utility.brand.bg
                        : done
                          ? theme.utility.success.bg
                          : theme.bgSecondary,
                      borderColor: active
                        ? theme.utility.brand.border
                        : done
                          ? theme.utility.success.border
                          : theme.borderSecondary,
                    },
                  ]}
                >
                  {done ? (
                    <Check
                      size={11}
                      color={
                        active
                          ? theme.utility.brand.text
                          : theme.utility.success.text
                      }
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.cycleChipText,
                      {
                        color: active
                          ? theme.utility.brand.text
                          : done
                            ? theme.utility.success.text
                            : slot.isRest
                              ? theme.textTertiary
                              : theme.textPrimary,
                      },
                    ]}
                  >
                    {slot.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.btnRow}>
          {plan.routine ? (
            <Button
              label={
                latestTodayWorkout
                  ? `Start ${getShortRoutineLabel(plan.routine)} Again`
                  : `Start ${getShortRoutineLabel(plan.routine)}`
              }
              hierarchy={latestTodayWorkout ? 'secondary-color' : 'primary'}
              onPress={() => {
                startWorkoutFromRoutine(plan.routine!.id, {
                  splitSlotIndex: plan.targetSlotIndex ?? undefined,
                });
                onOpenActiveWorkout();
              }}
              iconLeading={
                <Play
                  size={14}
                  color={
                    latestTodayWorkout
                      ? theme.utility.brand.text
                      : Palette.white
                  }
                />
              }
              style={{ flex: 1 }}
            />
          ) : (
            <Button
              label="Pick a Workout"
              hierarchy="secondary-color"
              onPress={() => setSwapModalOpen(true)}
              iconLeading={<Dumbbell size={14} color={theme.utility.brand.text} />}
              style={{ flex: 1 }}
            />
          )}
          <Button
            label={plan.routine ? 'Empty Workout' : 'Start Empty'}
            hierarchy="secondary-gray"
            onPress={() => {
              startEmptyWorkout();
              onOpenActiveWorkout();
            }}
            iconLeading={<Plus size={14} color={theme.textSecondary} />}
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

      {/* Swap / Choose Today's Workout Modal */}
      <Modal
        visible={swapModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSwapModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSwapModalOpen(false)}
          />
          <Card style={styles.modalCard} padding="lg">
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                  Choose Today&apos;s Workout
                </Text>
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  Swap just today or skip forward without breaking your split
                </Text>
              </View>
              <Pressable
                onPress={() => setSwapModalOpen(false)}
                style={styles.closeBtn}
              >
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            {/* Split Mode Segmented Toggle */}
            <View
              style={[
                styles.modeTrack,
                {
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.borderSecondary,
                },
              ]}
            >
              <Pressable
                onPress={() => setSplitScheduleMode('rolling')}
                style={[
                  styles.modeOption,
                  plan.mode === 'rolling' && {
                    backgroundColor: theme.bgPrimary,
                    borderColor: theme.borderPrimary,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeOptionTitle,
                    {
                      color:
                        plan.mode === 'rolling'
                          ? theme.textPrimary
                          : theme.textTertiary,
                    },
                  ]}
                >
                  Rolling Cycle
                </Text>
                <Text style={[styles.modeOptionSub, { color: theme.textTertiary }]}>
                  Pauses on missed days
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSplitScheduleMode('fixed')}
                style={[
                  styles.modeOption,
                  plan.mode === 'fixed' && {
                    backgroundColor: theme.bgPrimary,
                    borderColor: theme.borderPrimary,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeOptionTitle,
                    {
                      color:
                        plan.mode === 'fixed'
                          ? theme.textPrimary
                          : theme.textTertiary,
                    },
                  ]}
                >
                  Fixed Weekdays
                </Text>
                <Text style={[styles.modeOptionSub, { color: theme.textTertiary }]}>
                  Strict Mon–Sun calendar
                </Text>
              </Pressable>
            </View>

            {/* Quick Recovery / Queue Controls */}
            <View style={styles.quickActionWrap}>
              <Pressable
                onPress={() => {
                  setDailySplitOverride(today, null, 'Rest Day');
                  setSwapModalOpen(false);
                }}
                style={[
                  styles.quickActionChip,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Text
                  style={[styles.miniPillText, { color: theme.textPrimary }]}
                >
                  Mark Today Rest Day
                </Text>
              </Pressable>

              {plan.mode === 'rolling' && plan.nextSlotIndex !== null ? (
                <Pressable
                  onPress={() => {
                    clearDailySplitOverride(today);
                    setNextSplitSlotIndex(plan.nextSlotIndex);
                    setSwapModalOpen(false);
                  }}
                  style={[
                    styles.quickActionChip,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <SkipForward size={12} color={theme.textPrimary} />
                  <Text
                    style={[styles.miniPillText, { color: theme.textPrimary }]}
                  >
                    Skip to {plan.nextRoutine ? getShortRoutineLabel(plan.nextRoutine) : plan.nextLabel}
                  </Text>
                </Pressable>
              ) : null}

              {plan.hasOverride || data.nextSplitSlotIndex != null ? (
                <Pressable
                  onPress={() => {
                    clearDailySplitOverride(today);
                    setNextSplitSlotIndex(null);
                    setSwapModalOpen(false);
                  }}
                  style={[
                    styles.quickActionChip,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <RotateCcw size={12} color={theme.textSecondary} />
                  <Text
                    style={[
                      styles.miniPillText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Reset Auto Plan
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {/* All Routines Picker */}
            <ScrollView style={{ maxHeight: 300 }}>
              <View style={{ gap: Space.sm }}>
                {data.routines.map((routine) => {
                  const isSelectedToday = plan.routine?.id === routine.id;
                  const doneInCycle = cycleDoneIds.has(routine.id);
                  const matchingSlot = plan.cycleSlots.find(
                    (s) => s.routine?.id === routine.id
                  );

                  return (
                    <View
                      key={routine.id}
                      style={[
                        styles.pickRow,
                        {
                          backgroundColor: isSelectedToday
                            ? theme.utility.brand.bg
                            : theme.bgSecondary,
                          borderColor: isSelectedToday
                            ? theme.utility.brand.border
                            : theme.borderSecondary,
                        },
                      ]}
                    >
                      <View style={{ flex: 1, gap: 3 }}>
                        <View style={styles.pickTitleRow}>
                          <Text
                            style={[
                              styles.woTitle,
                              {
                                color: isSelectedToday
                                  ? theme.utility.brand.text
                                  : theme.textPrimary,
                              },
                            ]}
                            numberOfLines={1}
                          >
                            {routine.name}
                          </Text>
                        </View>
                        <View style={styles.pickMetaRow}>
                          <Text
                            style={[
                              styles.tinyText,
                              { color: theme.textTertiary },
                            ]}
                          >
                            {routine.exercises.length} exercises
                          </Text>
                          {doneInCycle ? (
                            <Badge label="Done cycle" color="success" size="sm" />
                          ) : null}
                          {isSelectedToday ? (
                            <Badge label="Today" color="brand" size="sm" />
                          ) : null}
                        </View>
                      </View>
                      <View style={styles.pickBtns}>
                        <Pressable
                          onPress={() => {
                            setDailySplitOverride(today, routine.id);
                            setSwapModalOpen(false);
                          }}
                          style={[
                            styles.pickActionBtn,
                            {
                              backgroundColor: theme.bgPrimary,
                              borderColor: theme.borderPrimary,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.miniPillText,
                              { color: theme.textPrimary },
                            ]}
                          >
                            Set Today
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setDailySplitOverride(today, routine.id);
                            startWorkoutFromRoutine(routine.id, {
                              splitSlotIndex: matchingSlot?.slotIndex,
                            });
                            setSwapModalOpen(false);
                            onOpenActiveWorkout();
                          }}
                          style={[
                            styles.pickActionBtn,
                            {
                              backgroundColor: theme.fgBrandPrimary,
                              borderColor: theme.fgBrandPrimary,
                            },
                          ]}
                        >
                          <Play size={11} color={Palette.white} />
                          <Text
                            style={[
                              styles.miniPillText,
                              { color: Palette.white },
                            ]}
                          >
                            Start
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </Card>
        </View>
      </Modal>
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  miniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Space.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  miniPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  doneTodayBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  doneIconWrap: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  missedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  missedTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  missedActionBtn: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space.sm,
    paddingVertical: 5,
  },
  cycleCaption: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  cycleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  cycleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space.sm,
    paddingVertical: 5,
  },
  cycleChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  planTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 2,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'center',
    padding: Space.lg,
  },
  modalCard: {
    gap: Space.md,
  },
  closeBtn: {
    padding: 4,
  },
  modeTrack: {
    flexDirection: 'row',
    gap: Space.xs,
    padding: 4,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  modeOption: {
    flex: 1,
    borderRadius: Radius.md,
    paddingVertical: Space.xs,
    paddingHorizontal: Space.sm,
    alignItems: 'center',
  },
  modeOptionTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  modeOptionSub: {
    fontSize: 10,
  },
  quickActionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.xs,
  },
  quickActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  pickTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  pickMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    flexWrap: 'wrap',
  },
  pickBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  pickActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space.sm,
    paddingVertical: 6,
  },
});
