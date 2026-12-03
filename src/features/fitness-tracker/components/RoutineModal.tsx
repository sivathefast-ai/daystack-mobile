import { Plus, Trash2, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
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

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { COLOR_OPTIONS } from '@/features/expense-tracker/types/finance';
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space, type BadgeColor } from '@/theme/tokens';
import {
  createFitnessId,
  deleteRoutine,
  saveRoutine,
} from '../storage/store';
import type {
  Exercise,
  RoutineExercise,
  WorkoutRoutine,
} from '../types/fitness';
import { DecimalNumberInput } from './DecimalNumberInput';
import { ExercisePickerModal } from './ExercisePickerModal';
import { isBodyweightLog } from '../utils/fitness';

interface RoutineModalProps {
  visible: boolean;
  editingRoutine: WorkoutRoutine | null;
  exercises: Exercise[];
  onClose: () => void;
}

function RoutineModalBody({
  editingRoutine,
  exercises,
  onClose,
}: Omit<RoutineModalProps, 'visible'>) {
  const { theme } = useDaystackTheme();
  const [name, setName] = useState(editingRoutine?.name ?? '');
  const [folder, setFolder] = useState(editingRoutine?.folder ?? 'Custom');
  const [color, setColor] = useState<BadgeColor>(
    editingRoutine?.color ?? 'brand'
  );
  const [notes, setNotes] = useState(editingRoutine?.notes ?? '');
  const [items, setItems] = useState<RoutineExercise[]>(
    editingRoutine?.exercises.map((e) => ({
      ...e,
      sets: e.sets.map((s) => ({ ...s })),
    })) ?? []
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exerciseMap = useMemo(
    () => Object.fromEntries(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  const handleAddExercise = (ex: Exercise) => {
    const isBw = ex.trackingType === 'bodyweight_assisted';
    setItems((prev) => [
      ...prev,
      {
        id: createFitnessId('re'),
        exerciseId: ex.id,
        order: prev.length,
        restSeconds: 90,
        isBodyweight: isBw || undefined,
        sets: [
          {
            id: createFitnessId('rs'),
            type: 'normal',
            targetWeight: ex.trackingType === 'weight_reps' ? 20 : undefined,
            targetReps:
              ex.trackingType === 'weight_reps' ||
              ex.trackingType === 'bodyweight_assisted'
                ? 10
                : undefined,
            targetDurationSec:
              ex.trackingType === 'duration' ? 60 : undefined,
          },
          {
            id: createFitnessId('rs'),
            type: 'normal',
            targetWeight: ex.trackingType === 'weight_reps' ? 20 : undefined,
            targetReps:
              ex.trackingType === 'weight_reps' ||
              ex.trackingType === 'bodyweight_assisted'
                ? 10
                : undefined,
            targetDurationSec:
              ex.trackingType === 'duration' ? 60 : undefined,
          },
          {
            id: createFitnessId('rs'),
            type: 'normal',
            targetWeight: ex.trackingType === 'weight_reps' ? 20 : undefined,
            targetReps:
              ex.trackingType === 'weight_reps' ||
              ex.trackingType === 'bodyweight_assisted'
                ? 10
                : undefined,
            targetDurationSec:
              ex.trackingType === 'duration' ? 60 : undefined,
          },
        ],
      },
    ]);
  };

  const toggleItemBodyweight = (itemId: string, nextBw: boolean) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id !== itemId
          ? item
          : {
              ...item,
              isBodyweight: nextBw,
              sets: nextBw
                ? item.sets.map((s) => ({ ...s, targetWeight: undefined }))
                : item.sets,
            }
      )
    );
  };

  const adjustSetCount = (itemId: string, delta: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        if (delta > 0) {
          const last = item.sets[item.sets.length - 1];
          return {
            ...item,
            sets: [
              ...item.sets,
              {
                id: createFitnessId('rs'),
                type: 'normal',
                targetWeight: item.isBodyweight
                  ? undefined
                  : last?.targetWeight,
                targetReps: last?.targetReps ?? 10,
                targetDurationSec: last?.targetDurationSec,
              },
            ],
          };
        }
        if (item.sets.length <= 1) return item;
        return { ...item, sets: item.sets.slice(0, -1) };
      })
    );
  };

  const handleSave = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Enter a routine name.');
      return;
    }
    if (items.length === 0) {
      setError('Add at least one exercise.');
      return;
    }
    saveRoutine({
      id: editingRoutine?.id,
      name: cleanName,
      folder: folder.trim() || 'Custom',
      notes: notes.trim() || undefined,
      color,
      exercises: items,
    });
    onClose();
  };

  const handleDelete = () => {
    if (!editingRoutine) return;
    confirmAction(
      'Delete Routine',
      `Delete "${editingRoutine.name}"?`,
      'Delete',
      () => {
        deleteRoutine(editingRoutine.id);
        onClose();
      }
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.backdrop}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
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
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            {editingRoutine ? 'Edit Routine' : 'New Routine'}
          </Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <X size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Input
            label="Routine Name"
            placeholder="e.g. Upper Body Power"
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (error) setError(null);
            }}
          />

          <Input
            label="Split / Folder"
            placeholder="e.g. Push / Pull / Legs"
            value={folder}
            onChangeText={setFolder}
          />

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Accent Color
            </Text>
            <View style={styles.wrapRow}>
              {COLOR_OPTIONS.slice(0, 8).map((opt) => {
                const util = theme.utility[opt.color];
                const active = color === opt.color;
                return (
                  <Pressable
                    key={opt.color}
                    onPress={() => setColor(opt.color)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? util.bg : theme.bgSecondary,
                        borderColor: active
                          ? util.border
                          : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? util.text : theme.textSecondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Exercises ({items.length})
            </Text>
            {items.map((item) => {
              const ex = exerciseMap[item.exerciseId];
              const supportsBodyweight =
                ex?.trackingType !== 'duration' &&
                ex?.trackingType !== 'distance_time';
              const bwActive =
                supportsBodyweight && isBodyweightLog(item, ex);
              return (
                <View
                  key={item.id}
                  style={[
                    styles.exCard,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <View style={styles.exRowHeader}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[styles.exTitle, { color: theme.textPrimary }]}
                        numberOfLines={1}
                      >
                        {ex?.name ?? item.exerciseId}
                      </Text>
                      <Text
                        style={[styles.tinyText, { color: theme.textTertiary }]}
                      >
                        {item.sets.length} set(s) · Rest {item.restSeconds}s
                      </Text>
                    </View>
                    {supportsBodyweight ? (
                      <Pressable
                        onPress={() =>
                          toggleItemBodyweight(item.id, !bwActive)
                        }
                        style={[
                          styles.bwPillBtn,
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
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: bwActive
                              ? theme.utility.brand.text
                              : theme.textSecondary,
                          }}
                        >
                          BW
                        </Text>
                      </Pressable>
                    ) : null}
                    <View style={styles.stepper}>
                      <Pressable
                        onPress={() => adjustSetCount(item.id, -1)}
                        style={[
                          styles.stepBtn,
                          { borderColor: theme.borderSecondary },
                        ]}
                      >
                        <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                          -
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => adjustSetCount(item.id, 1)}
                        style={[
                          styles.stepBtn,
                          { borderColor: theme.borderSecondary },
                        ]}
                      >
                        <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                          +
                        </Text>
                      </Pressable>
                    </View>
                    <Pressable
                      onPress={() =>
                        setItems((prev) => prev.filter((p) => p.id !== item.id))
                      }
                      hitSlop={6}
                    >
                      <Trash2 size={15} color={theme.textQuaternary} />
                    </Pressable>
                  </View>

                  <View style={{ gap: 6 }}>
                    {item.sets.map((s, sIdx) => (
                      <View key={s.id} style={styles.perSetRow}>
                        <Text
                          style={[
                            styles.tinyText,
                            { color: theme.textTertiary, width: 26, fontWeight: '700' },
                          ]}
                        >
                          S{sIdx + 1}
                        </Text>
                        {ex?.trackingType === 'duration' ? (
                          <TextInput
                            keyboardType="number-pad"
                            placeholder="Sec"
                            placeholderTextColor={theme.textPlaceholder}
                            value={
                              s.targetDurationSec !== undefined
                                ? String(s.targetDurationSec)
                                : ''
                            }
                            onChangeText={(v) => {
                              const sec = v ? Math.max(0, Number(v) || 0) : undefined;
                              setItems((prev) =>
                                prev.map((p) =>
                                  p.id !== item.id
                                    ? p
                                    : {
                                        ...p,
                                        sets: p.sets.map((cur) =>
                                          cur.id === s.id
                                            ? { ...cur, targetDurationSec: sec }
                                            : cur
                                        ),
                                      }
                                )
                              );
                            }}
                            style={[
                              styles.repsInput,
                              {
                                width: 64,
                                backgroundColor: theme.bgPrimary,
                                borderColor: theme.borderSecondary,
                                color: theme.textPrimary,
                              },
                            ]}
                          />
                        ) : (
                          <>
                            {bwActive ? (
                              <Pressable
                                onPress={() =>
                                  toggleItemBodyweight(item.id, false)
                                }
                                style={[
                                  styles.bwSetPill,
                                  {
                                    backgroundColor: theme.utility.brand.bg,
                                    borderColor: theme.utility.brand.border,
                                  },
                                ]}
                              >
                                <Text
                                  style={{
                                    fontSize: 11,
                                    fontWeight: '700',
                                    color: theme.utility.brand.text,
                                  }}
                                >
                                  BW
                                </Text>
                              </Pressable>
                            ) : (
                              <DecimalNumberInput
                                placeholder="Wt"
                                placeholderTextColor={theme.textPlaceholder}
                                value={s.targetWeight}
                                onChangeValue={(targetWeight) => {
                                  setItems((prev) =>
                                    prev.map((p) =>
                                      p.id !== item.id
                                        ? p
                                        : {
                                            ...p,
                                            sets: p.sets.map((cur) =>
                                              cur.id === s.id
                                                ? {
                                                    ...cur,
                                                    targetWeight,
                                                  }
                                                : cur
                                            ),
                                          }
                                    )
                                  );
                                }}
                                style={[
                                  styles.repsInput,
                                  {
                                    width: 56,
                                    backgroundColor: theme.bgPrimary,
                                    borderColor: theme.borderSecondary,
                                    color: theme.textPrimary,
                                  },
                                ]}
                              />
                            )}
                            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                              ×
                            </Text>
                            <TextInput
                              keyboardType="number-pad"
                              placeholder="Reps"
                              placeholderTextColor={theme.textPlaceholder}
                              value={
                                s.targetReps !== undefined
                                  ? String(s.targetReps)
                                  : ''
                              }
                              onChangeText={(v) => {
                                const reps = v
                                  ? Math.max(1, Number(v) || 1)
                                  : undefined;
                                setItems((prev) =>
                                  prev.map((p) =>
                                    p.id !== item.id
                                      ? p
                                      : {
                                          ...p,
                                          sets: p.sets.map((cur) =>
                                            cur.id === s.id
                                              ? { ...cur, targetReps: reps }
                                              : cur
                                          ),
                                        }
                                  )
                                );
                              }}
                              style={[
                                styles.repsInput,
                                {
                                  width: 52,
                                  backgroundColor: theme.bgPrimary,
                                  borderColor: theme.borderSecondary,
                                  color: theme.textPrimary,
                                },
                              ]}
                            />
                            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                              reps
                            </Text>
                          </>
                        )}
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
            <Button
              label="Add Exercise"
              size="sm"
              hierarchy="secondary-color"
              onPress={() => setPickerOpen(true)}
              iconLeading={
                <Plus size={14} color={theme.utility.brand.text} />
              }
            />
          </View>

          <Input
            label="Notes (optional)"
            placeholder="Training focus..."
            value={notes}
            onChangeText={setNotes}
          />

          {error ? (
            <Text style={[styles.errorText, { color: theme.textErrorPrimary }]}>
              {error}
            </Text>
          ) : null}
        </ScrollView>

        <View
          style={[styles.footer, { borderTopColor: theme.borderSecondary }]}
        >
          {editingRoutine ? (
            <Button
              label="Delete"
              hierarchy="destructive"
              onPress={handleDelete}
              iconLeading={
                <Trash2 size={15} color={theme.utility.error.text} />
              }
            />
          ) : null}
          <Button
            label={editingRoutine ? 'Save Routine' : 'Create Routine'}
            hierarchy="primary"
            onPress={handleSave}
            style={{ flex: 1 }}
          />
        </View>
      </View>

      <ExercisePickerModal
        visible={pickerOpen}
        exercises={exercises}
        onSelect={handleAddExercise}
        onClose={() => setPickerOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

export function RoutineModal({
  visible,
  editingRoutine,
  exercises,
  onClose,
}: RoutineModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {visible ? (
        <RoutineModalBody
          key={editingRoutine?.id ?? 'new-routine'}
          editingRoutine={editingRoutine}
          exercises={exercises}
          onClose={onClose}
        />
      ) : null}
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
    maxHeight: '90%',
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    borderTopWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  body: {
    padding: Space.xl,
    gap: Space.lg,
    paddingBottom: Space['3xl'],
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.xs,
  },
  chip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  exCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    gap: Space.sm,
  },
  exRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  perSetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  exTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  tinyText: {
    fontSize: 11,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepBtn: {
    width: 26,
    height: 26,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bwPillBtn: {
    height: 26,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bwSetPill: {
    width: 56,
    height: 28,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repsInput: {
    width: 42,
    height: 28,
    borderWidth: 1,
    borderRadius: Radius.md,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    gap: Space.md,
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderTopWidth: 1,
  },
});
