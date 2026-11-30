import {
  Check,
  Coffee,
  Pause,
  Play,
  RotateCcw,
  Timer,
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
import { Card } from '@/components/ui/Card';
import { getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import { recordFocusSession } from '../storage/store';
import type { TodoHobbyStoreData } from '../types/tracker';
import { formatMinutesVerbose } from '../utils/tracker';

type TimerKind = 'focus' | 'short-break' | 'long-break' | 'stopwatch';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function FocusTimerSection({ data }: { data: TodoHobbyStoreData }) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();

  const [kind, setKind] = useState<TimerKind>('focus');
  const [running, setRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [targetType, setTargetType] = useState<'none' | 'task' | 'hobby'>(
    'none'
  );
  const [targetId, setTargetId] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const targetDurationSeconds = useMemo(() => {
    if (kind === 'focus')
      return Math.max(1, data.preferences.pomodoroFocusMin) * 60;
    if (kind === 'short-break')
      return Math.max(1, data.preferences.pomodoroShortBreakMin) * 60;
    if (kind === 'long-break')
      return Math.max(1, data.preferences.pomodoroLongBreakMin) * 60;
    return 0;
  }, [kind, data.preferences]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (targetDurationSeconds > 0 && next >= targetDurationSeconds) {
          setRunning(false);
          return targetDurationSeconds;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, targetDurationSeconds]);

  const switchMode = (nextKind: TimerKind) => {
    setRunning(false);
    setElapsedSeconds(0);
    setKind(nextKind);
    setStatusNotice(null);
  };

  const displaySeconds =
    kind === 'stopwatch'
      ? elapsedSeconds
      : Math.max(0, targetDurationSeconds - elapsedSeconds);

  const pct =
    kind === 'stopwatch'
      ? 0
      : Math.min(
          100,
          Math.round((elapsedSeconds / Math.max(1, targetDurationSeconds)) * 100)
        );

  const openTasks = useMemo(
    () => data.tasks.filter((t) => t.status !== 'done').slice(0, 12),
    [data.tasks]
  );

  const handleSaveSession = () => {
    if (kind === 'short-break' || kind === 'long-break') {
      switchMode('focus');
      return;
    }
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    recordFocusSession({
      mode: kind === 'stopwatch' ? 'stopwatch' : 'pomodoro',
      targetType,
      targetId: targetType === 'none' ? undefined : targetId || undefined,
      durationMinutes: mins,
      todayIso: today,
    });
    setRunning(false);
    setElapsedSeconds(0);
    setStatusNotice(`Logged ${mins}m focus session.`);
  };

  const todayHistory = useMemo(
    () =>
      data.focusHistory
        .filter((f) => f.completedAt.startsWith(today))
        .slice(0, 10),
    [data.focusHistory, today]
  );

  const todayTotalMin = useMemo(
    () => todayHistory.reduce((sum, f) => sum + f.durationMinutes, 0),
    [todayHistory]
  );

  const resolveTargetName = (
    tType: 'task' | 'hobby' | 'none',
    tId?: string
  ) => {
    if (tType === 'task' && tId) {
      return data.tasks.find((t) => t.id === tId)?.title ?? 'Task';
    }
    if (tType === 'hobby' && tId) {
      return data.hobbies.find((h) => h.id === tId)?.name ?? 'Hobby';
    }
    return 'General Focus';
  };

  return (
    <View style={styles.root}>
      {/* Mode Selector */}
      <Card style={styles.timerCard} padding="lg">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
        >
          {(
            [
              {
                id: 'focus',
                label: `Focus ${data.preferences.pomodoroFocusMin}m`,
              },
              {
                id: 'short-break',
                label: `Break ${data.preferences.pomodoroShortBreakMin}m`,
              },
              {
                id: 'long-break',
                label: `Long ${data.preferences.pomodoroLongBreakMin}m`,
              },
              { id: 'stopwatch', label: 'Stopwatch' },
            ] as const
          ).map((m) => {
            const active = kind === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => switchMode(m.id)}
                style={[
                  styles.modeChip,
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
                    styles.modeText,
                    {
                      color: active
                        ? theme.utility.brand.text
                        : theme.textSecondary,
                    },
                  ]}
                >
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Clock */}
        <View style={styles.clockWrap}>
          <View
            style={[
              styles.clockCircle,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: running
                  ? theme.fgBrandPrimary
                  : theme.borderSecondary,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {kind === 'short-break' || kind === 'long-break' ? (
                <Coffee size={15} color={theme.utility.success.text} />
              ) : (
                <Timer size={15} color={theme.fgBrandPrimary} />
              )}
              <Text style={[styles.clockMode, { color: theme.textTertiary }]}>
                {kind === 'stopwatch'
                  ? 'STOPWATCH'
                  : kind === 'focus'
                    ? 'DEEP FOCUS'
                    : 'RECHARGE BREAK'}
              </Text>
            </View>
            <Text style={[styles.clockDigits, { color: theme.textPrimary }]}>
              {formatClock(displaySeconds)}
            </Text>
            {kind !== 'stopwatch' ? (
              <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
                {pct}% complete
              </Text>
            ) : null}
          </View>
        </View>

        {/* Controls */}
        <View style={styles.controlsRow}>
          <Button
            label={running ? 'Pause' : elapsedSeconds > 0 ? 'Resume' : 'Start'}
            hierarchy="primary"
            onPress={() => {
              setStatusNotice(null);
              setRunning((r) => !r);
            }}
            iconLeading={
              running ? (
                <Pause size={15} color={Palette.white} />
              ) : (
                <Play size={15} color={Palette.white} />
              )
            }
            style={{ flex: 1 }}
          />
          <Button
            label="Reset"
            hierarchy="secondary-gray"
            onPress={() => {
              setRunning(false);
              setElapsedSeconds(0);
            }}
            iconLeading={<RotateCcw size={14} color={theme.textSecondary} />}
          />
          {(kind === 'focus' || kind === 'stopwatch') && elapsedSeconds >= 10 ? (
            <Button
              label="Log"
              hierarchy="secondary-color"
              onPress={handleSaveSession}
              iconLeading={
                <Check size={14} color={theme.utility.brand.text} />
              }
            />
          ) : null}
        </View>

        {statusNotice ? (
          <Badge label={statusNotice} color="success" size="sm" dot />
        ) : null}
      </Card>

      {/* Link Target */}
      {kind === 'focus' || kind === 'stopwatch' ? (
        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Focus Target
          </Text>
          <View style={styles.typeRow}>
            {(
              [
                { id: 'none', label: 'General' },
                { id: 'task', label: 'Link Task' },
                { id: 'hobby', label: 'Link Hobby' },
              ] as const
            ).map((opt) => {
              const active = targetType === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    setTargetType(opt.id);
                    if (opt.id === 'task') {
                      setTargetId(openTasks[0]?.id ?? '');
                    } else if (opt.id === 'hobby') {
                      setTargetId(data.hobbies[0]?.id ?? '');
                    } else {
                      setTargetId('');
                    }
                  }}
                  style={[
                    styles.modeChip,
                    {
                      flex: 1,
                      alignItems: 'center',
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
                      styles.modeText,
                      {
                        color: active
                          ? theme.utility.brand.text
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {targetType === 'task' ? (
            <View style={styles.wrapRow}>
              {openTasks.length === 0 ? (
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  No open tasks to link.
                </Text>
              ) : (
                openTasks.map((t) => {
                  const active = targetId === t.id;
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() => setTargetId(t.id)}
                      style={[
                        styles.modeChip,
                        {
                          backgroundColor: active
                            ? theme.utility.blue.bg
                            : theme.bgSecondary,
                          borderColor: active
                            ? theme.utility.blue.border
                            : theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeText,
                          {
                            color: active
                              ? theme.utility.blue.text
                              : theme.textSecondary,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {t.title}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </View>
          ) : null}

          {targetType === 'hobby' ? (
            <View style={styles.wrapRow}>
              {data.hobbies.length === 0 ? (
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  No hobbies added yet.
                </Text>
              ) : (
                data.hobbies.map((h) => {
                  const active = targetId === h.id;
                  const util = theme.utility[h.color] ?? theme.utility.brand;
                  return (
                    <Pressable
                      key={h.id}
                      onPress={() => setTargetId(h.id)}
                      style={[
                        styles.modeChip,
                        {
                          backgroundColor: active
                            ? util.bg
                            : theme.bgSecondary,
                          borderColor: active
                            ? util.border
                            : theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeText,
                          {
                            color: active ? util.text : theme.textSecondary,
                          },
                        ]}
                      >
                        {h.name}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </View>
          ) : null}
        </Card>
      ) : null}

      {/* Today's Focus History */}
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Today’s Focus Log ({todayHistory.length})
          </Text>
          <Badge
            label={formatMinutesVerbose(todayTotalMin)}
            color="brand"
            size="sm"
          />
        </View>
        {todayHistory.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Complete a focus block (or stopwatch run) and tap Log to track your deep work.
          </Text>
        ) : (
          <View style={{ gap: Space.sm }}>
            {todayHistory.map((item) => (
              <View
                key={item.id}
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
                    style={[styles.histTitle, { color: theme.textPrimary }]}
                    numberOfLines={1}
                  >
                    {resolveTargetName(item.targetType, item.targetId)}
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {item.mode === 'pomodoro' ? 'Pomodoro' : 'Stopwatch'}
                  </Text>
                </View>
                <Badge
                  label={`${item.durationMinutes}m`}
                  color="success"
                  size="sm"
                />
              </View>
            ))}
          </View>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.xl,
  },
  timerCard: {
    gap: Space.lg,
    alignItems: 'center',
  },
  card: {
    gap: Space.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  tinyText: {
    fontSize: 12,
  },
  modeChip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 7,
  },
  modeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  clockWrap: {
    paddingVertical: Space.sm,
    alignItems: 'center',
    width: '100%',
  },
  clockCircle: {
    width: 210,
    height: 210,
    borderRadius: 105,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  clockMode: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  clockDigits: {
    fontSize: 44,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    gap: Space.sm,
    width: '100%',
  },
  typeRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.xs,
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  histTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
});
