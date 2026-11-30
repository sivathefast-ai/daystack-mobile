import { Activity, Clock, ShieldCheck, X } from 'lucide-react-native';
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
import { Card } from '@/components/ui/Card';
import { MetricCard } from '@/components/ui/MetricCard';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space, type BadgeColor } from '@/theme/tokens';
import type { FitnessStoreData, MuscleGroup } from '../types/fitness';
import {
  ANATOMICAL_MUSCLES,
  computeAllMuscleRecoveryStates,
  formatExactTimestamp,
  formatHoursMinutes,
  type MuscleRecoveryState,
  type RecoveryStatus,
} from '../utils/recovery';

const STATUS_META: Record<
  RecoveryStatus,
  { label: string; color: BadgeColor }
> = {
  fresh: { label: 'Fresh', color: 'success' },
  ready: { label: 'Ready', color: 'success' },
  ready_soon: { label: 'Almost Ready', color: 'blue' },
  recovering: { label: 'Recovering', color: 'warning' },
  fatigued: { label: 'Fatigued', color: 'error' },
};

export function MuscleRecoverySection({ data }: { data: FitnessStoreData }) {
  const { theme } = useDaystackTheme();
  const [selectedMuscle, setSelectedMuscle] =
    useState<MuscleGroup | null>(null);
  const [refNowMs] = useState(() => Date.now());

  const exercisesMap = useMemo(
    () => new Map(data.exercises.map((e) => [e.id, e])),
    [data.exercises]
  );

  const states = useMemo(
    () =>
      computeAllMuscleRecoveryStates(data.workouts, exercisesMap, refNowMs),
    [data.workouts, exercisesMap, refNowMs]
  );

  const orderedMuscles = useMemo(
    () =>
      ANATOMICAL_MUSCLES.map((m) => states[m]).sort(
        (a, b) => a.recoveryPct - b.recoveryPct
      ),
    [states]
  );

  const summary = useMemo(() => {
    const readyCount = orderedMuscles.filter(
      (s) => s.status === 'ready' || s.status === 'fresh'
    ).length;
    const fatiguedCount = orderedMuscles.filter(
      (s) => s.status === 'fatigued' || s.status === 'recovering'
    ).length;
    const avgPct = Math.round(
      orderedMuscles.reduce((sum, s) => sum + s.recoveryPct, 0) /
        Math.max(1, orderedMuscles.length)
    );
    return { readyCount, fatiguedCount, avgPct };
  }, [orderedMuscles]);

  const activeDetail: MuscleRecoveryState | null = selectedMuscle
    ? states[selectedMuscle]
    : null;

  return (
    <View style={styles.root}>
      {/* Overview KPIs */}
      <View style={styles.kpiRow}>
        <MetricCard
          style={{ flex: 1 }}
          label="Avg Readiness"
          value={`${summary.avgPct}%`}
          supportingText={`${summary.readyCount}/12 muscles ready`}
          icon={<ShieldCheck size={16} color={theme.utility.success.text} />}
        />
        <MetricCard
          style={{ flex: 1 }}
          label="Still Recovering"
          value={String(summary.fatiguedCount)}
          supportingText="Fatigued or recovering"
          icon={<Activity size={16} color={theme.utility.warning.text} />}
        />
      </View>

      {/* Recommended Next Muscles */}
      <Card style={styles.card}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Muscle Recovery Map (12 Groups)
        </Text>
        <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
          Tap any muscle to inspect contributing workouts, recovery window & readiness ETA
        </Text>

        <View style={{ gap: Space.sm }}>
          {orderedMuscles.map((st) => {
            const meta = STATUS_META[st.status];
            const util = theme.utility[meta.color];
            return (
              <Pressable
                key={st.muscle}
                onPress={() => setSelectedMuscle(st.muscle)}
                style={({ pressed }) => [
                  styles.muscleRow,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                    opacity: pressed ? 0.76 : 1,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text style={[styles.muscleName, { color: theme.textPrimary }]}>
                    {st.muscle}
                  </Text>
                  <View style={styles.rowGap}>
                    <Text
                      style={[
                        styles.pctText,
                        { color: util.text },
                      ]}
                    >
                      {st.recoveryPct}%
                    </Text>
                    <Badge label={meta.label} color={meta.color} size="sm" />
                  </View>
                </View>

                <View
                  style={[styles.track, { backgroundColor: theme.bgTertiary }]}
                >
                  <View
                    style={[
                      styles.fill,
                      {
                        backgroundColor: util.text,
                        width: `${st.recoveryPct}%`,
                      },
                    ]}
                  />
                </View>

                <View style={styles.rowBetween}>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {st.lastTrainedAt
                      ? `${st.directSets} direct · ${st.secondarySets} assist sets`
                      : 'Not trained in past 7 days'}
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
                    {st.remainingMs > 0
                      ? `Ready in ${formatHoursMinutes(st.remainingMs)}`
                      : st.lastTrainedAt
                        ? `Trained ${formatHoursMinutes(st.elapsedMs)} ago`
                        : '100% Fresh'}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {/* Muscle Fatigue Detail Modal */}
      <Modal
        visible={Boolean(activeDetail)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedMuscle(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSelectedMuscle(null)}
          />
          {activeDetail ? (
            <View
              style={[
                styles.modalSheet,
                {
                  backgroundColor: theme.bgPrimary,
                  borderTopColor: theme.borderSecondary,
                },
              ]}
            >
              <View
                style={[
                  styles.modalHeader,
                  { borderBottomColor: theme.borderSecondary },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                    {activeDetail.muscle} Recovery ({activeDetail.recoveryPct}%)
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    Window: {activeDetail.totalWindowHours}h · Ready:{' '}
                    {activeDetail.readyAt
                      ? formatExactTimestamp(activeDetail.readyAt)
                      : 'Now'}
                  </Text>
                </View>
                <Pressable onPress={() => setSelectedMuscle(null)} hitSlop={10}>
                  <X size={20} color={theme.textSecondary} />
                </Pressable>
              </View>

              <ScrollView contentContainerStyle={styles.modalBody}>
                <View style={styles.kpiRow}>
                  <View
                    style={[
                      styles.statBox,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                      7d Working Sets
                    </Text>
                    <Text style={[styles.statVal, { color: theme.textPrimary }]}>
                      {activeDetail.directSets} direct / {activeDetail.secondarySets} assist
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statBox,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                      Volume (7d)
                    </Text>
                    <Text style={[styles.statVal, { color: theme.textPrimary }]}>
                      {activeDetail.totalVolume.toLocaleString()}{' '}
                      {data.preferences.weightUnit}
                    </Text>
                  </View>
                </View>

                <View style={{ gap: Space.sm }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Clock size={14} color={theme.fgBrandPrimary} />
                    <Text style={[styles.muscleName, { color: theme.textPrimary }]}>
                      Recent Fatigue Contributors ({activeDetail.contributions.length})
                    </Text>
                  </View>
                  {activeDetail.contributions.length === 0 ? (
                    <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                      No exercises trained this muscle group over the past 7 days.
                    </Text>
                  ) : (
                    activeDetail.contributions.map((c, idx) => (
                      <View
                        key={`${c.workoutId}-${c.exerciseId}-${idx}`}
                        style={[
                          styles.contribRow,
                          {
                            backgroundColor: theme.bgSecondary,
                            borderColor: theme.borderSecondary,
                          },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[styles.contribTitle, { color: theme.textPrimary }]}
                          >
                            {c.exerciseName}
                          </Text>
                          <Text
                            style={[styles.tinyText, { color: theme.textTertiary }]}
                          >
                            {c.workoutName} · {c.workingSets} sets ({c.role})
                          </Text>
                        </View>
                        <Badge
                          label={`${c.volume} ${data.preferences.weightUnit}`}
                          color={c.role === 'primary' ? 'brand' : 'gray'}
                          size="sm"
                        />
                      </View>
                    ))
                  )}
                </View>
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.xl,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: Space.md,
  },
  card: {
    gap: Space.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  tinyText: {
    fontSize: 12,
  },
  muscleRow: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.md,
    gap: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  muscleName: {
    fontSize: 14,
    fontWeight: '700',
  },
  pctText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '80%',
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    borderTopWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderBottomWidth: 1,
  },
  modalBody: {
    padding: Space.xl,
    gap: Space.lg,
    paddingBottom: Space['3xl'],
  },
  statBox: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 3,
  },
  statVal: {
    fontSize: 14,
    fontWeight: '700',
  },
  contribRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  contribTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
});
