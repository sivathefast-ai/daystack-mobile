import {
  Check,
  Flame,
  Pencil,
  Plus,
  Snowflake,
  Sparkles,
  Square,
  Trash2,
  Trophy,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { formatLocalDate, getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  addHobbyMilestone,
  deleteHobbyMilestone,
  deleteHobbySession,
  loadSampleHobbySessions,
  toggleHobbyMilestoneCheckItem,
  toggleHobbySkipDate,
} from '../storage/store';
import type { HobbyProfile, TodoHobbyStoreData } from '../types/tracker';
import {
  computeHobbyMastery,
  computeHobbyStreakStats,
  formatMinutesVerbose,
} from '../utils/tracker';
import { TrackerIcon } from './TrackerIcon';

interface HobbiesSectionProps {
  data: TodoHobbyStoreData;
  onAddHobby: () => void;
  onEditHobby: (hobby: HobbyProfile) => void;
  onLogHobby: (hobby: HobbyProfile) => void;
}

export function HobbiesSection({
  data,
  onAddHobby,
  onEditHobby,
  onLogHobby,
}: HobbiesSectionProps) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();

  const [msHobby, setMsHobby] = useState<HobbyProfile | null>(null);
  const [msTitle, setMsTitle] = useState('');
  const [msTarget, setMsTarget] = useState('');

  const hobbyMap = useMemo(
    () => Object.fromEntries(data.hobbies.map((h) => [h.id, h])),
    [data.hobbies]
  );

  const recentSessions = useMemo(
    () => data.hobbySessions.slice(0, 10),
    [data.hobbySessions]
  );

  const saveMilestone = () => {
    if (!msHobby || !msTitle.trim()) return;
    addHobbyMilestone(msHobby.id, {
      title: msTitle.trim(),
      targetValue: Math.max(1, Number(msTarget) || 10),
      unitLabel: msHobby.unitLabel,
    });
    setMsTitle('');
    setMsTarget('');
    setMsHobby(null);
  };

  return (
    <View style={styles.root}>
      {/* Top Action Row */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: theme.textPrimary }]}>
            Hobbies & Habits ({data.hobbies.length})
          </Text>
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Flexible weekly streaks, mastery levels & milestones
          </Text>
        </View>
        <Button
          label="New Hobby"
          size="sm"
          hierarchy="primary"
          onPress={onAddHobby}
          iconLeading={<Plus size={14} color={Palette.white} />}
        />
      </View>

      {data.hobbySessions.length === 0 && data.hobbies.length > 0 ? (
        <Button
          label="Load Sample Practice Logs"
          size="sm"
          hierarchy="secondary-color"
          onPress={() => loadSampleHobbySessions(today)}
          iconLeading={<Sparkles size={14} color={theme.utility.brand.text} />}
        />
      ) : null}

      {data.hobbies.length === 0 ? (
        <Card style={styles.emptyCard} padding="lg">
          <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
            No hobbies tracked yet
          </Text>
          <Text style={[styles.emptyDesc, { color: theme.textTertiary }]}>
            Create a reading, music, creative, or learning hobby to track streaks and XP.
          </Text>
          <Button
            label="Add Hobby"
            size="sm"
            hierarchy="primary"
            onPress={onAddHobby}
            iconLeading={<Plus size={14} color={Palette.white} />}
          />
        </Card>
      ) : (
        <View style={{ gap: Space.lg }}>
          {data.hobbies.map((hobby) => {
            const mastery = computeHobbyMastery(hobby, data.hobbySessions);
            const streak = computeHobbyStreakStats(
              hobby,
              data.hobbySessions,
              today,
              data.preferences.weekStartsOn
            );
            const util = theme.utility[hobby.color] ?? theme.utility.brand;
            const frozenToday = hobby.skippedDates.includes(today);

            return (
              <Card key={hobby.id} style={styles.hobbyCard}>
                {/* Header */}
                <View style={styles.topRow}>
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: util.bg, borderColor: util.border },
                    ]}
                  >
                    <TrackerIcon name={hobby.icon} size={18} color={util.text} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={[styles.hobbyTitle, { color: theme.textPrimary }]}
                    >
                      {hobby.name}
                    </Text>
                    <Text
                      style={[styles.tinyText, { color: theme.textTertiary }]}
                    >
                      {hobby.category} · Goal {hobby.targetPerSession}{' '}
                      {hobby.unitLabel} · {hobby.weeklyFrequencyTarget}x/wk
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => onEditHobby(hobby)}
                    hitSlop={8}
                    style={styles.iconBtn}
                  >
                    <Pencil size={15} color={theme.textTertiary} />
                  </Pressable>
                </View>

                {/* Mastery & Streak Badges */}
                <View style={styles.badgeRow}>
                  <Badge
                    label={`Lv ${mastery.level} · ${mastery.title}`}
                    color={hobby.color}
                    size="sm"
                  />
                  <Badge
                    label={`${streak.sessionsThisWeek}/${hobby.weeklyFrequencyTarget} this wk`}
                    color={
                      streak.sessionsThisWeek >= hobby.weeklyFrequencyTarget
                        ? 'success'
                        : 'gray'
                    }
                    size="sm"
                  />
                  <View style={styles.streakChip}>
                    <Flame size={12} color={theme.utility.warning.text} />
                    <Text
                      style={[
                        styles.tinyText,
                        { color: theme.textSecondary, fontWeight: '600' },
                      ]}
                    >
                      {streak.currentWeekStreak}w streak · {streak.totalHours}h
                    </Text>
                  </View>
                </View>

                {/* XP Progress */}
                <View style={{ gap: 4 }}>
                  <View style={[styles.track, { backgroundColor: theme.bgTertiary }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: util.text,
                          width: `${mastery.progressPct}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.xpText, { color: theme.textQuaternary }]}>
                    {mastery.xp} / {mastery.nextLevelXp} XP
                  </Text>
                </View>

                {/* Milestones */}
                {hobby.milestones.length > 0 ? (
                  <View style={{ gap: Space.sm }}>
                    {hobby.milestones.map((ms) => {
                      const pct = Math.min(
                        100,
                        Math.round((ms.currentValue / Math.max(1, ms.targetValue)) * 100)
                      );
                      return (
                        <View
                          key={ms.id}
                          style={[
                            styles.msBox,
                            {
                              backgroundColor: theme.bgSecondary,
                              borderColor: theme.borderSecondary,
                            },
                          ]}
                        >
                          <View style={styles.topRow}>
                            <Trophy
                              size={13}
                              color={
                                ms.completed
                                  ? theme.utility.success.text
                                  : theme.utility.warning.text
                              }
                            />
                            <Text
                              style={[
                                styles.msTitle,
                                { color: theme.textPrimary },
                              ]}
                              numberOfLines={1}
                            >
                              {ms.title}
                            </Text>
                            <Text
                              style={[
                                styles.tinyText,
                                { color: theme.textTertiary, fontWeight: '600' },
                              ]}
                            >
                              {ms.currentValue}/{ms.targetValue} {ms.unitLabel} ({pct}%)
                            </Text>
                            <Pressable
                              onPress={() =>
                                deleteHobbyMilestone(hobby.id, ms.id)
                              }
                              hitSlop={6}
                            >
                              <Trash2 size={13} color={theme.textQuaternary} />
                            </Pressable>
                          </View>

                          {ms.checklist.map((chk) => (
                            <Pressable
                              key={chk.id}
                              onPress={() =>
                                toggleHobbyMilestoneCheckItem(
                                  hobby.id,
                                  ms.id,
                                  chk.id
                                )
                              }
                              style={styles.chkRow}
                            >
                              {chk.completed ? (
                                <View
                                  style={[
                                    styles.chkDone,
                                    { backgroundColor: theme.bgBrandSolid },
                                  ]}
                                >
                                  <Check size={10} color="#FFFFFF" strokeWidth={3} />
                                </View>
                              ) : (
                                <Square size={14} color={theme.textQuaternary} />
                              )}
                              <Text
                                style={[
                                  styles.tinyText,
                                  {
                                    color: chk.completed
                                      ? theme.textQuaternary
                                      : theme.textSecondary,
                                    textDecorationLine: chk.completed
                                      ? 'line-through'
                                      : 'none',
                                    flex: 1,
                                  },
                                ]}
                              >
                                {chk.title}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      );
                    })}
                  </View>
                ) : null}

                {/* Action Row */}
                <View style={styles.actionsRow}>
                  <Button
                    label="Log Session"
                    size="sm"
                    hierarchy="primary"
                    onPress={() => onLogHobby(hobby)}
                    iconLeading={<Plus size={13} color={Palette.white} />}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Milestone"
                    size="sm"
                    hierarchy="secondary-gray"
                    onPress={() => setMsHobby(hobby)}
                  />
                  <Pressable
                    onPress={() => toggleHobbySkipDate(hobby.id, today)}
                    style={[
                      styles.freezeBtn,
                      {
                        backgroundColor: frozenToday
                          ? theme.utility.blue.bg
                          : theme.bgSecondary,
                        borderColor: frozenToday
                          ? theme.utility.blue.border
                          : theme.borderSecondary,
                      },
                    ]}
                    accessibilityLabel="Toggle Streak Freeze"
                  >
                    <Snowflake
                      size={14}
                      color={
                        frozenToday
                          ? theme.utility.blue.text
                          : theme.textTertiary
                      }
                    />
                    <Text
                      style={[
                        styles.tinyText,
                        {
                          color: frozenToday
                            ? theme.utility.blue.text
                            : theme.textTertiary,
                          fontWeight: '600',
                        },
                      ]}
                    >
                      {hobby.streakFreezesRemaining}
                    </Text>
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {/* Recent Logs */}
      {recentSessions.length > 0 ? (
        <Card style={styles.hobbyCard}>
          <Text style={[styles.heading, { color: theme.textPrimary }]}>
            Recent Practice Logs
          </Text>
          <View style={{ gap: Space.sm }}>
            {recentSessions.map((log) => {
              const hobby = hobbyMap[log.hobbyId];
              return (
                <View
                  key={log.id}
                  style={[
                    styles.logRow,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={[styles.msTitle, { color: theme.textPrimary }]}
                    >
                      {hobby?.name ?? 'Hobby'} ·{' '}
                      {formatMinutesVerbose(log.durationMinutes)}
                      {log.quantity
                        ? ` (${log.quantity} ${hobby?.unitLabel ?? ''})`
                        : ''}
                    </Text>
                    <Text
                      style={[styles.tinyText, { color: theme.textTertiary }]}
                    >
                      {formatLocalDate(log.date)} · Mood {log.moodRating}/5
                      {log.reflection ? ` · ${log.reflection}` : ''}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => deleteHobbySession(log.id)}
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

      {/* Add Milestone Modal */}
      <Modal
        visible={Boolean(msHobby)}
        transparent
        animationType="slide"
        onRequestClose={() => setMsHobby(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setMsHobby(null)}
          />
          <Card style={styles.modalBox} padding="lg">
            <Text style={[styles.heading, { color: theme.textPrimary }]}>
              New Milestone · {msHobby?.name}
            </Text>
            <Input
              label="Milestone Goal"
              placeholder="e.g. Finish 300 pages, Learn 5 songs"
              value={msTitle}
              onChangeText={setMsTitle}
              autoFocus
            />
            <Input
              label={`Target (${msHobby?.unitLabel ?? 'units'})`}
              keyboardType="number-pad"
              placeholder="30"
              value={msTarget}
              onChangeText={setMsTarget}
            />
            <Button label="Add Milestone" onPress={saveMilestone} />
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
  emptyCard: {
    alignItems: 'flex-start',
    gap: Space.md,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  hobbyCard: {
    gap: Space.md,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hobbyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  iconBtn: {
    padding: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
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
  xpText: {
    fontSize: 11,
  },
  msBox: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 6,
  },
  msTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  chkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  chkDone: {
    width: 14,
    height: 14,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  freezeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 34,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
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
});
