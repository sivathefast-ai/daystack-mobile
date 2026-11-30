import {
  Activity,
  Calendar,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Timer,
  Trash2,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CalendarDateModal } from '@/components/ui/CalendarDateModal';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { MetricCard } from '@/components/ui/MetricCard';
import { formatLocalDate, getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import { addCardioLog, deleteCardioLog } from '../storage/store';
import type {
  CardioActivityType,
  CardioLog,
  FitnessStoreData,
} from '../types/fitness';
import {
  formatDurationClock,
  formatDurationVerbose,
  formatPaceAndSpeed,
} from '../utils/fitness';

type IntervalPhase = 'idle' | 'prep' | 'work' | 'rest' | 'done';

const CARDIO_ACTIVITIES: CardioActivityType[] = [
  'Running',
  'Cycling',
  'Rowing',
  'Swimming',
  'Walking',
  'HIIT',
  'Other',
];

const INTERVAL_PRESETS = [
  { label: 'Tabata (20/10×8)', prep: 5, work: 20, rest: 10, rounds: 8 },
  { label: 'HIIT (40/20×6)', prep: 5, work: 40, rest: 20, rounds: 6 },
  { label: 'EMOM 10m', prep: 5, work: 50, rest: 10, rounds: 10 },
  { label: 'Sprints (30/90×6)', prep: 10, work: 30, rest: 90, rounds: 6 },
];

export function CardioHiitSection({ data }: { data: FitnessStoreData }) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();
  const { distanceUnit } = data.preferences;

  const [subTab, setSubTab] = useState<'hiit' | 'cardio'>('hiit');

  // HIIT config & runner
  const [prepSec, setPrepSec] = useState('5');
  const [workSec, setWorkSec] = useState('20');
  const [restSec, setRestSec] = useState('10');
  const [rounds, setRounds] = useState('8');

  const [phase, setPhase] = useState<IntervalPhase>('idle');
  const [currentRound, setCurrentRound] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  // Cardio Logger
  const [activity, setActivity] = useState<CardioActivityType>('Running');
  const [date, setDate] = useState(today);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [durationMins, setDurationMins] = useState('30');
  const [distanceStr, setDistanceStr] = useState('5');
  const [intensity, setIntensity] =
    useState<CardioLog['intensity']>('Moderate');
  const [notes, setNotes] = useState('');

  const pNum = Math.max(0, Number(prepSec) || 0);
  const wNum = Math.max(1, Number(workSec) || 20);
  const rNum = Math.max(0, Number(restSec) || 0);
  const roundsNum = Math.max(1, Number(rounds) || 8);

  useEffect(() => {
    if (!isRunning || phase === 'idle' || phase === 'done') return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        if (phase === 'prep') {
          setPhase('work');
          return wNum;
        }
        if (phase === 'work') {
          if (currentRound >= roundsNum) {
            setPhase('done');
            setIsRunning(false);
            return 0;
          }
          if (rNum > 0) {
            setPhase('rest');
            return rNum;
          }
          setCurrentRound((r) => r + 1);
          return wNum;
        }
        if (phase === 'rest') {
          setCurrentRound((r) => r + 1);
          setPhase('work');
          return wNum;
        }
        return 0;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning, phase, currentRound, roundsNum, wNum, rNum]);

  const startTimer = () => {
    setCurrentRound(1);
    if (pNum > 0) {
      setPhase('prep');
      setSecondsLeft(pNum);
    } else {
      setPhase('work');
      setSecondsLeft(wNum);
    }
    setIsRunning(true);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setPhase('idle');
    setCurrentRound(1);
    setSecondsLeft(0);
  };

  const skipPhase = () => {
    if (phase === 'prep') {
      setPhase('work');
      setSecondsLeft(wNum);
    } else if (phase === 'work') {
      if (currentRound >= roundsNum) {
        setPhase('done');
        setIsRunning(false);
        setSecondsLeft(0);
      } else if (rNum > 0) {
        setPhase('rest');
        setSecondsLeft(rNum);
      } else {
        setCurrentRound((r) => r + 1);
        setSecondsLeft(wNum);
      }
    } else if (phase === 'rest') {
      setCurrentRound((r) => r + 1);
      setPhase('work');
      setSecondsLeft(wNum);
    }
  };

  const totalTimerSec =
    pNum + roundsNum * wNum + Math.max(0, roundsNum - 1) * rNum;

  const cardioStats = useMemo(() => {
    const totalMins = Math.round(
      data.cardioLogs.reduce((s, c) => s + c.durationSec, 0) / 60
    );
    const totalDist =
      Math.round(
        data.cardioLogs.reduce((s, c) => s + (c.distance ?? 0), 0) * 10
      ) / 10;
    return { totalMins, totalDist, count: data.cardioLogs.length };
  }, [data.cardioLogs]);

  const previewPace = useMemo(() => {
    const mins = Number(durationMins);
    const dist = Number(distanceStr);
    return formatPaceAndSpeed(
      Number.isFinite(dist) ? dist : undefined,
      Number.isFinite(mins) ? mins * 60 : 0,
      distanceUnit
    );
  }, [durationMins, distanceStr, distanceUnit]);

  const handleLogCardio = () => {
    const mins = Number(durationMins);
    if (!Number.isFinite(mins) || mins <= 0) return;
    const distNum = distanceStr.trim() ? Number(distanceStr) : undefined;
    addCardioLog({
      activity,
      date,
      durationSec: Math.round(mins * 60),
      distance:
        distNum !== undefined && Number.isFinite(distNum) && distNum > 0
          ? distNum
          : undefined,
      intensity,
      notes: notes.trim() || undefined,
    });
    setNotes('');
  };

  const phaseColor =
    phase === 'work'
      ? 'error'
      : phase === 'rest'
        ? 'success'
        : phase === 'done'
          ? 'brand'
          : 'warning';

  return (
    <View style={styles.root}>
      {/* Sub-tabs */}
      <View style={styles.subTabs}>
        {(
          [
            { id: 'hiit', label: 'HIIT Timer' },
            { id: 'cardio', label: 'Cardio Logger' },
          ] as const
        ).map((t) => {
          const active = subTab === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => setSubTab(t.id)}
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

      {subTab === 'hiit' ? (
        <View style={{ gap: Space.lg }}>
          <Card style={styles.card} padding="lg">
            <View style={styles.rowHeader}>
              <Timer size={18} color={theme.fgBrandPrimary} />
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Interval Timer
              </Text>
              <Badge
                label={
                  phase === 'idle'
                    ? `Total ${formatDurationClock(totalTimerSec)}`
                    : phase.toUpperCase()
                }
                color={phase === 'idle' ? 'gray' : phaseColor}
                size="sm"
              />
            </View>

            {/* Presets */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6 }}
            >
              {INTERVAL_PRESETS.map((pre) => (
                <Pressable
                  key={pre.label}
                  onPress={() => {
                    resetTimer();
                    setPrepSec(String(pre.prep));
                    setWorkSec(String(pre.work));
                    setRestSec(String(pre.rest));
                    setRounds(String(pre.rounds));
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <Text style={[styles.chipText, { color: theme.textSecondary }]}>
                    {pre.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Big Clock */}
            <View
              style={[
                styles.clockBox,
                {
                  backgroundColor:
                    phase === 'idle'
                      ? theme.bgSecondary
                      : theme.utility[phaseColor].bg,
                  borderColor:
                    phase === 'idle'
                      ? theme.borderSecondary
                      : theme.utility[phaseColor].border,
                },
              ]}
            >
              <Text
                style={[
                  styles.phaseLabel,
                  {
                    color:
                      phase === 'idle'
                        ? theme.textTertiary
                        : theme.utility[phaseColor].text,
                  },
                ]}
              >
                {phase === 'idle'
                  ? 'READY'
                  : phase === 'done'
                    ? 'WORKOUT COMPLETE'
                    : `${phase.toUpperCase()} · ROUND ${currentRound} / ${roundsNum}`}
              </Text>
              <Text
                style={[
                  styles.bigDigits,
                  {
                    color:
                      phase === 'idle'
                        ? theme.textPrimary
                        : theme.utility[phaseColor].text,
                  },
                ]}
              >
                {phase === 'idle'
                  ? formatDurationClock(totalTimerSec)
                  : formatDurationClock(secondsLeft)}
              </Text>
            </View>

            {/* Controls */}
            <View style={styles.rowGap}>
              {phase === 'idle' || phase === 'done' ? (
                <Button
                  label="Start Intervals"
                  hierarchy="primary"
                  onPress={startTimer}
                  iconLeading={<Play size={15} color={Palette.white} />}
                  style={{ flex: 1 }}
                />
              ) : (
                <>
                  <Button
                    label={isRunning ? 'Pause' : 'Resume'}
                    hierarchy="primary"
                    onPress={() => setIsRunning((r) => !r)}
                    iconLeading={
                      isRunning ? (
                        <Pause size={15} color={Palette.white} />
                      ) : (
                        <Play size={15} color={Palette.white} />
                      )
                    }
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Skip"
                    hierarchy="secondary-gray"
                    onPress={skipPhase}
                    iconLeading={
                      <SkipForward size={14} color={theme.textSecondary} />
                    }
                  />
                </>
              )}
              <Button
                label="Reset"
                hierarchy="secondary-gray"
                onPress={resetTimer}
                iconLeading={
                  <RotateCcw size={14} color={theme.textSecondary} />
                }
              />
            </View>

            {phase === 'done' ? (
              <Button
                label="Log HIIT to Cardio History"
                size="sm"
                hierarchy="secondary-color"
                onPress={() => {
                  addCardioLog({
                    activity: 'HIIT',
                    date: today,
                    durationSec: totalTimerSec,
                    intensity: 'High',
                    notes: `${roundsNum} rounds (${wNum}s work / ${rNum}s rest)`,
                  });
                  resetTimer();
                }}
                iconLeading={<Flame size={14} color={theme.utility.brand.text} />}
              />
            ) : null}

            {/* Config Inputs */}
            <View style={styles.rowGap}>
              <View style={{ flex: 1 }}>
                <Input
                  label="Prep (s)"
                  keyboardType="number-pad"
                  value={prepSec}
                  onChangeText={setPrepSec}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label="Work (s)"
                  keyboardType="number-pad"
                  value={workSec}
                  onChangeText={setWorkSec}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label="Rest (s)"
                  keyboardType="number-pad"
                  value={restSec}
                  onChangeText={setRestSec}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label="Rounds"
                  keyboardType="number-pad"
                  value={rounds}
                  onChangeText={setRounds}
                />
              </View>
            </View>
          </Card>
        </View>
      ) : (
        <View style={{ gap: Space.lg }}>
          {/* Cardio KPIs */}
          <View style={styles.rowGap}>
            <MetricCard
              style={{ flex: 1 }}
              label="Total Cardio"
              value={`${cardioStats.totalMins}m`}
              supportingText={`${cardioStats.count} session(s)`}
              icon={<Activity size={16} color={theme.utility.success.text} />}
            />
            <MetricCard
              style={{ flex: 1 }}
              label="Total Distance"
              value={`${cardioStats.totalDist} ${distanceUnit}`}
              supportingText="Across logged sessions"
            />
          </View>

          <Card style={styles.card}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Log Cardio Session
            </Text>

            <View style={styles.wrapRow}>
              {CARDIO_ACTIVITIES.map((act) => (
                <Pressable
                  key={act}
                  onPress={() => setActivity(act)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        activity === act
                          ? theme.utility.brand.bg
                          : theme.bgSecondary,
                      borderColor:
                        activity === act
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
                          activity === act
                            ? theme.utility.brand.text
                            : theme.textSecondary,
                      },
                    ]}
                  >
                    {act}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              onPress={() => setCalendarOpen(true)}
              style={[
                styles.dateBtn,
                {
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.borderSecondary,
                },
              ]}
            >
              <Calendar size={15} color={theme.fgBrandPrimary} />
              <Text style={[styles.dateText, { color: theme.textPrimary }]}>
                {formatLocalDate(date)}
              </Text>
            </Pressable>

            <View style={styles.rowGap}>
              <View style={{ flex: 1 }}>
                <Input
                  label="Duration (min)"
                  keyboardType="number-pad"
                  value={durationMins}
                  onChangeText={setDurationMins}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label={`Distance (${distanceUnit})`}
                  keyboardType="decimal-pad"
                  value={distanceStr}
                  onChangeText={setDistanceStr}
                />
              </View>
            </View>

            <Text style={[styles.tinyText, { color: theme.textSecondary }]}>
              Pace: {previewPace.pace} · Speed: {previewPace.speed}
            </Text>

            <View style={styles.rowGap}>
              {(['Low', 'Moderate', 'High', 'Max'] as const).map((lvl) => (
                <Pressable
                  key={lvl}
                  onPress={() => setIntensity(lvl)}
                  style={[
                    styles.chip,
                    {
                      flex: 1,
                      alignItems: 'center',
                      backgroundColor:
                        intensity === lvl
                          ? theme.utility.brand.bg
                          : theme.bgSecondary,
                      borderColor:
                        intensity === lvl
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
                          intensity === lvl
                            ? theme.utility.brand.text
                            : theme.textSecondary,
                      },
                    ]}
                  >
                    {lvl}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Input
              label="Notes (optional)"
              placeholder="Route, heart rate zone..."
              value={notes}
              onChangeText={setNotes}
            />

            <Button
              label="Save Cardio Session"
              hierarchy="primary"
              onPress={handleLogCardio}
              iconLeading={<Plus size={14} color={Palette.white} />}
            />
          </Card>

          {data.cardioLogs.length > 0 ? (
            <Card style={styles.card}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Recent Cardio ({data.cardioLogs.length})
              </Text>
              <View style={{ gap: Space.sm }}>
                {data.cardioLogs.slice(0, 10).map((c) => {
                  const ps = formatPaceAndSpeed(
                    c.distance,
                    c.durationSec,
                    distanceUnit
                  );
                  return (
                    <View
                      key={c.id}
                      style={[
                        styles.histRow,
                        {
                          backgroundColor: theme.bgSecondary,
                          borderColor: theme.borderSecondary,
                        },
                      ]}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={[styles.itemTitle, { color: theme.textPrimary }]}
                        >
                          {c.activity} · {formatDurationVerbose(c.durationSec)}
                          {c.distance ? ` · ${c.distance} ${distanceUnit}` : ''}
                        </Text>
                        <Text
                          style={[styles.tinyText, { color: theme.textTertiary }]}
                        >
                          {formatLocalDate(c.date)} · {c.intensity}
                          {c.distance ? ` · ${ps.pace}` : ''}
                          {c.notes ? ` · ${c.notes}` : ''}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => deleteCardioLog(c.id)}
                        hitSlop={8}
                      >
                        <Trash2 size={14} color={theme.textQuaternary} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </Card>
          ) : null}
        </View>
      )}

      <CalendarDateModal
        visible={calendarOpen}
        selectedDate={date}
        onSelect={setDate}
        onClose={() => setCalendarOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.lg,
  },
  subTabs: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  subTab: {
    flex: 1,
    alignItems: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingVertical: 9,
  },
  subTabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    gap: Space.md,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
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
  clockBox: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    paddingVertical: Space.xl,
    alignItems: 'center',
    gap: 4,
  },
  phaseLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  bigDigits: {
    fontSize: 44,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  rowGap: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 10,
  },
  dateText: {
    fontSize: 14,
    fontWeight: '500',
  },
  tinyText: {
    fontSize: 12,
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
});
