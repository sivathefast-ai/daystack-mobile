import { Pencil, Plus, Search, Trash2, Trophy, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  addCustomExercise,
  deleteCustomExercise,
  updateExercise,
} from '../storage/store';
import {
  EQUIPMENT_TYPES,
  MUSCLE_GROUPS,
  TRACKING_TYPE_META,
  type EquipmentType,
  type Exercise,
  type ExerciseTrackingType,
  type FitnessStoreData,
  type MuscleGroup,
} from '../types/fitness';
import {
  formatDurationClock,
  getExerciseHistoricalBests,
  getExerciseProgressionHistory,
} from '../utils/fitness';

export function ExercisesSection({ data }: { data: FitnessStoreData }) {
  const { theme } = useDaystackTheme();
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<
    'All' | 'Bodyweight' | MuscleGroup
  >('All');
  const [selectedEx, setSelectedEx] = useState<Exercise | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(
    null
  );

  const [exName, setExName] = useState('');
  const [exMuscle, setExMuscle] = useState<MuscleGroup>('Chest');
  const [exEquip, setExEquip] = useState<EquipmentType>('Dumbbell');
  const [exTrack, setExTrack] = useState<ExerciseTrackingType>('weight_reps');
  const [exNotes, setExNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.exercises.filter((ex) => {
      if (muscleFilter === 'Bodyweight') {
        if (ex.equipment !== 'Bodyweight') return false;
      } else if (muscleFilter !== 'All' && ex.primaryMuscle !== muscleFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [data.exercises, search, muscleFilter]);

  const selectedStats = useMemo(() => {
    if (!selectedEx) return null;
    const bests = getExerciseHistoricalBests(
      data.workouts,
      selectedEx.id,
      selectedEx.trackingType
    );
    const history = getExerciseProgressionHistory(
      data.workouts,
      selectedEx.id,
      selectedEx.trackingType
    );
    return { bests, history };
  }, [selectedEx, data.workouts]);

  const openCreateModal = () => {
    setEditingExerciseId(null);
    setExName('');
    setExMuscle('Chest');
    setExEquip('Dumbbell');
    setExTrack('weight_reps');
    setExNotes('');
    setCreateOpen(true);
  };

  const openEditModal = (ex: Exercise) => {
    setEditingExerciseId(ex.id);
    setExName(ex.name);
    setExMuscle(ex.primaryMuscle);
    setExEquip(ex.equipment);
    setExTrack(ex.trackingType);
    setExNotes(ex.notes ?? '');
    setSelectedEx(null);
    setCreateOpen(true);
  };

  const handleSaveExercise = () => {
    const clean = exName.trim();
    if (!clean) return;
    if (editingExerciseId) {
      updateExercise(editingExerciseId, {
        name: clean,
        primaryMuscle: exMuscle,
        equipment: exEquip,
        trackingType: exTrack,
        notes: exNotes.trim() || undefined,
      });
    } else {
      addCustomExercise({
        name: clean,
        primaryMuscle: exMuscle,
        secondaryMuscles: [],
        equipment: exEquip,
        trackingType: exTrack,
        notes: exNotes.trim() || undefined,
      });
    }
    setExName('');
    setExNotes('');
    setEditingExerciseId(null);
    setCreateOpen(false);
  };

  return (
    <View style={styles.root}>
      <Card style={styles.filterCard}>
        <View style={styles.rowBetween}>
          <Text style={[styles.heading, { color: theme.textPrimary }]}>
            Exercises ({filtered.length})
          </Text>
          <Button
            label="Custom"
            size="sm"
            hierarchy="primary"
            onPress={openCreateModal}
            iconLeading={<Plus size={14} color={Palette.white} />}
          />
        </View>
        <Input
          placeholder="Search exercise library..."
          value={search}
          onChangeText={setSearch}
          leadingIcon={<Search size={16} color={theme.textQuaternary} />}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
        >
          {(['All', 'Bodyweight', ...MUSCLE_GROUPS] as const).map((m) => {
            const active = muscleFilter === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMuscleFilter(m)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active
                      ? theme.utility.brand.bg
                      : theme.bgSecondary,
                    borderColor: active
                      ? theme.utility.brand.border
                      : theme.borderSecondary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: active
                        ? theme.utility.brand.text
                        : theme.textSecondary,
                    },
                  ]}
                >
                  {m}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Card>

      <View style={{ gap: Space.sm }}>
        {filtered.map((ex) => (
          <Pressable
            key={ex.id}
            onPress={() => setSelectedEx(ex)}
            style={({ pressed }) => [
              styles.row,
              {
                backgroundColor: theme.bgPrimary,
                borderColor: theme.borderSecondary,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.exName, { color: theme.textPrimary }]}>
                {ex.name}
              </Text>
              <View style={styles.badges}>
                <Badge label={ex.primaryMuscle} color="brand" size="sm" />
                <Badge label={ex.equipment} color="gray" size="sm" />
                {ex.isCustom ? (
                  <Badge label="Custom" color="purple" size="sm" />
                ) : null}
              </View>
            </View>
          </Pressable>
        ))}
      </View>

      {/* Exercise Detail & PRs Modal */}
      <Modal
        visible={Boolean(selectedEx)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedEx(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSelectedEx(null)}
          />
          {selectedEx && selectedStats ? (
            <Card style={styles.modalBox} padding="lg">
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.heading, { color: theme.textPrimary }]}>
                    {selectedEx.name}
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {selectedEx.primaryMuscle} · {selectedEx.equipment} ·{' '}
                    {TRACKING_TYPE_META[selectedEx.trackingType].shortLabel}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Pressable onPress={() => openEditModal(selectedEx)} hitSlop={8}>
                    <Pencil size={17} color={theme.textTertiary} />
                  </Pressable>
                  <Pressable onPress={() => setSelectedEx(null)}>
                    <X size={20} color={theme.textSecondary} />
                  </Pressable>
                </View>
              </View>

              <View style={styles.rowGap}>
                {selectedEx.trackingType === 'duration' ? (
                  <View
                    style={[
                      styles.prBox,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                      Longest Hold
                    </Text>
                    <Text style={[styles.prVal, { color: theme.fgBrandPrimary }]}>
                      {selectedStats.bests.longestDurationSec > 0
                        ? formatDurationClock(
                            selectedStats.bests.longestDurationSec
                          )
                        : '—'}
                    </Text>
                  </View>
                ) : selectedEx.trackingType === 'distance_time' ? (
                  <>
                    <View
                      style={[
                        styles.prBox,
                        {
                          backgroundColor: theme.bgSecondary,
                          borderColor: theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                        Longest Dist
                      </Text>
                      <Text style={[styles.prVal, { color: theme.textPrimary }]}>
                        {selectedStats.bests.longestDistance > 0
                          ? `${selectedStats.bests.longestDistance} ${data.preferences.distanceUnit}`
                          : '—'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.prBox,
                        {
                          backgroundColor: theme.bgSecondary,
                          borderColor: theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                        Longest Time
                      </Text>
                      <Text style={[styles.prVal, { color: theme.fgBrandPrimary }]}>
                        {selectedStats.bests.longestDurationSec > 0
                          ? formatDurationClock(
                              selectedStats.bests.longestDurationSec
                            )
                          : '—'}
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View
                      style={[
                        styles.prBox,
                        {
                          backgroundColor: theme.bgSecondary,
                          borderColor: theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                        Heaviest
                      </Text>
                      <Text style={[styles.prVal, { color: theme.textPrimary }]}>
                        {selectedStats.bests.heaviestWeight > 0
                          ? `${selectedStats.bests.heaviestWeight} ${data.preferences.weightUnit}`
                          : '—'}
                      </Text>
                    </View>
                    {selectedStats.bests.mostBwReps > 0 ? (
                      <View
                        style={[
                          styles.prBox,
                          {
                            backgroundColor: theme.bgSecondary,
                            borderColor: theme.borderSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.tinyText, { color: theme.textTertiary }]}
                        >
                          Most Reps (BW)
                        </Text>
                        <Text
                          style={[styles.prVal, { color: theme.fgBrandPrimary }]}
                        >
                          {selectedStats.bests.mostBwReps} reps
                        </Text>
                      </View>
                    ) : null}
                    <View
                      style={[
                        styles.prBox,
                        {
                          backgroundColor: theme.bgSecondary,
                          borderColor: theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                        Best 1RM
                      </Text>
                      <Text style={[styles.prVal, { color: theme.fgBrandPrimary }]}>
                        {selectedStats.bests.best1RM > 0
                          ? `${selectedStats.bests.best1RM} ${data.preferences.weightUnit}`
                          : '—'}
                      </Text>
                    </View>
                  </>
                )}
              </View>

              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Trophy size={14} color={theme.utility.warning.text} />
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Logged Sessions ({selectedStats.history.length})
                  </Text>
                </View>
                {selectedStats.history.length === 0 ? (
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    No sets logged for this exercise yet.
                  </Text>
                ) : (
                  selectedStats.history
                    .slice(-5)
                    .reverse()
                    .map((pt) => (
                      <View
                        key={pt.workoutId}
                        style={[
                          styles.histRow,
                          {
                            backgroundColor: theme.bgSecondary,
                            borderColor: theme.borderSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.tinyText, { color: theme.textPrimary, flex: 1 }]}
                        >
                          {pt.dateKey} · {pt.sets.length} sets
                        </Text>
                        <Text
                          style={[
                            styles.tinyText,
                            { color: theme.fgBrandPrimary, fontWeight: '700' },
                          ]}
                        >
                          {selectedEx.trackingType === 'duration'
                            ? formatDurationClock(pt.maxDurationSec)
                            : selectedEx.trackingType === 'distance_time'
                              ? `${pt.maxDistance} ${data.preferences.distanceUnit}`
                              : pt.maxWeight > 0
                                ? `Max ${pt.maxWeight} ${data.preferences.weightUnit}`
                                : pt.maxBwReps > 0
                                  ? `BW × ${pt.maxBwReps} reps`
                                  : '—'}
                        </Text>
                      </View>
                    ))
                )}
              </View>

              {selectedEx.isCustom ? (
                <Button
                  label="Delete Custom Exercise"
                  hierarchy="destructive"
                  size="sm"
                  onPress={() =>
                    confirmAction(
                      'Delete Exercise',
                      `Delete custom exercise "${selectedEx.name}"?`,
                      'Delete',
                      () => {
                        deleteCustomExercise(selectedEx.id);
                        setSelectedEx(null);
                      }
                    )
                  }
                  iconLeading={
                    <Trash2 size={14} color={theme.utility.error.text} />
                  }
                />
              ) : null}
            </Card>
          ) : null}
        </View>
      </Modal>

      {/* Create Custom Exercise Modal */}
      <Modal
        visible={createOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setCreateOpen(false)}
          />
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.rowBetween}>
              <Text style={[styles.heading, { color: theme.textPrimary }]}>
                {editingExerciseId ? 'Edit Exercise' : 'New Custom Exercise'}
              </Text>
              <Pressable onPress={() => setCreateOpen(false)}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Input
              label="Exercise Name"
              placeholder="e.g. Cable Preacher Curl"
              value={exName}
              onChangeText={setExName}
              autoFocus
            />
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Primary Muscle
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6 }}
            >
              {MUSCLE_GROUPS.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setExMuscle(m)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        exMuscle === m
                          ? theme.utility.brand.bg
                          : theme.bgSecondary,
                      borderColor:
                        exMuscle === m
                          ? theme.utility.brand.border
                          : theme.borderSecondary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color:
                          exMuscle === m
                            ? theme.utility.brand.text
                            : theme.textSecondary,
                      },
                    ]}
                  >
                    {m}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Equipment
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6 }}
            >
              {EQUIPMENT_TYPES.map((eq) => (
                <Pressable
                  key={eq}
                  onPress={() => {
                    setExEquip(eq);
                    if (eq === 'Bodyweight' && exTrack === 'weight_reps') {
                      setExTrack('bodyweight_assisted');
                    }
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        exEquip === eq
                          ? theme.utility.brand.bg
                          : theme.bgSecondary,
                      borderColor:
                        exEquip === eq
                          ? theme.utility.brand.border
                          : theme.borderSecondary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color:
                          exEquip === eq
                            ? theme.utility.brand.text
                            : theme.textSecondary,
                      },
                    ]}
                  >
                    {eq}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Tracking Mode
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(Object.keys(TRACKING_TYPE_META) as ExerciseTrackingType[]).map(
                (t) => (
                  <Pressable
                    key={t}
                    onPress={() => setExTrack(t)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          exTrack === t
                            ? theme.utility.brand.bg
                            : theme.bgSecondary,
                        borderColor:
                          exTrack === t
                            ? theme.utility.brand.border
                            : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color:
                            exTrack === t
                              ? theme.utility.brand.text
                              : theme.textSecondary,
                        },
                      ]}
                    >
                      {TRACKING_TYPE_META[t].shortLabel}
                    </Text>
                  </Pressable>
                )
              )}
            </View>
            <Input
              label="Coaching Notes (optional)"
              placeholder="Form cues..."
              value={exNotes}
              onChangeText={setExNotes}
            />
            <Button
              label={editingExerciseId ? 'Save Changes' : 'Create Exercise'}
              onPress={handleSaveExercise}
            />
          </Card>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.lg,
  },
  filterCard: {
    gap: Space.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  heading: {
    fontSize: 16,
    fontWeight: '700',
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
  row: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  exName: {
    fontSize: 15,
    fontWeight: '600',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tinyText: {
    fontSize: 12,
  },
  label: {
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
  rowGap: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  prBox: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 2,
  },
  prVal: {
    fontSize: 16,
    fontWeight: '700',
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 8,
  },
});
