import { ArrowRight, CheckCircle2, Flame, Plus, Sun, Timer } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { MetricCard } from '@/components/ui/MetricCard';
import { formatLocalDate, getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import { toggleTaskCompleted } from '../storage/store';
import type {
  HobbyProfile,
  TodoHobbyStoreData,
  TodoTask,
} from '../types/tracker';
import {
  computeHobbyStreakStats,
  formatMinutesVerbose,
} from '../utils/tracker';
import { TaskRow } from './TaskRow';
import { TrackerIcon } from './TrackerIcon';

interface MyDaySectionProps {
  data: TodoHobbyStoreData;
  onAddTask: (opts?: { myDay?: boolean }) => void;
  onEditTask: (task: TodoTask) => void;
  onLogHobby: (hobby: HobbyProfile) => void;
  onGoToFocus: () => void;
  onGoToTasks: () => void;
}

export function MyDaySection({
  data,
  onAddTask,
  onEditTask,
  onLogHobby,
  onGoToFocus,
  onGoToTasks,
}: MyDaySectionProps) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();

  const projectMap = useMemo(
    () => Object.fromEntries(data.projects.map((p) => [p.id, p])),
    [data.projects]
  );

  const myDayTasks = useMemo(
    () =>
      data.tasks
        .filter((t) => t.isMyDay || t.dueDate === today)
        .sort((a, b) => {
          if (a.status === 'done' && b.status !== 'done') return 1;
          if (a.status !== 'done' && b.status === 'done') return -1;
          if (a.isTopPriority !== b.isTopPriority) return a.isTopPriority ? -1 : 1;
          return a.priority.localeCompare(b.priority);
        }),
    [data.tasks, today]
  );

  const openPendingCount = useMemo(
    () => data.tasks.filter((t) => t.status !== 'done').length,
    [data.tasks]
  );

  const doneTodayCount = useMemo(
    () =>
      data.tasks.filter(
        (t) =>
          t.status === 'done' &&
          t.completedAt &&
          t.completedAt.startsWith(today)
      ).length,
    [data.tasks, today]
  );

  const focusMinutesToday = useMemo(
    () =>
      data.focusHistory
        .filter((f) => f.completedAt.startsWith(today))
        .reduce((sum, f) => sum + f.durationMinutes, 0),
    [data.focusHistory, today]
  );

  const focusGoal = Math.max(15, data.preferences.dailyFocusGoalMin || 60);
  const focusPct = Math.min(100, Math.round((focusMinutesToday / focusGoal) * 100));

  return (
    <View style={styles.root}>
      {/* Summary KPIs */}
      <View style={styles.kpiRow}>
        <MetricCard
          style={{ flex: 1 }}
          label="Open Tasks"
          value={String(openPendingCount)}
          supportingText={`${doneTodayCount} completed today`}
          icon={<Sun size={16} color={theme.utility.warning.text} />}
        />
        <MetricCard
          style={{ flex: 1 }}
          label="Focus Today"
          value={formatMinutesVerbose(focusMinutesToday)}
          supportingText={`${focusPct}% of ${focusGoal}m goal`}
          icon={<Timer size={16} color={theme.fgBrandPrimary} />}
        />
      </View>

      {/* Focus Goal Progress Banner */}
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              {formatLocalDate(today)}
            </Text>
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              Daily focus goal: {formatMinutesVerbose(focusMinutesToday)} /{' '}
              {formatMinutesVerbose(focusGoal)}
            </Text>
          </View>
          <Button
            label="Focus Timer"
            size="sm"
            hierarchy="secondary-color"
            onPress={onGoToFocus}
            iconLeading={<Timer size={14} color={theme.utility.brand.text} />}
          />
        </View>
        <View style={[styles.track, { backgroundColor: theme.bgTertiary }]}>
          <View
            style={[
              styles.fill,
              {
                backgroundColor: theme.bgBrandSolid,
                width: `${focusPct}%`,
              },
            ]}
          />
        </View>
      </Card>

      {/* My Day & Due Today Tasks */}
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Flame size={16} color={theme.utility.error.text} />
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              My Day ({myDayTasks.length})
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Button
              label="Add"
              size="sm"
              hierarchy="primary"
              onPress={() => onAddTask({ myDay: true })}
              iconLeading={<Plus size={13} color={Palette.white} />}
            />
          </View>
        </View>

        {myDayTasks.length === 0 ? (
          <View style={{ gap: Space.md, alignItems: 'flex-start' }}>
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              No tasks scheduled for My Day yet. Pick priorities from Tasks or add one here.
            </Text>
            <Button
              label="Browse All Tasks"
              size="sm"
              hierarchy="secondary-gray"
              onPress={onGoToTasks}
              iconTrailing={<ArrowRight size={14} color={theme.textSecondary} />}
            />
          </View>
        ) : (
          <View style={{ gap: Space.sm }}>
            {myDayTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                project={projectMap[task.projectId]}
                todayIso={today}
                onToggleComplete={() => toggleTaskCompleted(task.id, today)}
                onPress={() => onEditTask(task)}
              />
            ))}
          </View>
        )}
      </Card>

      {/* Today's Hobby Check-In */}
      <Card style={styles.card}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Hobby Check-In ({data.hobbies.length})
        </Text>
        {data.hobbies.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Add hobbies in the Hobbies tab to build consistent weekly streaks.
          </Text>
        ) : (
          <View style={{ gap: Space.sm }}>
            {data.hobbies.map((hobby) => {
              const stats = computeHobbyStreakStats(
                hobby,
                data.hobbySessions,
                today,
                data.preferences.weekStartsOn
              );
              const util = theme.utility[hobby.color] ?? theme.utility.brand;
              return (
                <Pressable
                  key={hobby.id}
                  onPress={() => onLogHobby(hobby)}
                  style={({ pressed }) => [
                    styles.hobbyQuickRow,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: util.bg, borderColor: util.border },
                    ]}
                  >
                    <TrackerIcon name={hobby.icon} size={16} color={util.text} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={[styles.hobbyName, { color: theme.textPrimary }]}
                    >
                      {hobby.name}
                    </Text>
                    <Text
                      style={[styles.tinyText, { color: theme.textTertiary }]}
                    >
                      {stats.sessionsThisWeek}/{hobby.weeklyFrequencyTarget} this week ·{' '}
                      {stats.currentWeekStreak}w streak
                    </Text>
                  </View>
                  {stats.loggedToday ? (
                    <Badge
                      label="Done Today"
                      color="success"
                      size="sm"
                      dot
                    />
                  ) : (
                    <View
                      style={[
                        styles.logPill,
                        {
                          backgroundColor: theme.utility.brand.bg,
                          borderColor: theme.utility.brand.border,
                        },
                      ]}
                    >
                      <CheckCircle2 size={13} color={theme.utility.brand.text} />
                      <Text
                        style={[
                          styles.logPillText,
                          { color: theme.utility.brand.text },
                        ]}
                      >
                        Log
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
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
  kpiRow: {
    flexDirection: 'row',
    gap: Space.md,
  },
  card: {
    gap: Space.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  tinyText: {
    fontSize: 12,
  },
  track: {
    height: 7,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  hobbyQuickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.md,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hobbyName: {
    fontSize: 14,
    fontWeight: '600',
  },
  logPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 5,
  },
  logPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
