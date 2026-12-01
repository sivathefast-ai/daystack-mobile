import {
  Activity,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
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
import { MetricCard } from '@/components/ui/MetricCard';
import { getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space, type BadgeColor } from '@/theme/tokens';
import { loadSampleWorkoutHistory } from '../storage/store';
import type { FitnessStoreData, MuscleGroup } from '../types/fitness';
import { formatDurationVerbose, formatVolume } from '../utils/fitness';
import {
  ANATOMICAL_MUSCLES,
  buildRecoveryTimelineEvents,
  computeAllMuscleRecoveryStates,
  formatExactTimestamp,
  formatHoursMinutes,
  type MuscleRecoveryState,
  type RecoveryStatus,
  type RecoveryTimelineEvent,
} from '../utils/recovery';
import { MiniMusclePreview, MuscleBodyDiagram } from './MuscleBodyDiagram';

const STATUS_META: Record<
  RecoveryStatus,
  { label: string; color: BadgeColor; hex: string }
> = {
  fresh: { label: 'Fresh / Ready', color: 'success', hex: '#38BDF8' },
  ready: { label: 'Fully Recovered', color: 'success', hex: '#22C55E' },
  ready_soon: { label: 'Nearly Ready', color: 'blue', hex: '#38BDF8' },
  recovering: { label: 'Recovering', color: 'warning', hex: '#F59E0B' },
  fatigued: { label: 'Fatigued', color: 'error', hex: '#FB7185' },
};

const FRONT_MUSCLES = new Set<MuscleGroup>([
  'Neck',
  'Shoulders',
  'Chest',
  'Biceps',
  'Forearms',
  'Wrists',
  'Core',
  'Quads',
  'Calves',
]);

function getIsoDateOffset(baseIso: string, offsetDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + offsetDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function getMondayStart(baseIso: string): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const diff = (dt.getDay() - 1 + 7) % 7;
  dt.setDate(dt.getDate() - diff);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function MuscleRecoverySection({
  data,
  onScanLockChange,
}: {
  data: FitnessStoreData;
  onScanLockChange?: (locked: boolean) => void;
}) {
  const { theme } = useDaystackTheme();
  const todayIso = getTodayIsoDate();

  const [subTab, setSubTab] = useState<'diagram' | 'timeline'>('diagram');
  const [bodyView, setBodyView] = useState<'front' | 'back'>('front');
  const [scanLock, setScanLock] = useState(false);
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(
    'Chest'
  );
  const [modalMuscle, setModalMuscle] = useState<MuscleGroup | null>(null);
  const [selectedEvent, setSelectedEvent] =
    useState<RecoveryTimelineEvent | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [tickMs, setTickMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setTickMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const refNowMs = useMemo(() => {
    let maxWoMs = 0;
    for (const w of data.workouts) {
      const t = new Date(w.completedAt ?? w.startedAt).getTime();
      if (Number.isFinite(t) && t > maxWoMs) maxWoMs = t;
    }
    return Math.max(tickMs, maxWoMs);
  }, [tickMs, data.workouts]);

  const exercisesMap = useMemo(
    () => new Map(data.exercises.map((e) => [e.id, e])),
    [data.exercises]
  );

  const states = useMemo(
    () =>
      computeAllMuscleRecoveryStates(data.workouts, exercisesMap, refNowMs),
    [data.workouts, exercisesMap, refNowMs]
  );

  const timelineEvents = useMemo(
    () => buildRecoveryTimelineEvents(data.workouts, exercisesMap, refNowMs),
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

  const inspectedState: MuscleRecoveryState =
    (selectedMuscle && states[selectedMuscle]) ||
    orderedMuscles.find((m) => m.lastTrainedAt !== null) ||
    states.Chest;

  const modalDetailState: MuscleRecoveryState | null = modalMuscle
    ? states[modalMuscle]
    : null;

  const windowDays = useMemo(() => {
    const mondayIso = getMondayStart(todayIso);
    const startIso = getIsoDateOffset(mondayIso, weekOffset * 7);
    return Array.from({ length: 7 }).map((_, idx) => {
      const iso = getIsoDateOffset(startIso, idx);
      const [y, m, d] = iso.split('-').map(Number);
      const startMs = new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0).getTime();
      const endMs = startMs + 24 * 60 * 60 * 1000;
      const dt = new Date(startMs);
      return {
        iso,
        shortDay: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        dateNum: dt.getDate(),
        monthShort: dt.toLocaleDateString('en-US', { month: 'short' }),
        startMs,
        endMs,
      };
    });
  }, [todayIso, weekOffset]);

  const windowStartMs = windowDays[0].startMs;
  const windowEndMs = windowDays[6].endMs;

  const visibleTimelineEvents = useMemo(
    () =>
      timelineEvents.filter(
        (ev) => ev.maxReadyAtMs >= windowStartMs && ev.completedAtMs <= windowEndMs
      ),
    [timelineEvents, windowStartMs, windowEndMs]
  );

  const toggleScanLock = () => {
    const next = !scanLock;
    setScanLock(next);
    onScanLockChange?.(next);
  };

  const handleSelectMuscleFromList = (muscle: MuscleGroup) => {
    setSelectedMuscle(muscle);
    setBodyView(FRONT_MUSCLES.has(muscle) ? 'front' : 'back');
    setModalMuscle(muscle);
  };

  return (
    <View style={styles.root}>
      {/* Overview KPIs */}
      <View style={styles.kpiRow}>
        <MetricCard
          style={{ flex: 1 }}
          label="Bio Readiness"
          value={`${summary.avgPct}%`}
          supportingText={`${summary.readyCount}/${orderedMuscles.length} muscles ready`}
          icon={<ShieldCheck size={16} color={theme.utility.success.text} />}
        />
        <MetricCard
          style={{ flex: 1 }}
          label="Recovering"
          value={String(summary.fatiguedCount)}
          supportingText="Priority rest / active"
          icon={<Activity size={16} color={theme.utility.warning.text} />}
        />
      </View>

      {data.workouts.length === 0 ? (
        <Button
          label="Load Sample Workouts to Preview 3D Recovery"
          size="sm"
          hierarchy="secondary-color"
          onPress={loadSampleWorkoutHistory}
          iconLeading={<Sparkles size={14} color={theme.utility.brand.text} />}
        />
      ) : null}

      {/* Sub-tabs */}
      <View style={styles.subTabs}>
        {(
          [
            { id: 'diagram', label: '3D Holo Scan', icon: Crosshair },
            {
              id: 'timeline',
              label: `Timeline (${timelineEvents.length})`,
              icon: CalendarRange,
            },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                setSubTab(t.id);
                if (t.id !== 'diagram' && scanLock) {
                  setScanLock(false);
                  onScanLockChange?.(false);
                }
              }}
              style={[
                styles.subTab,
                {
                  backgroundColor: active
                    ? theme.utility.brand.bg
                    : theme.bgPrimary,
                  borderColor: active
                    ? theme.utility.brand.border
                    : theme.borderSecondary,
                },
              ]}
            >
              <Icon
                size={14}
                color={
                  active ? theme.utility.brand.text : theme.textSecondary
                }
              />
              <Text
                style={[
                  styles.subTabText,
                  {
                    color: active
                      ? theme.utility.brand.text
                      : theme.textSecondary,
                  },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {subTab === 'diagram' ? (
        <View style={{ gap: Space.xl }}>
          {/* IRON MAN JARVIS HOLOGRAM SCAN CHAMBER */}
          <View style={styles.jarvisChamber}>
            {/* Top HUD Header */}
            <View style={styles.jarvisHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.jarvisTag}>
                  SYS.BIO-SCAN // RECOVERY TELEMETRY
                </Text>
                <Text style={styles.jarvisHint}>
                  {scanLock
                    ? 'Drag finger smoothly across muscles to scan'
                    : 'Tap any muscle region (or enable Drag Scan)'}
                </Text>
              </View>
              <Pressable
                onPress={toggleScanLock}
                style={[
                  styles.scanToggleBtn,
                  scanLock && styles.scanToggleActive,
                ]}
              >
                <Crosshair
                  size={13}
                  color={scanLock ? '#04101E' : '#38BDF8'}
                />
                <Text
                  style={[
                    styles.scanToggleText,
                    { color: scanLock ? '#04101E' : '#7DD3FC' },
                  ]}
                >
                  {scanLock ? 'SCAN ON' : 'DRAG SCAN'}
                </Text>
              </Pressable>
            </View>

            {/* Anterior / Posterior Switch */}
            <View style={styles.viewSwitchRow}>
              {(['front', 'back'] as const).map((v) => {
                const active = bodyView === v;
                return (
                  <Pressable
                    key={v}
                    onPress={() => setBodyView(v)}
                    style={[
                      styles.viewSwitchBtn,
                      active && styles.viewSwitchBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.viewSwitchText,
                        { color: active ? '#FFFFFF' : '#7DD3FC' },
                      ]}
                    >
                      {v === 'front' ? 'ANTERIOR · FRONT' : 'POSTERIOR · BACK'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Hologram Stage */}
            <View style={styles.holoStage}>
              <MuscleBodyDiagram
                view={bodyView}
                recoveryMap={states}
                selectedMuscle={inspectedState.muscle}
                onSelectMuscle={(m) => setSelectedMuscle(m)}
                width={256}
                height={440}
              />
            </View>

            {/* Legend */}
            <View style={styles.legendRow}>
              {(
                [
                  'fatigued',
                  'recovering',
                  'ready_soon',
                  'ready',
                  'fresh',
                ] as RecoveryStatus[]
              ).map((st) => (
                <View key={st} style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: STATUS_META[st].hex },
                    ]}
                  />
                  <Text style={styles.legendText}>{STATUS_META[st].label}</Text>
                </View>
              ))}
            </View>

            {/* JARVIS Live Selected Muscle Telemetry Card */}
            <View style={styles.hudPanel}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.hudOverline}>ACTIVE TARGET LOCK</Text>
                  <Text style={styles.hudMuscleTitle}>
                    {inspectedState.muscle.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.hudPctPill}>
                  <Text
                    style={[
                      styles.hudPctValue,
                      { color: STATUS_META[inspectedState.status].hex },
                    ]}
                  >
                    {inspectedState.recoveryPct}%
                  </Text>
                  <Text style={styles.hudPctSub}>
                    {STATUS_META[inspectedState.status].label}
                  </Text>
                </View>
              </View>

              {/* Holographic Progress Bar */}
              <View style={styles.hudTrack}>
                <View
                  style={[
                    styles.hudFill,
                    {
                      width: `${inspectedState.recoveryPct}%`,
                      backgroundColor: STATUS_META[inspectedState.status].hex,
                    },
                  ]}
                />
              </View>

              {/* Telemetry Grid */}
              <View style={styles.hudGrid}>
                <View style={styles.hudCell}>
                  <Text style={styles.hudCellLabel}>WINDOW</Text>
                  <Text style={styles.hudCellValue}>
                    ~{inspectedState.totalWindowHours}h
                  </Text>
                </View>
                <View style={styles.hudCell}>
                  <Text style={styles.hudCellLabel}>ELAPSED</Text>
                  <Text style={styles.hudCellValue}>
                    {inspectedState.lastTrainedAt
                      ? formatHoursMinutes(inspectedState.elapsedMs)
                      : 'Fresh'}
                  </Text>
                </View>
                <View style={styles.hudCell}>
                  <Text style={styles.hudCellLabel}>REMAINING</Text>
                  <Text style={styles.hudCellValue}>
                    {inspectedState.remainingMs > 0
                      ? formatHoursMinutes(inspectedState.remainingMs)
                      : 'Ready'}
                  </Text>
                </View>
              </View>

              <View style={styles.hudFooterRow}>
                <Text style={styles.hudMetaText}>
                  7D LOAD: {inspectedState.directSets} direct ·{' '}
                  {inspectedState.secondarySets} assist ·{' '}
                  {inspectedState.totalVolume.toLocaleString()}{' '}
                  {data.preferences.weightUnit}
                </Text>
                <Pressable
                  onPress={() => setModalMuscle(inspectedState.muscle)}
                  style={styles.hudInspectBtn}
                >
                  <Text style={styles.hudInspectText}>
                    BREAKDOWN ({inspectedState.contributions.length}) →
                  </Text>
                </Pressable>
              </View>

              {/* Inline Completed Exercises Causing Soreness */}
              {inspectedState.contributions.length > 0 ? (
                <Pressable
                  onPress={() => setModalMuscle(inspectedState.muscle)}
                  style={styles.hudContributorsBox}
                >
                  <Text style={styles.hudContribHeader}>
                    COMPLETED EXERCISES CAUSING LOAD
                  </Text>
                  {inspectedState.contributions.slice(0, 4).map((c, idx) => (
                    <View
                      key={`${c.workoutId}-${c.exerciseId}-${idx}`}
                      style={styles.hudContribRow}
                    >
                      <View style={{ flex: 1, gap: 1 }}>
                        <Text
                          style={styles.hudContribTitle}
                          numberOfLines={1}
                        >
                          {c.exerciseName}
                        </Text>
                        <Text
                          style={styles.hudContribSub}
                          numberOfLines={1}
                        >
                          {c.role === 'primary' ? 'Direct' : 'Stabilizer'} ·{' '}
                          {c.completedSetsCount} completed set(s)
                          {c.setDetails ? ` (${c.setDetails})` : ''}
                        </Text>
                      </View>
                      <Text style={styles.hudContribVol}>
                        {c.volume > 0
                          ? `${c.volume} ${data.preferences.weightUnit}`
                          : 'BW'}
                      </Text>
                    </View>
                  ))}
                  {inspectedState.contributions.length > 4 ? (
                    <Text style={styles.hudContribMore}>
                      +{inspectedState.contributions.length - 4} more (tap to view all)
                    </Text>
                  ) : null}
                </Pressable>
              ) : (
                <Text style={styles.hudMetaText}>
                  No completed sets trained {inspectedState.muscle} in the last 7 days.
                </Text>
              )}
            </View>
          </View>

          {/* Anatomical Readiness List */}
          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                All {orderedMuscles.length} Anatomical Groups
              </Text>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                Tap muscle to inspect exercises
              </Text>
            </View>
            <View style={{ gap: Space.sm }}>
              {orderedMuscles.map((st) => {
                const meta = STATUS_META[st.status];
                const util = theme.utility[meta.color];
                const focused = inspectedState.muscle === st.muscle;
                return (
                  <Pressable
                    key={st.muscle}
                    onPress={() => handleSelectMuscleFromList(st.muscle)}
                    style={[
                      styles.muscleRow,
                      {
                        backgroundColor: focused
                          ? theme.utility.brand.bg
                          : theme.bgSecondary,
                        borderColor: focused
                          ? theme.utility.brand.border
                          : theme.borderSecondary,
                      },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <Text
                        style={[styles.muscleName, { color: theme.textPrimary }]}
                      >
                        {st.muscle}
                      </Text>
                      <View style={styles.rowGap}>
                        <Text style={[styles.pctText, { color: util.text }]}>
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
                      <Text
                        style={[styles.tinyText, { color: theme.textTertiary }]}
                      >
                        {st.lastTrainedAt
                          ? st.directSets === 0 && st.secondarySets > 0
                            ? `${st.secondarySets} assist (stabilizer load)`
                            : `${st.directSets} direct · ${st.secondarySets} assist`
                          : 'Untrained last 7 days'}
                      </Text>
                      <Text
                        style={[
                          styles.tinyText,
                          { color: theme.textQuaternary },
                        ]}
                      >
                        {st.remainingMs > 0
                          ? `Ready in ${formatHoursMinutes(st.remainingMs)}`
                          : st.lastTrainedAt
                            ? `Elapsed ${formatHoursMinutes(st.elapsedMs)}`
                            : '100% Fresh'}
                      </Text>
                    </View>
                    {st.contributions.length > 0 ? (
                      <Text
                        style={[
                          styles.tinyText,
                          { color: theme.fgBrandPrimary, fontWeight: '600' },
                        ]}
                        numberOfLines={1}
                      >
                        From:{' '}
                        {Array.from(
                          new Set(st.contributions.map((c) => c.exerciseName))
                        )
                          .slice(0, 3)
                          .join(', ')}
                        {st.contributions.length > 3 ? '…' : ''}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </Card>
        </View>
      ) : (
        /* RECOVERY CALENDAR TIMELINE SUB-TAB */
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Recovery Timeline
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable
                onPress={() => setWeekOffset((w) => w - 1)}
                style={[
                  styles.navIconBtn,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <ChevronLeft size={16} color={theme.textSecondary} />
              </Pressable>
              <Pressable
                onPress={() => setWeekOffset(0)}
                style={[
                  styles.navTextBtn,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Text
                  style={[styles.tinyText, { color: theme.textPrimary, fontWeight: '600' }]}
                >
                  This Wk
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setWeekOffset((w) => w + 1)}
                style={[
                  styles.navIconBtn,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <ChevronRight size={16} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          {/* 7-Day Strip */}
          <View style={styles.weekStrip}>
            {windowDays.map((d) => {
              const isToday = d.iso === todayIso;
              return (
                <View
                  key={d.iso}
                  style={[
                    styles.dayBox,
                    {
                      backgroundColor: isToday
                        ? theme.utility.brand.bg
                        : theme.bgSecondary,
                      borderColor: isToday
                        ? theme.utility.brand.border
                        : theme.borderSecondary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayTiny,
                      {
                        color: isToday
                          ? theme.utility.brand.text
                          : theme.textTertiary,
                      },
                    ]}
                  >
                    {d.shortDay}
                  </Text>
                  <Text
                    style={[styles.dayNum, { color: theme.textPrimary }]}
                  >
                    {d.dateNum}
                  </Text>
                </View>
              );
            })}
          </View>

          {visibleTimelineEvents.length === 0 ? (
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              No workout recovery spans overlap this week. Use the arrows or log a workout.
            </Text>
          ) : (
            <View style={{ gap: Space.md }}>
              {visibleTimelineEvents.map((ev) => {
                const totalSpanMs = windowEndMs - windowStartMs;
                const clampedStart = Math.max(ev.completedAtMs, windowStartMs);
                const clampedEnd = Math.min(ev.maxReadyAtMs, windowEndMs);
                const leftPct = Math.max(
                  0,
                  Math.min(
                    90,
                    ((clampedStart - windowStartMs) / totalSpanMs) * 100
                  )
                );
                const widthPct = Math.max(
                  10,
                  Math.min(
                    100 - leftPct,
                    ((clampedEnd - clampedStart) / totalSpanMs) * 100
                  )
                );
                const meta = STATUS_META[ev.overallStatus];

                return (
                  <Pressable
                    key={ev.workout.id}
                    onPress={() => setSelectedEvent(ev)}
                    style={[
                      styles.timelineCard,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <MiniMusclePreview
                        trainedMuscles={ev.muscles.map((m) => ({
                          muscle: m.muscle,
                          status: m.status,
                        }))}
                      />
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text
                          style={[styles.muscleName, { color: theme.textPrimary }]}
                          numberOfLines={1}
                        >
                          {ev.workout.name}
                        </Text>
                        <Text
                          style={[styles.tinyText, { color: theme.textTertiary }]}
                        >
                          {formatExactTimestamp(ev.completedAtMs)} ·{' '}
                          {ev.muscles.length} muscle groups
                        </Text>
                        <View style={styles.rowGap}>
                          <Badge
                            label={`${ev.overallRecoveryPct}% · ${meta.label}`}
                            color={meta.color}
                            size="sm"
                          />
                        </View>
                      </View>
                    </View>

                    {/* Calendar Span Track */}
                    <View
                      style={[
                        styles.spanTrack,
                        { backgroundColor: theme.bgTertiary },
                      ]}
                    >
                      <View
                        style={[
                          styles.spanBar,
                          {
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            backgroundColor: meta.hex,
                          },
                        ]}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </Card>
      )}

      {/* Muscle Fatigue Breakdown Modal */}
      <Modal
        visible={Boolean(modalDetailState)}
        transparent
        animationType="slide"
        onRequestClose={() => setModalMuscle(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setModalMuscle(null)}
          />
          {modalDetailState ? (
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
                  <Text
                    style={[styles.sectionTitle, { color: theme.textPrimary }]}
                  >
                    {modalDetailState.muscle} ({modalDetailState.recoveryPct}%)
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    Window: ~{modalDetailState.totalWindowHours}h · Ready:{' '}
                    {modalDetailState.readyAt
                      ? formatExactTimestamp(modalDetailState.readyAt)
                      : 'Now'}
                  </Text>
                </View>
                <Pressable onPress={() => setModalMuscle(null)} hitSlop={10}>
                  <X size={20} color={theme.textSecondary} />
                </Pressable>
              </View>

              <ScrollView contentContainerStyle={styles.modalBody}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Clock size={14} color={theme.fgBrandPrimary} />
                  <Text style={[styles.muscleName, { color: theme.textPrimary }]}>
                    Recent Exercise Contributors (
                    {modalDetailState.contributions.length})
                  </Text>
                </View>

                {modalDetailState.contributions.length === 0 ? (
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    No sets trained this muscle over the past 7 days.
                  </Text>
                ) : (
                  modalDetailState.contributions.map((c, idx) => (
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
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={[
                            styles.contribTitle,
                            { color: theme.textPrimary },
                          ]}
                        >
                          {c.exerciseName}
                        </Text>
                        <Text
                          style={[
                            styles.tinyText,
                            { color: theme.textTertiary },
                          ]}
                        >
                          {c.workoutName} · {c.completedSetsCount} completed sets (
                          {c.role === 'primary' ? 'Direct' : 'Stabilizer'})
                        </Text>
                        {c.setDetails ? (
                          <Text
                            style={[
                              styles.tinyText,
                              { color: theme.textSecondary, fontWeight: '600' },
                            ]}
                          >
                            Completed: {c.setDetails}
                          </Text>
                        ) : null}
                      </View>
                      <Badge
                        label={
                          c.volume > 0
                            ? `${c.volume} ${data.preferences.weightUnit}`
                            : 'BW'
                        }
                        color={c.role === 'primary' ? 'brand' : 'gray'}
                        size="sm"
                      />
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* Recovery Timeline Event Detail Modal */}
      <Modal
        visible={Boolean(selectedEvent)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedEvent(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSelectedEvent(null)}
          />
          {selectedEvent ? (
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
                  <Text
                    style={[styles.sectionTitle, { color: theme.textPrimary }]}
                  >
                    {selectedEvent.workout.name}
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {formatDurationVerbose(selectedEvent.workout.durationSec)} ·{' '}
                    {formatVolume(
                      selectedEvent.workout.totalVolume,
                      data.preferences.weightUnit
                    )}
                  </Text>
                </View>
                <Pressable onPress={() => setSelectedEvent(null)} hitSlop={10}>
                  <X size={20} color={theme.textSecondary} />
                </Pressable>
              </View>

              <ScrollView contentContainerStyle={styles.modalBody}>
                {selectedEvent.muscles.map((m) => {
                  const meta = STATUS_META[m.status];
                  return (
                    <View
                      key={m.muscle}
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
                          style={[
                            styles.contribTitle,
                            { color: theme.textPrimary },
                          ]}
                        >
                          {m.muscle} ({m.role})
                        </Text>
                        <Text
                          style={[
                            styles.tinyText,
                            { color: theme.textTertiary },
                          ]}
                        >
                          {m.workingSets} sets · Window ~{m.recoveryWindowHours}h ·{' '}
                          {m.remainingMs > 0
                            ? `${formatHoursMinutes(m.remainingMs)} left`
                            : 'Recovered'}
                        </Text>
                      </View>
                      <Badge
                        label={`${m.recoveryPct}%`}
                        color={meta.color}
                        size="sm"
                      />
                    </View>
                  );
                })}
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
  subTabs: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  subTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingVertical: 9,
  },
  subTabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  jarvisChamber: {
    borderRadius: Radius['2xl'],
    backgroundColor: '#050D1A',
    borderWidth: 1.2,
    borderColor: '#0EA5E9',
    padding: Space.lg,
    gap: Space.md,
  },
  jarvisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  jarvisTag: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#38BDF8',
  },
  jarvisHint: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  scanToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#38BDF8',
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#08182C',
  },
  scanToggleActive: {
    backgroundColor: '#38BDF8',
  },
  scanToggleText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  viewSwitchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  viewSwitchBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#1E3A5F',
    backgroundColor: '#071426',
  },
  viewSwitchBtnActive: {
    borderColor: '#38BDF8',
    backgroundColor: '#0C2D4D',
  },
  viewSwitchText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  holoStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '600',
  },
  hudPanel: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: '#1E4E79',
    backgroundColor: '#071526',
    padding: Space.md,
    gap: 10,
  },
  hudOverline: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#38BDF8',
  },
  hudMuscleTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: 0.5,
  },
  hudPctPill: {
    alignItems: 'flex-end',
  },
  hudPctValue: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  hudPctSub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  hudTrack: {
    height: 7,
    borderRadius: Radius.full,
    backgroundColor: '#0F253E',
    overflow: 'hidden',
  },
  hudFill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  hudGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  hudCell: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#163757',
    backgroundColor: '#050F1E',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  hudCellLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  hudCellValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#E2E8F0',
    marginTop: 1,
  },
  hudFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  hudMetaText: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '600',
  },
  hudInspectBtn: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#38BDF8',
    backgroundColor: '#0B2B4A',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  hudInspectText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#7DD3FC',
    letterSpacing: 0.4,
  },
  hudContributorsBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#163757',
    backgroundColor: '#050F1E',
    padding: 8,
    gap: 6,
  },
  hudContribHeader: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#38BDF8',
  },
  hudContribRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hudContribTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F1F5F9',
  },
  hudContribSub: {
    fontSize: 10,
    color: '#94A3B8',
  },
  hudContribVol: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7DD3FC',
  },
  hudContribMore: {
    fontSize: 10,
    fontWeight: '600',
    color: '#38BDF8',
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
  navIconBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTextBtn: {
    height: 30,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekStrip: {
    flexDirection: 'row',
    gap: 4,
  },
  dayBox: {
    flex: 1,
    alignItems: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: 6,
  },
  dayTiny: {
    fontSize: 10,
    fontWeight: '600',
  },
  dayNum: {
    fontSize: 13,
    fontWeight: '700',
  },
  timelineCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: Space.sm,
  },
  spanTrack: {
    height: 6,
    borderRadius: Radius.full,
    overflow: 'hidden',
    position: 'relative',
  },
  spanBar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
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
    gap: Space.md,
    paddingBottom: Space['3xl'],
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
