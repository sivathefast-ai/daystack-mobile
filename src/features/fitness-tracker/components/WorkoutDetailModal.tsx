import { BookmarkPlus, Pencil, Play, Trash2, Trophy, X } from 'lucide-react-native';
import React, { useState } from 'react';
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
import { Input } from '@/components/ui/Input';
import { confirmAction } from '@/lib/confirm';
import { formatLocalDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  deleteWorkoutSession,
  saveWorkoutAsRoutine,
  startWorkoutFromPastSession,
  updateWorkoutSession,
} from '../storage/store';
import type {
  DistanceUnit,
  Exercise,
  WeightUnit,
  WorkoutSession,
} from '../types/fitness';
import {
  formatDurationVerbose,
  formatPreviousSetSummary,
  formatVolume,
  toLocalDateKey,
} from '../utils/fitness';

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

  if (!workout) return null;

  const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));

  const startEditing = () => {
    setDraftName(workout.name);
    setDraftNotes(workout.notes ?? '');
    setEditingInfo(true);
  };

  const saveEditInfo = () => {
    updateWorkoutSession(workout.id, (cur) => ({
      ...cur,
      name: draftName.trim() || cur.name,
      notes: draftNotes.trim() || undefined,
    }));
    setEditingInfo(false);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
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
                · {formatDurationVerbose(workout.durationSec)}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable onPress={startEditing} hitSlop={8}>
                <Pencil size={17} color={theme.textTertiary} />
              </Pressable>
              <Pressable onPress={onClose} hitSlop={10}>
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
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    label="Cancel"
                    size="sm"
                    hierarchy="secondary-gray"
                    onPress={() => setEditingInfo(false)}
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
                    {pr.exerciseName}: {pr.value} {pr.unitLabel}
                  </Text>
                ))}
              </View>
            ) : null}

            <View style={{ gap: Space.sm }}>
              {workout.exercises.map((exLog) => {
                const ex = exMap[exLog.exerciseId];
                const trackingType = ex?.trackingType ?? 'weight_reps';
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
                            distanceUnit
                          )}`}
                          color={s.type === 'warmup' ? 'warning' : 'gray'}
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
  footer: {
    flexDirection: 'row',
    gap: Space.md,
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderTopWidth: 1,
  },
});
