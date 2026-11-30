import { Check, Flame, Repeat, Square, Sun } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { formatLocalDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import {
  PRIORITY_META,
  type TaskProject,
  type TodoTask,
} from '../types/tracker';
import { formatMinutesVerbose, getSubtaskProgress } from '../utils/tracker';

interface TaskRowProps {
  task: TodoTask;
  project?: TaskProject;
  todayIso: string;
  onToggleComplete: () => void;
  onPress: () => void;
}

export function TaskRow({
  task,
  project,
  todayIso,
  onToggleComplete,
  onPress,
}: TaskRowProps) {
  const { theme } = useDaystackTheme();
  const done = task.status === 'done';
  const prio = PRIORITY_META[task.priority];
  const subProg = getSubtaskProgress(task);
  const overdue =
    !done && Boolean(task.dueDate) && task.dueDate! < todayIso;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: theme.bgPrimary,
          borderColor: theme.borderSecondary,
          opacity: pressed ? 0.78 : done ? 0.68 : 1,
        },
      ]}
    >
      <Pressable
        onPress={onToggleComplete}
        hitSlop={10}
        style={styles.checkBtn}
        accessibilityLabel={done ? 'Mark incomplete' : 'Mark complete'}
      >
        {done ? (
          <View
            style={[
              styles.checkedBox,
              {
                backgroundColor: theme.bgBrandSolid,
                borderColor: theme.bgBrandSolid,
              },
            ]}
          >
            <Check size={12} color="#FFFFFF" strokeWidth={3} />
          </View>
        ) : (
          <Square size={20} color={theme.utility[prio.badgeColor].text} />
        )}
      </Pressable>

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text
            style={[
              styles.title,
              {
                color: done ? theme.textQuaternary : theme.textPrimary,
                textDecorationLine: done ? 'line-through' : 'none',
              },
            ]}
            numberOfLines={2}
          >
            {task.title}
          </Text>
          {task.isTopPriority ? (
            <Flame size={14} color={theme.utility.error.text} />
          ) : null}
          {task.isMyDay ? (
            <Sun size={14} color={theme.utility.warning.text} />
          ) : null}
        </View>

        <View style={styles.metaRow}>
          <Badge label={prio.shortLabel} color={prio.badgeColor} size="sm" />
          {project ? (
            <Badge label={project.name} color={project.color} size="sm" />
          ) : null}
          {task.dueDate ? (
            <Text
              style={[
                styles.metaText,
                {
                  color: overdue
                    ? theme.textErrorPrimary
                    : theme.textTertiary,
                },
              ]}
            >
              {task.dueDate === todayIso ? 'Today' : formatLocalDate(task.dueDate)}
            </Text>
          ) : null}
          {subProg.total > 0 ? (
            <Text style={[styles.metaText, { color: theme.textTertiary }]}>
              {subProg.done}/{subProg.total} steps
            </Text>
          ) : null}
          {task.recurrence.kind !== 'none' ? (
            <Repeat size={11} color={theme.textQuaternary} />
          ) : null}
          {task.timeSpentMinutes > 0 ? (
            <Text style={[styles.metaText, { color: theme.fgBrandPrimary }]}>
              {formatMinutesVerbose(task.timeSpentMinutes)} focused
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.md,
    borderRadius: Radius.xl,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  checkBtn: {
    paddingTop: 2,
  },
  checkedBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '500',
  },
});
