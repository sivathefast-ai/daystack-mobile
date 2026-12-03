import {
  Check,
  ChevronDown,
  Clock,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  createFitnessId,
  discardActiveWorkout,
  finishActiveWorkout,
  updateActiveWorkout,
} from '../storage/store';
import {
  SET_TYPE_META,
  type Exercise,
  type FitnessStoreData,
  type SetType,
  type WorkoutPRRecord,
  type WorkoutSession,
} from '../types/fitness';
import {
  computeWorkoutMetrics,
  formatDurationClock,
  formatPreviousSetSummary,
  formatVolume,
  getPreviousExerciseSets,
  isBodyweightLog,
} from '../utils/fitness';
import { DecimalNumberInput } from './DecimalNumberInput';
import { ExercisePickerModal } from './ExercisePickerModal';
import { WorkoutDateTimePicker } from './WorkoutDateTimePicker';

interface ActiveWorkoutModalProps {
  visible: boolean;
  data: FitnessStoreData;
  onFinishedResult?: (result: {
    savedSession: WorkoutSession;
    prs: WorkoutPRRecord[];
  }) => void;
  onClose: () => void;
}

const SET_TYPES: SetType[] = ['normal', 'warmup', 'drop', 'failure'];
const REST_PRESETS = [60, 90, 120, 180];

