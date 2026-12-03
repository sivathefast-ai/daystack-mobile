import { BookmarkPlus, Pencil, Play, Plus, Trash2, Trophy, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { confirmAction } from '@/lib/confirm';
import { formatLocalDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  createFitnessId,
  deleteWorkoutSession,
  saveWorkoutAsRoutine,
  startWorkoutFromPastSession,
  updateWorkoutSession,
} from '../storage/store';
import {
  SET_TYPE_META,
  type DistanceUnit,
  type Exercise,
  type LoggedSet,
  type SetType,
  type WeightUnit,
  type WorkoutExerciseLog,
  type WorkoutSession,
} from '../types/fitness';
import {
  formatDurationVerbose,
  formatPrValueWithUnit,
  formatPreviousSetSummary,
  formatVolume,
  isBodyweightLog,
  PR_KIND_LABELS,
  toLocalDateKey,
} from '../utils/fitness';
import { DecimalNumberInput } from './DecimalNumberInput';
import { ExercisePickerModal } from './ExercisePickerModal';
import { WorkoutDateTimePicker } from './WorkoutDateTimePicker';

const SET_TYPE_CYCLE: SetType[] = ['normal', 'warmup', 'drop', 'failure'];

function buildDefaultSetsForTracking(
  trackingType: Exercise['trackingType']
): LoggedSet[] {
  return [0, 1, 2].map(() => ({
    id: createFitnessId('set'),
    type: 'normal',
    ...(trackingType === 'duration'
      ? { durationSec: 45 }
      : trackingType === 'distance_time'
        ? { distance: 1, durationSec: 300 }
        : { reps: 10 }),
    completed: true,
  }));
}

function adaptSetForTracking(
  set: LoggedSet,
  trackingType: Exercise['trackingType']
): LoggedSet {
  if (trackingType === 'duration') {
    return {
      ...set,
      durationSec: set.durationSec ?? 45,
      weight: undefined,
      reps: undefined,
      distance: undefined,
    };
  }
  if (trackingType === 'distance_time') {
    return {
      ...set,
      distance: set.distance ?? 1,
      durationSec: set.durationSec ?? 300,
      weight: undefined,
      reps: undefined,
    };
  }
  return {
    ...set,
    weight: set.weight,
    reps: set.reps ?? 10,
    durationSec: undefined,
    distance: undefined,
  };
}

interface WorkoutDetailModalProps {
  visible: boolean;
  workout: WorkoutSession | null;
  exercises: Exercise[];
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  onRepeatStarted: () => void;
  onSavedAsRoutine?: (routineName: string) => void;
  onClose: () => void;
}

export function WorkoutDetailModal({
  visible,
  workout,
  exercises,
  weightUnit,
  distanceUnit,
  onRepeatStarted,
  onSavedAsRoutine,
  onClose,
}: WorkoutDetailModalProps) {
  const { theme } = useDaystackTheme();
  const [editingInfo, setEditingInfo] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftCompletedIso, setDraftCompletedIso] = useState('');
  const [draftDurationMin, setDraftDurationMin] = useState('45');
  const [draftExercises, setDraftExercises] = useState<WorkoutExerciseLog[]>([]);
  const [pickerTarget, setPickerTarget] = useState<
    'add' | { swapExLogId: string } | null
  >(null);

  if (!workout) return null;

  const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));

  const handleClose = () => {
    setEditingInfo(false);
    setPickerTarget(null);
    onClose();
  };

  const startEditing = () => {
    setDraftName(workout.name);
    setDraftNotes(workout.notes ?? '');
    setDraftCompletedIso(workout.completedAt ?? workout.startedAt);
    setDraftDurationMin(
      String(Math.max(1, Math.round((workout.durationSec || 2700) / 60)))
    );
    setDraftExercises(
      workout.exercises.map((ex) => ({
        ...ex,
        sets: ex.sets.map((s) => ({ ...s })),
      }))
    );
    setEditingInfo(true);
  };

  const updateDraftSet = (
    exLogId: string,
    setId: string,
    patch: Partial<
      Pick<LoggedSet, 'type' | 'weight' | 'reps' | 'durationSec' | 'distance'>
    >
  ) => {
    setDraftExercises((prev) =>
      prev.map((ex) =>
        ex.id !== exLogId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
            }
      )
    );
  };

  const cycleDraftSetType = (
    exLogId: string,
    setId: string,
    current: SetType
  ) => {
    const nextIdx = (SET_TYPE_CYCLE.indexOf(current) + 1) % SET_TYPE_CYCLE.length;
    updateDraftSet(exLogId, setId, { type: SET_TYPE_CYCLE[nextIdx] });
  };

  const addDraftSet = (
    exLogId: string,
    trackingType: Exercise['trackingType']
  ) => {
    setDraftExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exLogId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        const nextSet: LoggedSet = {
          id: createFitnessId('set'),
          type: 'normal',
          ...(trackingType === 'duration'
            ? { durationSec: last?.durationSec ?? 45 }
            : trackingType === 'distance_time'
              ? {
                  distance: last?.distance ?? 1,
                  durationSec: last?.durationSec ?? 300,
                }
              : {
                  weight: ex.isBodyweight ? undefined : last?.weight,
                  reps: last?.reps ?? 10,
                }),
          completed: true,
        };
        return { ...ex, sets: [...ex.sets, nextSet] };
      })
    );
  };

  const toggleDraftBodyweight = (exLogId: string, nextBw: boolean) => {
    setDraftExercises((prev) =>
      prev.map((ex) =>
        ex.id !== exLogId
          ? ex
          : {
              ...ex,
              isBodyweight: nextBw,
              sets: nextBw
                ? ex.sets.map((s) => ({ ...s, weight: undefined }))
                : ex.sets,
            }
      )
    );
  };

  const removeDraftSet = (exLogId: string, setId: string) => {
    setDraftExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exLogId || ex.sets.length <= 1) return ex;
        return { ...ex, sets: ex.sets.filter((s) => s.id !== setId) };
      })
    );
  };

  const removeDraftExercise = (exLogId: string) => {
    setDraftExercises((prev) => prev.filter((ex) => ex.id !== exLogId));
  };

  const handlePickerSelect = (selectedEx: Exercise) => {
    if (pickerTarget === 'add') {
      const isBw = selectedEx.trackingType === 'bodyweight_assisted';
      setDraftExercises((prev) => [
        ...prev,
        {
          id: createFitnessId('exlog'),
          exerciseId: selectedEx.id,
          order: prev.length,
          restSeconds: 90,
          isBodyweight: isBw || undefined,
          sets: buildDefaultSetsForTracking(selectedEx.trackingType),
        },
      ]);
    } else if (pickerTarget && typeof pickerTarget === 'object') {
      const targetId = pickerTarget.swapExLogId;
      const supportsBw =
        selectedEx.trackingType === 'weight_reps' ||
        selectedEx.trackingType === 'bodyweight_assisted';
      setDraftExercises((prev) =>
        prev.map((ex) => {
          if (ex.id !== targetId) return ex;
          const nextBw = supportsBw
            ? ex.isBodyweight ??
              (selectedEx.trackingType === 'bodyweight_assisted'
                ? true
                : undefined)
            : undefined;
          return {
            ...ex,
            exerciseId: selectedEx.id,
            isBodyweight: nextBw,
            sets: ex.sets.map((s) => {
              const adapted = adaptSetForTracking(s, selectedEx.trackingType);
              return nextBw ? { ...adapted, weight: undefined } : adapted;
            }),
          };
        })
      );
    }
    setPickerTarget(null);
  };

  const saveEditInfo = () => {
    const durMin = Math.max(1, Number(draftDurationMin) || 45);
    const durSec = Math.round(durMin * 60);
    const compMs = new Date(draftCompletedIso).getTime();
    const resolvedCompletedAt = Number.isFinite(compMs)
      ? new Date(compMs).toISOString()
      : workout.completedAt ?? workout.startedAt;
    const resolvedStartedAt = new Date(
      new Date(resolvedCompletedAt).getTime() - durSec * 1000
    ).toISOString();

    const normalizedExercises = draftExercises
      .filter((ex) => ex.sets.length > 0)
      .map((ex, idx) => ({
        ...ex,
        order: idx,
        sets: ex.sets.map((s) => ({ ...s, completed: true })),
      }));

    updateWorkoutSession(workout.id, (cur) => ({
      ...cur,
      name: draftName.trim() || cur.name,
      notes: draftNotes.trim() || undefined,
      startedAt: resolvedStartedAt,
      completedAt: resolvedCompletedAt,
      durationSec: durSec,
      exercises: normalizedExercises,
    }));
    setEditingInfo(false);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.bgPrimary,
              borderTopColor: theme.borderSecondary,
            },
          ]}
        >
          <View
            style={[styles.header, { borderBottomColor: theme.borderSecondary }]}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.title, { color: theme.textPrimary }]}
                numberOfLines={1}
              >
                {workout.name}
              </Text>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                {formatLocalDate(
                  toLocalDateKey(workout.completedAt ?? workout.startedAt)
                )}{' '}
                ·{' '}
                {new Date(
                  workout.completedAt ?? workout.startedAt
                ).toLocaleTimeString('en-US', {
                  hour: 'numeric',
                  minute: '2-digit',
                })}{' '}
                · {formatDurationVerbose(workout.durationSec)}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable onPress={startEditing} hitSlop={8}>
                <Pencil size={17} color={theme.textTertiary} />
              </Pressable>
              <Pressable onPress={handleClose} hitSlop={10}>
                <X size={20} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {editingInfo ? (
              <View
                style={[
                  styles.exCard,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Input
                  label="Workout Title"
                  value={draftName}
                  onChangeText={setDraftName}
                />
                <Input
                  label="Session Notes"
                  placeholder="How did the session feel?"
                  value={draftNotes}
                  onChangeText={setDraftNotes}
                />
                <WorkoutDateTimePicker
                  label="Session Date & Time"
                  valueIso={draftCompletedIso}
                  onChangeIso={setDraftCompletedIso}
                  durationMinutes={draftDurationMin}
                  onChangeDurationMinutes={setDraftDurationMin}
                />
                <Text
                  style={[styles.tinyText, { color: theme.textSecondary, fontWeight: '700' }]}
                >
                  Edit Exercises & Sets
                </Text>
                {draftExercises.length === 0 ? (
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    No exercises yet. Tap Add Exercise below.
                  </Text>
                ) : (
                  draftExercises.map((exLog) => {
                    const ex = exMap[exLog.exerciseId];
                    const tType = ex?.trackingType ?? 'weight_reps';
                    const supportsBodyweight =
                      tType === 'weight_reps' || tType === 'bodyweight_assisted';
                    const bwActive =
                      supportsBodyweight && isBodyweightLog(exLog, ex);
                    return (
                      <View
                        key={exLog.id}
                        style={[
                          styles.editExBlock,
                          { borderColor: theme.borderSecondary },
                        ]}
                      >
                        <View style={styles.editExHeader}>
                          <Text
                            style={[
                              styles.tinyText,
                              { color: theme.textPrimary, fontWeight: '700', flex: 1 },
                            ]}
                            numberOfLines={1}
                          >
                            {ex?.name ?? exLog.exerciseId}
                          </Text>
                          {supportsBodyweight ? (
                            <Pressable
                              onPress={() =>
                                toggleDraftBodyweight(exLog.id, !bwActive)
                              }
                              hitSlop={6}
                              style={[
                                styles.smallPillBtn,
                                {
                                  backgroundColor: bwActive
                                    ? theme.utility.brand.bg
                                    : theme.bgPrimary,
                                  borderColor: bwActive
                                    ? theme.utility.brand.border
                                    : theme.borderSecondary,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.tinyText,
                                  {
                                    color: bwActive
                                      ? theme.utility.brand.text
                                      : theme.textSecondary,
                                    fontWeight: '700',
                                  },
                                ]}
                              >
                                BW
                              </Text>
                            </Pressable>
                          ) : null}
                          <Pressable
                            onPress={() => setPickerTarget({ swapExLogId: exLog.id })}
                            hitSlop={6}
                            style={[
                              styles.smallPillBtn,
                              {
                                backgroundColor: theme.bgPrimary,
                                borderColor: theme.borderSecondary,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.tinyText,
                                { color: Palette.brand[500], fontWeight: '700' },
                              ]}
                            >
                              Swap
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => removeDraftExercise(exLog.id)}
                            hitSlop={6}
                            style={[
                              styles.smallPillBtn,
                              {
                                backgroundColor: theme.bgPrimary,
                                borderColor: theme.borderSecondary,
                              },
                            ]}
                          >
                            <Trash2 size={12} color={theme.utility.error.text} />
                          </Pressable>
                        </View>
                        {exLog.sets.map((s, sIdx) => {
                          const setMeta = SET_TYPE_META[s.type];
                          const typeLabel =
                            s.type === 'normal'
                              ? `S${sIdx + 1}`
                              : `${setMeta.code}${sIdx + 1}`;
                          return (
                            <View key={s.id} style={styles.editSetRow}>
                              <Pressable
                                onPress={() =>
                                  cycleDraftSetType(exLog.id, s.id, s.type)
                                }
                                hitSlop={4}
                                style={[
                                  styles.setTypeBtn,
                                  {
                                    backgroundColor: theme.bgPrimary,
                                    borderColor: theme.borderSecondary,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.tinyText,
                                    {
                                      color:
                                        s.type === 'normal'
                                          ? theme.textTertiary
                                          : Palette.brand[500],
                                      fontWeight: '700',
                                    },
                                  ]}
                                >
                                  {typeLabel}
                                </Text>
                              </Pressable>
                              {tType === 'duration' ? (
                                <>
                                  <DecimalNumberInput
                                    placeholder="sec"
                                    placeholderTextColor={theme.textPlaceholder}
                                    value={s.durationSec}
                                    onChangeValue={(durationSec) =>
                                      updateDraftSet(exLog.id, s.id, { durationSec })
                                    }
                                    style={[
                                      styles.editNumInput,
                                      {
                                        backgroundColor: theme.bgPrimary,
                                        borderColor: theme.borderSecondary,
                                        color: theme.textPrimary,
                                      },
                                    ]}
                                  />
                                  <Text
                                    style={[styles.tinyText, { color: theme.textTertiary }]}
                                  >
                                    sec
                                  </Text>
                                </>
                              ) : tType === 'distance_time' ? (
                                <>
                                  <DecimalNumberInput
                                    placeholder={distanceUnit}
                                    placeholderTextColor={theme.textPlaceholder}
                                    value={s.distance}
                                    onChangeValue={(distance) =>
                                      updateDraftSet(exLog.id, s.id, { distance })
                                    }
                                    style={[
                                      styles.editNumInput,
                                      {
                                        backgroundColor: theme.bgPrimary,
                                        borderColor: theme.borderSecondary,
                                        color: theme.textPrimary,
                                      },
                                    ]}
                                  />
                                  <Text
                                    style={[styles.tinyText, { color: theme.textTertiary }]}
                                  >
                                    {distanceUnit} ·
                                  </Text>
                                  <DecimalNumberInput
                                    placeholder="sec"
                                    placeholderTextColor={theme.textPlaceholder}
                                    value={s.durationSec}
                                    onChangeValue={(durationSec) =>
                                      updateDraftSet(exLog.id, s.id, { durationSec })
                                    }
                                    style={[
                                      styles.editNumInput,
                                      {
                                        backgroundColor: theme.bgPrimary,
                                        borderColor: theme.borderSecondary,
                                        color: theme.textPrimary,
                                      },
                                    ]}
                                  />
                                  <Text
                                    style={[styles.tinyText, { color: theme.textTertiary }]}
                                  >
                                    sec
                                  </Text>
                                </>
                              ) : (
                                <>
                                  {bwActive ? (
                                    <Pressable
                                      onPress={() =>
                                        toggleDraftBodyweight(exLog.id, false)
                                      }
                                      style={[
                                        styles.smallPillBtn,
                                        {
                                          height: 32,
                                          minWidth: 52,
                                          backgroundColor:
                                            theme.utility.brand.bg,
                                          borderColor:
                                            theme.utility.brand.border,
                                        },
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.tinyText,
                                          {
                                            color: theme.utility.brand.text,
                                            fontWeight: '700',
                                          },
                                        ]}
                                      >
                                        BW
                                      </Text>
                                    </Pressable>
                                  ) : (
                                    <>
                                      <DecimalNumberInput
                                        placeholder={weightUnit}
                                        placeholderTextColor={
                                          theme.textPlaceholder
                                        }
                                        value={s.weight}
                                        onChangeValue={(weight) =>
                                          updateDraftSet(exLog.id, s.id, {
                                            weight,
                                          })
                                        }
                                        style={[
                                          styles.editNumInput,
                                          {
                                            backgroundColor: theme.bgPrimary,
                                            borderColor: theme.borderSecondary,
                                            color: theme.textPrimary,
                                          },
                                        ]}
                                      />
                                      <Text
                                        style={[
                                          styles.tinyText,
                                          { color: theme.textTertiary },
                                        ]}
                                      >
                                        {weightUnit} ×
                                      </Text>
                                    </>
                                  )}
                                  <TextInput
                                    keyboardType="number-pad"
                                    placeholder="reps"
                                    placeholderTextColor={theme.textPlaceholder}
                                    value={s.reps !== undefined ? String(s.reps) : ''}
                                    onChangeText={(v) =>
                                      updateDraftSet(exLog.id, s.id, {
                                        reps: v ? Number(v) : undefined,
                                      })
                                    }
                                    style={[
                                      styles.editNumInput,
                                      {
                                        backgroundColor: theme.bgPrimary,
                                        borderColor: theme.borderSecondary,
                                        color: theme.textPrimary,
                                      },
                                    ]}
                                  />
                                  <Text
                                    style={[styles.tinyText, { color: theme.textTertiary }]}
                                  >
                                    reps
                                  </Text>
                                </>
                              )}
                              <View style={{ flex: 1 }} />
                              <Pressable
                                onPress={() => removeDraftSet(exLog.id, s.id)}
                                disabled={exLog.sets.length <= 1}
                                hitSlop={6}
                                style={{
                                  opacity: exLog.sets.length <= 1 ? 0.3 : 1,
                                  padding: 4,
                                }}
                              >
                                <X size={13} color={theme.textTertiary} />
                              </Pressable>
                            </View>
                          );
                        })}
                        <Pressable
                          onPress={() => addDraftSet(exLog.id, tType)}
                          style={[
                            styles.addSetBtn,
                            { borderColor: theme.borderSecondary },
                          ]}
                        >
                          <Plus size={12} color={Palette.brand[500]} />
                          <Text
                            style={[
                              styles.tinyText,
                              { color: Palette.brand[500], fontWeight: '700' },
                            ]}
                          >
                            Add Set
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })
                )}
                <Button
                  label="Add Exercise"
                  size="sm"
                  hierarchy="secondary-color"
                  iconLeading={<Plus size={14} color={Palette.brand[500]} />}
                  onPress={() => setPickerTarget('add')}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    label="Cancel"
                    size="sm"
                    hierarchy="secondary-gray"
                    onPress={() => {
                      setEditingInfo(false);
                      setPickerTarget(null);
                    }}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Save Info"
                    size="sm"
                    hierarchy="primary"
                    onPress={saveEditInfo}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            ) : workout.notes ? (
              <Text style={[styles.tinyText, { color: theme.textSecondary }]}>
                {workout.notes}
              </Text>
            ) : null}
            <View style={styles.metricsRow}>
              <View
                style={[
                  styles.metricBox,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  Volume
                </Text>
                <Text
                  style={[styles.metricValue, { color: theme.textPrimary }]}
                >
                  {formatVolume(workout.totalVolume, weightUnit)}
                </Text>
              </View>
              <View
                style={[
                  styles.metricBox,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  Sets
                </Text>
                <Text
                  style={[styles.metricValue, { color: theme.textPrimary }]}
                >
                  {workout.completedSetsCount}
                </Text>
              </View>
              <View
                style={[
                  styles.metricBox,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  PRs
                </Text>
                <Text
                  style={[
                    styles.metricValue,
                    { color: theme.utility.warning.text },
                  ]}
                >
                  {workout.prsAchieved.length}
                </Text>
              </View>
            </View>

            {workout.prsAchieved.length > 0 ? (
              <View
                style={[
                  styles.prBox,
                  {
                    backgroundColor: theme.utility.warning.bg,
                    borderColor: theme.utility.warning.border,
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Trophy size={15} color={theme.utility.warning.text} />
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: theme.utility.warning.text,
                    }}
                  >
                    Personal Records
                  </Text>
                </View>
                {workout.prsAchieved.map((pr) => (
                  <Text
                    key={pr.id}
                    style={[
                      styles.tinyText,
                      { color: theme.utility.warning.text },
                    ]}
                  >
                    {pr.exerciseName} · {PR_KIND_LABELS[pr.kind]}:{' '}
                    {formatPrValueWithUnit(pr.value, pr.kind, pr.unitLabel)}
                    {pr.previousBest
                      ? ` (prev ${formatPrValueWithUnit(
                          pr.previousBest,
                          pr.kind,
                          pr.unitLabel
                        )})`
                      : ''}
                  </Text>
                ))}
              </View>
            ) : null}

            <View style={{ gap: Space.sm }}>
              {workout.exercises.map((exLog) => {
                const ex = exMap[exLog.exerciseId];
                const trackingType = ex?.trackingType ?? 'weight_reps';
                const bwActive = isBodyweightLog(exLog, ex);
                return (
                  <View
                    key={exLog.id}
                    style={[
                      styles.exCard,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.exTitle, { color: theme.textPrimary }]}
                    >
                      {ex?.name ?? exLog.exerciseId}
                    </Text>
                    <View style={styles.setWrap}>
                      {exLog.sets.map((s, idx) => (
                        <Badge
                          key={s.id}
                          label={`${idx + 1}: ${formatPreviousSetSummary(
                            s,
                            trackingType,
                            weightUnit,
                            distanceUnit,
                            bwActive
                          )}`}
                          color={SET_TYPE_META[s.type].badgeColor}
                          size="sm"
                        />
                      ))}
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          <View
            style={[styles.footer, { borderTopColor: theme.borderSecondary }]}
          >
            <Button
              label="Delete"
              hierarchy="destructive"
              onPress={() =>
                confirmAction(
                  'Delete Workout',
                  `Delete "${workout.name}" from history?`,
                  'Delete',
                  () => {
                    deleteWorkoutSession(workout.id);
                    onClose();
                  }
                )
              }
              iconLeading={
                <Trash2 size={15} color={theme.utility.error.text} />
              }
            />
            <Button
              label="Routine"
              hierarchy="secondary-gray"
              onPress={() => {
                const created = saveWorkoutAsRoutine(workout.id);
                if (created) {
                  onSavedAsRoutine?.(created.name);
                  onClose();
                }
              }}
              iconLeading={
                <BookmarkPlus size={14} color={theme.textSecondary} />
              }
            />
            <Button
              label="Repeat"
              hierarchy="primary"
              onPress={() => {
                startWorkoutFromPastSession(workout.id);
                onClose();
                onRepeatStarted();
              }}
              iconLeading={<Play size={14} color={Palette.white} />}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
      <ExercisePickerModal
        visible={Boolean(pickerTarget)}
        exercises={exercises}
        onSelect={handlePickerSelect}
        onClose={() => setPickerTarget(null)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    borderTopWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  tinyText: {
    fontSize: 12,
  },
  body: {
    padding: Space.xl,
    gap: Space.lg,
    paddingBottom: Space['3xl'],
  },
  metricsRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  metricBox: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 2,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  prBox: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 4,
  },
  exCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 8,
  },
  exTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  setWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  editExBlock: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 6,
  },
  editExHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallPillBtn: {
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setTypeBtn: {
    width: 34,
    height: 28,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.sm,
    paddingVertical: 5,
    marginTop: 2,
  },
  editSetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editNumInput: {
    width: 58,
    height: 32,
    borderRadius: Radius.md,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    gap: Space.md,
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderTopWidth: 1,
  },
});
