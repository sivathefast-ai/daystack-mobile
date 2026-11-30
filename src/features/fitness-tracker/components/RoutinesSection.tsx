import { Copy, Pencil, Play, Plus, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  duplicateRoutine,
  setSplitScheduleMode,
  startWorkoutFromRoutine,
  updateWeeklySplitDay,
} from '../storage/store';
import {
  DAY_OF_WEEK_LABELS,
  type DayOfWeekKey,
  type FitnessStoreData,
  type WorkoutRoutine,
} from '../types/fitness';

interface RoutinesSectionProps {
  data: FitnessStoreData;
  onAddRoutine: () => void;
  onEditRoutine: (routine: WorkoutRoutine) => void;
  onWorkoutStarted: () => void;
}

const ORDERED_DAYS: DayOfWeekKey[] = [1, 2, 3, 4, 5, 6, 0];

export function RoutinesSection({
  data,
  onAddRoutine,
  onEditRoutine,
  onWorkoutStarted,
}: RoutinesSectionProps) {
  const { theme } = useDaystackTheme();
  const [splitDayPicker, setSplitDayPicker] = useState<DayOfWeekKey | null>(
    null
  );

  const exerciseMap = useMemo(
    () => Object.fromEntries(data.exercises.map((e) => [e.id, e])),
    [data.exercises]
  );

  const routineMap = useMemo(
    () => Object.fromEntries(data.routines.map((r) => [r.id, r])),
    [data.routines]
  );

  return (
    <View style={styles.root}>
      {/* Routines List */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: theme.textPrimary }]}>
            Workout Routines ({data.routines.length})
          </Text>
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Tap Start to load sets from your previous session
          </Text>
        </View>
        <Button
          label="New Routine"
          size="sm"
          hierarchy="primary"
          onPress={onAddRoutine}
          iconLeading={<Plus size={14} color={Palette.white} />}
        />
      </View>

      <View style={{ gap: Space.md }}>
        {data.routines.map((routine) => {
          const totalSets = routine.exercises.reduce(
            (sum, ex) => sum + ex.sets.length,
            0
          );
          const previewNames = routine.exercises
            .slice(0, 3)
            .map((re) => exerciseMap[re.exerciseId]?.name ?? 'Exercise')
            .join(', ');

          return (
            <Card key={routine.id} style={styles.routineCard}>
              <View style={styles.topRow}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Badge label={routine.folder} color={routine.color} size="sm" />
                  <Text
                    style={[styles.routineTitle, { color: theme.textPrimary }]}
                  >
                    {routine.name}
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {routine.exercises.length} exercises · {totalSets} sets
                  </Text>
                </View>
              </View>

              {previewNames ? (
                <Text
                  style={[styles.previewText, { color: theme.textSecondary }]}
                  numberOfLines={2}
                >
                  {previewNames}
                  {routine.exercises.length > 3
                    ? ` +${routine.exercises.length - 3} more`
                    : ''}
                </Text>
              ) : null}

              <View style={styles.actionsRow}>
                <Button
                  label="Start Workout"
                  size="sm"
                  hierarchy="primary"
                  onPress={() => {
                    startWorkoutFromRoutine(routine.id);
                    onWorkoutStarted();
                  }}
                  iconLeading={<Play size={13} color={Palette.white} />}
                  style={{ flex: 1 }}
                />
                <Pressable
                  onPress={() => onEditRoutine(routine)}
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                  accessibilityLabel="Edit routine"
                >
                  <Pencil size={15} color={theme.textSecondary} />
                </Pressable>
                <Pressable
                  onPress={() => duplicateRoutine(routine.id)}
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                  accessibilityLabel="Duplicate routine"
                >
                  <Copy size={15} color={theme.textSecondary} />
                </Pressable>
              </View>
            </Card>
          );
        })}
      </View>

      {/* Weekly Split */}
      <Card style={styles.routineCard}>
        <Text style={[styles.heading, { color: theme.textPrimary }]}>
          Weekly Split Planner
        </Text>
        <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
          Tap any slot to assign a routine or rest day. Switch between Rolling Cycle (adapts when you miss or swap a day) and Fixed Weekdays.
        </Text>
        <View
          style={[
            styles.modeTrack,
            {
              backgroundColor: theme.bgSecondary,
              borderColor: theme.borderSecondary,
            },
          ]}
        >
          {(['rolling', 'fixed'] as const).map((modeOption) => {
            const active =
              (data.preferences.splitMode ?? 'rolling') === modeOption;
            return (
              <Pressable
                key={modeOption}
                onPress={() => setSplitScheduleMode(modeOption)}
                style={[
                  styles.modeBtn,
                  active && {
                    backgroundColor: theme.bgPrimary,
                    borderColor: theme.borderPrimary,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeBtnText,
                    {
                      color: active ? theme.textPrimary : theme.textTertiary,
                    },
                  ]}
                >
                  {modeOption === 'rolling'
                    ? 'Rolling Cycle'
                    : 'Fixed Weekdays'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={{ gap: Space.xs }}>
          {ORDERED_DAYS.map((dayKey) => {
            const entry = data.weeklySplit.find((d) => d.day === dayKey);
            const routine = entry?.routineId
              ? routineMap[entry.routineId]
              : null;
            return (
              <Pressable
                key={dayKey}
                onPress={() => setSplitDayPicker(dayKey)}
                style={[
                  styles.splitRow,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Text style={[styles.dayLabel, { color: theme.textPrimary }]}>
                  {DAY_OF_WEEK_LABELS[dayKey].short}
                </Text>
                <Text
                  style={[
                    styles.splitValue,
                    {
                      color: routine ? theme.textPrimary : theme.textTertiary,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {routine ? routine.name : entry?.label ?? 'Rest Day'}
                </Text>
                {routine ? (
                  <Badge label="Train" color={routine.color} size="sm" />
                ) : (
                  <Badge label="Rest" color="gray" size="sm" />
                )}
              </Pressable>
            );
          })}
        </View>
      </Card>

      {/* Assign Split Day Modal */}
      <Modal
        visible={splitDayPicker !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSplitDayPicker(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSplitDayPicker(null)}
          />
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.topRow}>
              <Text style={[styles.heading, { color: theme.textPrimary }]}>
                {splitDayPicker !== null
                  ? `Assign ${DAY_OF_WEEK_LABELS[splitDayPicker].full}`
                  : ''}
              </Text>
              <Pressable onPress={() => setSplitDayPicker(null)}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 320 }}>
              <View style={{ gap: Space.sm }}>
                <Pressable
                  onPress={() => {
                    if (splitDayPicker === null) return;
                    updateWeeklySplitDay(splitDayPicker, null, 'Rest Day');
                    setSplitDayPicker(null);
                  }}
                  style={[
                    styles.splitRow,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <Text style={[styles.splitValue, { color: theme.textPrimary }]}>
                    Rest / Recovery Day
                  </Text>
                </Pressable>
                {data.routines.map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => {
                      if (splitDayPicker === null) return;
                      updateWeeklySplitDay(splitDayPicker, r.id);
                      setSplitDayPicker(null);
                    }}
                    style={[
                      styles.splitRow,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.splitValue, { color: theme.textPrimary }]}
                    >
                      {r.name}
                    </Text>
                  </Pressable>
                ))}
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
    gap: Space.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },
  heading: {
    fontSize: 16,
    fontWeight: '700',
  },
  tinyText: {
    fontSize: 12,
  },
  routineCard: {
    gap: Space.md,
  },
  routineTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  previewText: {
    fontSize: 12,
    lineHeight: 17,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  dayLabel: {
    width: 36,
    fontSize: 13,
    fontWeight: '700',
  },
  splitValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'center',
    padding: Space.xl,
  },
  modalBox: {
    gap: Space.md,
  },
  modeTrack: {
    flexDirection: 'row',
    gap: Space.xs,
    padding: 4,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