export function ActiveWorkoutModal({
  visible,
  data,
  onFinishedResult,
  onClose,
}: ActiveWorkoutModalProps) {
  const { theme } = useDaystackTheme();
  const active = data.activeWorkout;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [restRemaining, setRestRemaining] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [useCustomTime, setUseCustomTime] = useState(false);
  const [customCompletedIso, setCustomCompletedIso] = useState(() =>
    new Date().toISOString()
  );
  const [customDurationMin, setCustomDurationMin] = useState('45');

  useEffect(() => {
    if (!visible || !active) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
      setRestRemaining((r) => (r > 0 ? r - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [visible, active]);

  const exercisesMap = useMemo(
    () => new Map(data.exercises.map((e) => [e.id, e])),
    [data.exercises]
  );

  if (!active) return null;

  const elapsedSec = Math.max(
    0,
    Math.floor((nowMs - new Date(active.startedAt).getTime()) / 1000)
  );
  const metrics = computeWorkoutMetrics(active.exercises, exercisesMap);

  const handleAddExercise = (ex: Exercise) => {
    const prevSets = getPreviousExerciseSets(data.workouts, ex.id);
    const firstSet = prevSets[0];
    const isBwDefault =
      ex.trackingType === 'bodyweight_assisted' &&
      !(firstSet?.weight && firstSet.weight !== 0);
    updateActiveWorkout((cur) => ({
      ...cur,
      exercises: [
        ...cur.exercises,
        {
          id: createFitnessId('wex'),
          exerciseId: ex.id,
          order: cur.exercises.length,
          restSeconds: data.preferences.defaultRestSeconds,
          isBodyweight: isBwDefault || undefined,
          sets: [
            {
              id: createFitnessId('set'),
              type: 'normal',
              weight: isBwDefault ? undefined : firstSet?.weight,
              reps: firstSet?.reps,
              durationSec: firstSet?.durationSec,
              distance: firstSet?.distance,
              completed: false,
            },
          ],
        },
      ],
    }));
  };

  const toggleExerciseBodyweight = (exLogId: string, nextBw: boolean) => {
    updateActiveWorkout((cur) => ({
      ...cur,
      exercises: cur.exercises.map((ex) =>
        ex.id !== exLogId
          ? ex
          : {
              ...ex,
              isBodyweight: nextBw,
              sets: nextBw
                ? ex.sets.map((s) => ({ ...s, weight: undefined }))
                : ex.sets,
            }
      ),
    }));
  };

  const handleToggleSetCompleted = (
    exLogId: string,
    setId: string,
    restSec: number
  ) => {
    let becameCompleted = false;
    updateActiveWorkout((cur) => ({
      ...cur,
      exercises: cur.exercises.map((ex) => {
        if (ex.id !== exLogId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => {
            if (s.id !== setId) return s;
            becameCompleted = !s.completed;
            return { ...s, completed: !s.completed };
          }),
        };
      }),
    }));

    if (becameCompleted && data.preferences.autoStartRestTimer) {
      setRestRemaining(restSec || data.preferences.defaultRestSeconds);
    }
  };

  const updateSetField = (
    exLogId: string,
    setId: string,
    patch: Partial<{
      type: SetType;
      weight: number | undefined;
      reps: number | undefined;
      durationSec: number | undefined;
      distance: number | undefined;
      rpe: number | undefined;
    }>
  ) => {
    updateActiveWorkout((cur) => ({
      ...cur,
      exercises: cur.exercises.map((ex) =>
        ex.id === exLogId
          ? {
              ...ex,
              sets: ex.sets.map((s) =>
                s.id === setId ? { ...s, ...patch } : s
              ),
            }
          : ex
      ),
    }));
  };

  const addSetToExercise = (exLogId: string) => {
    updateActiveWorkout((cur) => ({
      ...cur,
      exercises: cur.exercises.map((ex) => {
        if (ex.id !== exLogId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: createFitnessId('set'),
              type: 'normal',
              weight: ex.isBodyweight ? undefined : last?.weight,
              reps: last?.reps,
              durationSec: last?.durationSec,
              distance: last?.distance,
              completed: false,
            },
          ],
        };
      }),
    }));
  };

  const handleFinish = () => {
    const completeAction = (updateBaseRoutine: boolean) => {
      const durMinNum = Number(customDurationMin);
      const res = finishActiveWorkout({
        updateBaseRoutine,
        completedAtIso: useCustomTime ? customCompletedIso : undefined,
        durationSecOverride:
          useCustomTime && Number.isFinite(durMinNum) && durMinNum > 0
            ? Math.round(durMinNum * 60)
            : undefined,
      });
      if (!res) return;
      setUseCustomTime(false);
      onFinishedResult?.(res);
      onClose();
    };

    if (metrics.completedSetsCount === 0) {
      confirmAction(
        'No Completed Sets',
        'Check off at least one set or discard this workout.',
        'Discard Workout',
        () => {
          discardActiveWorkout();
          onClose();
        }
      );
      return;
    }

    if (active.routineId && Platform.OS !== 'web') {
      Alert.alert('Finish Workout', 'Save this workout to history?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save & Update Routine',
          onPress: () => completeAction(true),
        },
        {
          text: 'Save Session Only',
          style: 'default',
          onPress: () => completeAction(false),
        },
      ]);
      return;
    }

    completeAction(false);
  };

  const handleDiscard = () => {
    confirmAction(
      'Discard Workout',
      'Discard this live workout? Logged sets will not be saved.',
      'Discard',
      () => {
        discardActiveWorkout();
        onClose();
      }
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.safe, { backgroundColor: theme.bgSecondary }]}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                backgroundColor: theme.bgPrimary,
                borderBottomColor: theme.borderSecondary,
              },
            ]}
          >
            <Pressable onPress={onClose} hitSlop={10}>
              <ChevronDown size={22} color={theme.textSecondary} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.headerTitle, { color: theme.textPrimary }]}
                numberOfLines={1}
              >
                {active.name}
              </Text>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                {formatDurationClock(elapsedSec)} ·{' '}
                {metrics.completedSetsCount} sets ·{' '}
                {formatVolume(
                  metrics.totalVolume,
                  data.preferences.weightUnit
                )}
              </Text>
            </View>
            <Button
              label="Finish"
              size="sm"
              hierarchy="primary"
              onPress={handleFinish}
            />
          </View>

          {/* Rest Timer Bar */}
          {restRemaining > 0 ? (
            <View
              style={[
                styles.restBar,
                {
                  backgroundColor: theme.utility.brand.bg,
                  borderBottomColor: theme.utility.brand.border,
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Clock size={15} color={theme.utility.brand.text} />
                <Text
                  style={[styles.restText, { color: theme.utility.brand.text }]}
                >
                  Rest: {formatDurationClock(restRemaining)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable
                  onPress={() => setRestRemaining((r) => Math.max(0, r - 15))}
                  style={[
                    styles.restChip,
                    { borderColor: theme.utility.brand.border },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.utility.brand.text }}>
                    -15s
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setRestRemaining((r) => r + 15)}
                  style={[
                    styles.restChip,
                    { borderColor: theme.utility.brand.border },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.utility.brand.text }}>
                    +15s
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setRestRemaining(0)}
                  style={[
                    styles.restChip,
                    { borderColor: theme.utility.brand.border },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.utility.brand.text }}>
                    Skip
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
          >
            {/* Workout Title Edit */}
            <TextInput
              value={active.name}
              onChangeText={(t) =>
                updateActiveWorkout((cur) => ({ ...cur, name: t }))
              }
              placeholder="Workout Name"
              placeholderTextColor={theme.textPlaceholder}
              style={[
                styles.workoutNameInput,
                {
                  backgroundColor: theme.bgPrimary,
                  borderColor: theme.borderSecondary,
                  color: theme.textPrimary,
                },
              ]}
            />

            {/* Session Timing Toggle (for logging morning sessions later cleanly) */}
            <View style={{ gap: Space.sm }}>
              <View style={styles.timingToggleRow}>
                <Pressable
                  onPress={() => setUseCustomTime(false)}
                  style={[
                    styles.timingPill,
                    {
                      backgroundColor: !useCustomTime
                        ? theme.utility.brand.bg
                        : theme.bgPrimary,
                      borderColor: !useCustomTime
                        ? theme.utility.brand.border
                        : theme.borderSecondary,
                    },
                  ]}
                >
                  <Clock
                    size={12}
                    color={
                      !useCustomTime
                        ? theme.utility.brand.text
                        : theme.textSecondary
                    }
                  />
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: !useCustomTime
                        ? theme.utility.brand.text
                        : theme.textSecondary,
                    }}
                  >
                    Live Timer (Now)
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!useCustomTime) {
                      setCustomCompletedIso(new Date().toISOString());
                    }
                    setUseCustomTime(true);
                  }}
                  style={[
                    styles.timingPill,
                    {
                      backgroundColor: useCustomTime
                        ? theme.utility.brand.bg
                        : theme.bgPrimary,
                      borderColor: useCustomTime
                        ? theme.utility.brand.border
                        : theme.borderSecondary,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: useCustomTime
                        ? theme.utility.brand.text
                        : theme.textSecondary,
                    }}
                  >
                    Set Custom Time (e.g. Morning)
                  </Text>
                </Pressable>
              </View>
              {useCustomTime ? (
                <WorkoutDateTimePicker
                  label="When Workout Finished (for Recovery)"
                  valueIso={customCompletedIso}
                  onChangeIso={setCustomCompletedIso}
                  durationMinutes={customDurationMin}
                  onChangeDurationMinutes={setCustomDurationMin}
                />
              ) : null}
            </View>

            {active.exercises.length === 0 ? (
              <Card style={styles.emptyCard} padding="lg">
                <Text style={[styles.exName, { color: theme.textPrimary }]}>
                  Empty Workout
                </Text>
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  Tap Add Exercise below to start logging sets, weight, and reps.
                </Text>
              </Card>
            ) : (
              active.exercises.map((exLog) => {
                const ex = exercisesMap.get(exLog.exerciseId);
                const trackingType = ex?.trackingType ?? 'weight_reps';
                const supportsBodyweight =
                  trackingType === 'weight_reps' ||
                  trackingType === 'bodyweight_assisted';
                const bwActive =
                  supportsBodyweight && isBodyweightLog(exLog, ex);
                const prevSets = getPreviousExerciseSets(
                  data.workouts,
                  exLog.exerciseId
                );

                return (
                  <Card key={exLog.id} style={styles.exCard}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.exName, { color: theme.textPrimary }]}
                        >
                          {ex?.name ?? 'Exercise'}
                        </Text>
                        <Pressable
                          onPress={() => {
                            const idx = REST_PRESETS.indexOf(exLog.restSeconds);
                            const nextRest =
                              REST_PRESETS[(idx + 1) % REST_PRESETS.length];
                            updateActiveWorkout((cur) => ({
                              ...cur,
                              exercises: cur.exercises.map((item) =>
                                item.id === exLog.id
                                  ? { ...item, restSeconds: nextRest }
                                  : item
                              ),
                            }));
                          }}
                        >
                          <Text
                            style={[
                              styles.tinyText,
                              { color: theme.fgBrandPrimary },
                            ]}
                          >
                            {ex?.primaryMuscle} · Rest {exLog.restSeconds}s (tap to cycle)
                          </Text>
                        </Pressable>
                      </View>
                      {supportsBodyweight ? (
                        <Pressable
                          onPress={() =>
                            toggleExerciseBodyweight(exLog.id, !bwActive)
                          }
                          style={[
                            styles.bwTogglePill,
                            {
                              backgroundColor: bwActive
                                ? theme.utility.brand.bg
                                : theme.bgSecondary,
                              borderColor: bwActive
                                ? theme.utility.brand.border
                                : theme.borderSecondary,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '700',
                              color: bwActive
                                ? theme.utility.brand.text
                                : theme.textSecondary,
                            }}
                          >
                            Bodyweight
                          </Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() =>
                          updateActiveWorkout((cur) => ({
                            ...cur,
                            exercises: cur.exercises.filter(
                              (e) => e.id !== exLog.id
                            ),
                          }))
                        }
                        hitSlop={8}
                      >
                        <Trash2 size={16} color={theme.textQuaternary} />
                      </Pressable>
                    </View>

                    {/* Sets Table */}
                    <View style={{ gap: 8 }}>
                      {exLog.sets.map((s, sIdx) => {
                        const typeMeta = SET_TYPE_META[s.type];
                        const prevText = formatPreviousSetSummary(
                          prevSets[sIdx],
                          trackingType,
                          data.preferences.weightUnit,
                          data.preferences.distanceUnit,
                          bwActive
                        );
                        return (
                          <View
                            key={s.id}
                            style={[
                              styles.setRow,
                              {
                                backgroundColor: s.completed
                                  ? theme.utility.success.bg
                                  : theme.bgSecondary,
                                borderColor: s.completed
                                  ? theme.utility.success.border
                                  : theme.borderSecondary,
                              },
                            ]}
                          >
                            <Pressable
                              onPress={() => {
                                const nextIdx =
                                  (SET_TYPES.indexOf(s.type) + 1) %
                                  SET_TYPES.length;
                                updateSetField(exLog.id, s.id, {
                                  type: SET_TYPES[nextIdx],
                                });
                              }}
                              style={[
                                styles.typePill,
                                {
                                  backgroundColor:
                                    theme.utility[typeMeta.badgeColor].bg,
                                  borderColor:
                                    theme.utility[typeMeta.badgeColor].border,
                                },
                              ]}
                            >
                              <Text
                                style={{
                                  fontSize: 11,
                                  fontWeight: '700',
                                  color:
                                    theme.utility[typeMeta.badgeColor].text,
                                }}
                              >
                                {s.type === 'normal' ? sIdx + 1 : typeMeta.code}
                              </Text>
                            </Pressable>

                            {trackingType === 'duration' ? (
                              <TextInput
                                keyboardType="number-pad"
                                placeholder="Sec"
                                placeholderTextColor={theme.textPlaceholder}
                                value={
                                  s.durationSec !== undefined
                                    ? String(s.durationSec)
                                    : ''
                                }
                                onChangeText={(v) =>
                                  updateSetField(exLog.id, s.id, {
                                    durationSec: v ? Number(v) || 0 : undefined,
                                  })
                                }
                                style={[
                                  styles.numInput,
                                  {
                                    backgroundColor: theme.bgPrimary,
                                    borderColor: theme.borderSecondary,
                                    color: theme.textPrimary,
                                  },
                                ]}
                              />
                            ) : trackingType === 'distance_time' ? (
                              <>
                                <DecimalNumberInput
                                  placeholder={data.preferences.distanceUnit}
                                  placeholderTextColor={theme.textPlaceholder}
                                  value={s.distance}
                                  onChangeValue={(distance) =>
                                    updateSetField(exLog.id, s.id, {
                                      distance,
                                    })
                                  }
                                  style={[
                                    styles.numInput,
                                    {
                                      backgroundColor: theme.bgPrimary,
                                      borderColor: theme.borderSecondary,
                                      color: theme.textPrimary,
                                    },
                                  ]}
                                />
                                <TextInput
                                  keyboardType="number-pad"
                                  placeholder="Sec"
                                  placeholderTextColor={theme.textPlaceholder}
                                  value={
                                    s.durationSec !== undefined
                                      ? String(s.durationSec)
                                      : ''
                                  }
                                  onChangeText={(v) =>
                                    updateSetField(exLog.id, s.id, {
                                      durationSec: v
                                        ? Number(v) || 0
                                        : undefined,
                                    })
                                  }
                                  style={[
                                    styles.numInput,
                                    {
                                      backgroundColor: theme.bgPrimary,
                                      borderColor: theme.borderSecondary,
                                      color: theme.textPrimary,
                                    },
                                  ]}
                                />
                              </>
                            ) : (
                              <>
                                {bwActive ? (
                                  <Pressable
                                    onPress={() =>
                                      toggleExerciseBodyweight(exLog.id, false)
                                    }
                                    style={[
                                      styles.bwSetPill,
                                      {
                                        backgroundColor: theme.utility.brand.bg,
                                        borderColor:
                                          theme.utility.brand.border,
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={{
                                        fontSize: 12,
                                        fontWeight: '700',
                                        color: theme.utility.brand.text,
                                      }}
                                    >
                                      BW
                                    </Text>
                                  </Pressable>
                                ) : (
                                  <DecimalNumberInput
                                    placeholder={data.preferences.weightUnit}
                                    placeholderTextColor={theme.textPlaceholder}
                                    value={s.weight}
                                    onChangeValue={(weight) =>
                                      updateSetField(exLog.id, s.id, {
                                        weight,
                                      })
                                    }
                                    style={[
                                      styles.numInput,
                                      {
                                        backgroundColor: theme.bgPrimary,
                                        borderColor: theme.borderSecondary,
                                        color: theme.textPrimary,
                                      },
                                    ]}
                                  />
                                )}
                                <TextInput
                                  keyboardType="number-pad"
                                  placeholder="Reps"
                                  placeholderTextColor={theme.textPlaceholder}
                                  value={
                                    s.reps !== undefined ? String(s.reps) : ''
                                  }
                                  onChangeText={(v) =>
                                    updateSetField(exLog.id, s.id, {
                                      reps: v ? Number(v) || 0 : undefined,
                                    })
                                  }
                                  style={[
                                    styles.numInput,
                                    {
                                      backgroundColor: theme.bgPrimary,
                                      borderColor: theme.borderSecondary,
                                      color: theme.textPrimary,
                                    },
                                  ]}
                                />
                                {data.preferences.showRpeColumn ? (
                                  <DecimalNumberInput
                                    placeholder="RPE"
                                    placeholderTextColor={theme.textPlaceholder}
                                    value={s.rpe}
                                    onChangeValue={(rpe) =>
                                      updateSetField(exLog.id, s.id, {
                                        rpe,
                                      })
                                    }
                                    style={[
                                      styles.rpeInput,
                                      {
                                        backgroundColor: theme.bgPrimary,
                                        borderColor: theme.borderSecondary,
                                        color: theme.textPrimary,
                                      },
                                    ]}
                                  />
                                ) : null}
                              </>
                            )}

                            <Text
                              style={[
                                styles.prevText,
                                { color: theme.textQuaternary },
                              ]}
                              numberOfLines={1}
                            >
                              {prevText}
                            </Text>

                            <Pressable
                              onPress={() =>
                                handleToggleSetCompleted(
                                  exLog.id,
                                  s.id,
                                  exLog.restSeconds
                                )
                              }
                              style={[
                                styles.doneBtn,
                                {
                                  backgroundColor: s.completed
                                    ? theme.bgSuccessSolid
                                    : theme.bgPrimary,
                                  borderColor: s.completed
                                    ? theme.bgSuccessSolid
                                    : theme.borderPrimary,
                                },
                              ]}
                            >
                              <Check
                                size={14}
                                color={
                                  s.completed ? Palette.white : theme.textTertiary
                                }
                              />
                            </Pressable>

                            <Pressable
                              onPress={() =>
                                updateActiveWorkout((cur) => ({
                                  ...cur,
                                  exercises: cur.exercises.map((e) =>
                                    e.id === exLog.id
                                      ? {
                                          ...e,
                                          sets: e.sets.filter(
                                            (item) => item.id !== s.id
                                          ),
                                        }
                                      : e
                                  ),
                                }))
                              }
                              hitSlop={6}
                            >
                              <X size={14} color={theme.textQuaternary} />
                            </Pressable>
                          </View>
                        );
                      })}
                    </View>

                    <Button
                      label="Add Set"
                      size="sm"
                      hierarchy="secondary-gray"
                      onPress={() => addSetToExercise(exLog.id)}
                      iconLeading={
                        <Plus size={13} color={theme.textSecondary} />
                      }
                    />
                  </Card>
                );
              })
            )}

            <Button
              label="Add Exercise"
              hierarchy="secondary-color"
              onPress={() => setPickerOpen(true)}
              iconLeading={
                <Plus size={15} color={theme.utility.brand.text} />
              }
            />

            <Button
              label="Discard Workout"
              hierarchy="destructive"
              onPress={handleDiscard}
            />
          </ScrollView>
        </KeyboardAvoidingView>

        <ExercisePickerModal
          visible={pickerOpen}
          exercises={data.exercises}
          onSelect={handleAddExercise}
          onClose={() => setPickerOpen(false)}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  tinyText: {
    fontSize: 12,
  },
  restBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.lg,
    paddingVertical: Space.sm,
    borderBottomWidth: 1,
  },
  restText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  restChip: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  body: {
    padding: Space.lg,
    gap: Space.lg,
    paddingBottom: Space['4xl'],
  },
  workoutNameInput: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
    fontSize: 16,
    fontWeight: '700',
  },
  timingToggleRow: {
    flexDirection: 'row',
    gap: Space.xs,
    flexWrap: 'wrap',
  },
  timingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
  },
  emptyCard: {
    gap: 6,
  },
  exCard: {
    gap: Space.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  exName: {
    fontSize: 15,
    fontWeight: '700',
  },
  bwTogglePill: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  bwSetPill: {
    width: 58,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: 8,
  },
  typePill: {
    width: 28,
    height: 30,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numInput: {
    width: 58,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 6,
    paddingVertical: 6,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  rpeInput: {
    width: 44,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 4,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  prevText: {
    flex: 1,
    fontSize: 11,
    textAlign: 'right',
  },
  doneBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
