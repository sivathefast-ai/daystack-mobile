import {
  Check,
  CheckCircle2,
  Circle,
  Compass,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { MetricCard } from '@/components/ui/MetricCard';
import { getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  addTask,
  adjustLifeGoalProgress,
  toggleLifeGoalAchieved,
  toggleLifeGoalMilestone,
} from '../storage/store';
import {
  LIFE_GOAL_HORIZON_META,
  LIFE_GOAL_STATUS_META,
  type LifeGoalItem,
  type LifeGoalKind,
  type LifeGoalStatus,
  type TodoHobbyStoreData,
} from '../types/tracker';

interface GoalsBucketSectionProps {
  data: TodoHobbyStoreData;
  onAddGoal: (defaultKind?: LifeGoalKind) => void;
  onEditGoal: (goal: LifeGoalItem) => void;
}

export function GoalsBucketSection({
  data,
  onAddGoal,
  onEditGoal,
}: GoalsBucketSectionProps) {
  const { theme } = useDaystackTheme();
  const todayIso = getTodayIsoDate();

  const [kindFilter, setKindFilter] = useState<'all' | LifeGoalKind>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | LifeGoalStatus>('all');
  const [query, setQuery] = useState('');
  const [taskToast, setTaskToast] = useState<string | null>(null);

  const goals = useMemo(() => data.lifeGoals ?? [], [data.lifeGoals]);

  const stats = useMemo(() => {
    const total = goals.length;
    const achieved = goals.filter((g) => g.status === 'achieved').length;
    const bucketCount = goals.filter((g) => g.kind === 'bucket_list').length;
    const lifetimeCount = goals.filter(
      (g) => g.kind === 'lifetime_goal'
    ).length;
    const pct = total > 0 ? Math.round((achieved / total) * 100) : 0;
    return { total, achieved, bucketCount, lifetimeCount, pct };
  }, [goals]);

  const filteredGoals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return goals.filter((g) => {
      if (kindFilter !== 'all' && g.kind !== kindFilter) return false;
      if (statusFilter !== 'all' && g.status !== statusFilter) return false;
      if (q) {
        const hay = `${g.title} ${g.category} ${g.location ?? ''} ${g.why ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [goals, kindFilter, statusFilter, query]);

  const handleTurnIntoTask = (goal: LifeGoalItem) => {
    const nextStep = goal.milestones.find((m) => !m.completed);
    const defaultProjId = data.projects[0]?.id ?? 'proj-inbox';
    const taskTitle = nextStep
      ? `${nextStep.title} (${goal.title})`
      : `Work toward: ${goal.title}`;

    addTask({
      title: taskTitle,
      notes: goal.why,
      projectId: defaultProjId,
      priority: 'p2',
      status: 'todo',
      dueDate: todayIso,
      tags: [goal.kind === 'bucket_list' ? 'bucket-list' : 'life-goal'],
      subtasks: [],
      recurrence: { kind: 'none' },
      isMyDay: true,
      isTopPriority: false,
    });
    setTaskToast(`Added "${taskTitle}" to My Day / Tasks.`);
  };

  return (
    <View style={styles.root}>
      {/* KPIs */}
      <View style={styles.kpiRow}>
        <MetricCard
          style={{ flex: 1 }}
          label="Achieved"
          value={`${stats.achieved} / ${stats.total}`}
          supportingText={`${stats.pct}% completed`}
          icon={<Trophy size={16} color={theme.utility.success.text} />}
        />
        <MetricCard
          style={{ flex: 1 }}
          label="Dreams & Goals"
          value={String(stats.total)}
          supportingText={`${stats.bucketCount} bucket · ${stats.lifetimeCount} lifetime`}
          icon={<Compass size={16} color={theme.utility.indigo.text} />}
        />
      </View>

      {/* Filter & Quick Add */}
      <Card style={styles.filterCard}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Bucket List & Lifetime Goals
            </Text>
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              Capture once-in-a-lifetime experiences and long-term milestones
            </Text>
          </View>
          <Button
            label="Add"
            size="sm"
            hierarchy="primary"
            onPress={() =>
              onAddGoal(kindFilter === 'lifetime_goal' ? 'lifetime_goal' : 'bucket_list')
            }
            iconLeading={<Plus size={14} color={Palette.white} />}
          />
        </View>

        {/* Progress track */}
        {stats.total > 0 ? (
          <View
            style={[
              styles.progressTrack,
              { backgroundColor: theme.bgSecondary },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.min(100, Math.max(4, stats.pct))}%`,
                  backgroundColor: Palette.success[500],
                },
              ]}
            />
          </View>
        ) : null}

        {/* Kind Filter */}
        <View style={styles.segmentTrack}>
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'bucket_list', label: 'Bucket List' },
              { id: 'lifetime_goal', label: 'Lifetime Goals' },
            ] as { id: 'all' | LifeGoalKind; label: string }[]
          ).map((item) => {
            const active = kindFilter === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setKindFilter(item.id)}
                style={[
                  styles.segmentBtn,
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
                    styles.segmentText,
                    {
                      color: active
                        ? theme.utility.brand.text
                        : theme.textSecondary,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Status Pills */}
        <View style={styles.wrapRow}>
          {(
            [
              { id: 'all', label: 'All Status' },
              { id: 'in_progress', label: 'In Progress' },
              { id: 'dreaming', label: 'Dreaming' },
              { id: 'achieved', label: 'Achieved' },
            ] as { id: 'all' | LifeGoalStatus; label: string }[]
          ).map((item) => {
            const active = statusFilter === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setStatusFilter(item.id)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active
                      ? theme.utility.indigo.bg
                      : theme.bgSecondary,
                    borderColor: active
                      ? theme.utility.indigo.border
                      : theme.borderSecondary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    {
                      color: active
                        ? theme.utility.indigo.text
                        : theme.textTertiary,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Input
          placeholder="Search bucket list, places, or goals..."
          value={query}
          onChangeText={setQuery}
          leadingIcon={<Search size={15} color={theme.textPlaceholder} />}
        />

        {taskToast ? (
          <Pressable
            onPress={() => setTaskToast(null)}
            style={[
              styles.toastBanner,
              {
                backgroundColor: theme.utility.success.bg,
                borderColor: theme.utility.success.border,
              },
            ]}
          >
            <Check size={14} color={theme.utility.success.text} />
            <Text
              style={[
                styles.tinyText,
                { color: theme.utility.success.text, flex: 1, fontWeight: '600' },
              ]}
            >
              {taskToast}
            </Text>
          </Pressable>
        ) : null}
      </Card>

      {/* Goals List */}
      {filteredGoals.length === 0 ? (
        <Card style={styles.emptyCard} padding="lg">
          <Sparkles size={24} color={theme.fgBrandPrimary} />
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            No Goals Match Filter
          </Text>
          <Text
            style={[
              styles.tinyText,
              { color: theme.textTertiary, textAlign: 'center' },
            ]}
          >
            Add a place to visit, a skill to master, or a lifelong milestone you want to achieve.
          </Text>
          <Button
            label="Create First Goal"
            size="sm"
            hierarchy="primary"
            onPress={() => onAddGoal('bucket_list')}
            iconLeading={<Plus size={14} color={Palette.white} />}
          />
        </Card>
      ) : (
        <View style={{ gap: Space.md }}>
          {filteredGoals.map((goal) => {
            const achieved = goal.status === 'achieved';
            const statusMeta = LIFE_GOAL_STATUS_META[goal.status];
            const msDone = goal.milestones.filter((m) => m.completed).length;
            const msTotal = goal.milestones.length;
            const hasNumeric =
              goal.targetValue !== undefined && goal.targetValue > 0;
            const numPct = hasNumeric
              ? Math.min(
                  100,
                  Math.round(
                    ((goal.currentValue ?? 0) / (goal.targetValue ?? 1)) * 100
                  )
                )
              : msTotal > 0
                ? Math.round((msDone / msTotal) * 100)
                : achieved
                  ? 100
                  : 0;

            return (
              <Card key={goal.id} style={styles.goalCard}>
                {/* Header Row */}
                <View style={styles.goalTopRow}>
                  <Pressable
                    onPress={() => toggleLifeGoalAchieved(goal.id)}
                    hitSlop={8}
                    style={{ paddingTop: 2 }}
                  >
                    {achieved ? (
                      <CheckCircle2 size={22} color={Palette.success[500]} />
                    ) : (
                      <Circle size={22} color={theme.textQuaternary} />
                    )}
                  </Pressable>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.wrapRow}>
                      <Badge
                        label={
                          goal.kind === 'bucket_list'
                            ? 'Bucket List'
                            : 'Lifetime Goal'
                        }
                        color={goal.color}
                        size="sm"
                      />
                      <Badge
                        label={statusMeta.label}
                        color={statusMeta.color}
                        size="sm"
                      />
                      <Badge
                        label={
                          goal.targetYear
                            ? String(goal.targetYear)
                            : LIFE_GOAL_HORIZON_META[goal.horizon].label
                        }
                        color="gray"
                        size="sm"
                      />
                    </View>
                    <Text
                      style={[
                        styles.goalTitle,
                        {
                          color: achieved
                            ? theme.textTertiary
                            : theme.textPrimary,
                          textDecorationLine: achieved ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {goal.title}
                    </Text>
                    <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                      {goal.category}
                      {goal.location ? ` · ${goal.location}` : ''}
                      {goal.achievedAt
                        ? ` · Achieved ${goal.achievedAt.slice(0, 10)}`
                        : ''}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => onEditGoal(goal)}
                    hitSlop={8}
                    style={[
                      styles.iconBtn,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <Pencil size={14} color={theme.textSecondary} />
                  </Pressable>
                </View>

                {goal.why ? (
                  <Text
                    style={[
                      styles.whyText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    &ldquo;{goal.why}&rdquo;
                  </Text>
                ) : null}

                {/* Quantitative Counter + Progress Bar */}
                {hasNumeric ? (
                  <View
                    style={[
                      styles.numericBox,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.rowBetween}>
                        <Text
                          style={[
                            styles.tinyText,
                            { color: theme.textSecondary, fontWeight: '700' },
                          ]}
                        >
                          {goal.currentValue ?? 0} / {goal.targetValue}{' '}
                          {goal.unitLabel ?? ''}
                        </Text>
                        <Text
                          style={[
                            styles.tinyText,
                            { color: theme.fgBrandPrimary, fontWeight: '700' },
                          ]}
                        >
                          {numPct}%
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.progressTrack,
                          { backgroundColor: theme.bgPrimary },
                        ]}
                      >
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${Math.max(3, numPct)}%`,
                              backgroundColor: achieved
                                ? Palette.success[500]
                                : theme.fgBrandPrimary,
                            },
                          ]}
                        />
                      </View>
                    </View>
                    <View style={styles.stepperRow}>
                      <Pressable
                        onPress={() => adjustLifeGoalProgress(goal.id, -1)}
                        style={[
                          styles.stepBtn,
                          {
                            backgroundColor: theme.bgPrimary,
                            borderColor: theme.borderSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={{ color: theme.textPrimary, fontWeight: '700' }}
                        >
                          -1
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => adjustLifeGoalProgress(goal.id, 1)}
                        style={[
                          styles.stepBtn,
                          {
                            backgroundColor: theme.utility.brand.bg,
                            borderColor: theme.utility.brand.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: theme.utility.brand.text,
                            fontWeight: '700',
                          }}
                        >
                          +1
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {/* Stepping-Stone Milestones */}
                {msTotal > 0 ? (
                  <View style={{ gap: 5 }}>
                    <Text
                      style={[
                        styles.tinyText,
                        { color: theme.textTertiary, fontWeight: '700' },
                      ]}
                    >
                      Milestones ({msDone}/{msTotal})
                    </Text>
                    {goal.milestones.map((ms) => (
                      <Pressable
                        key={ms.id}
                        onPress={() => toggleLifeGoalMilestone(goal.id, ms.id)}
                        style={[
                          styles.msCheckRow,
                          {
                            backgroundColor: theme.bgSecondary,
                            borderColor: theme.borderSecondary,
                          },
                        ]}
                      >
                        {ms.completed ? (
                          <CheckCircle2
                            size={15}
                            color={Palette.success[500]}
                          />
                        ) : (
                          <Circle size={15} color={theme.textQuaternary} />
                        )}
                        <Text
                          style={[
                            styles.msCheckText,
                            {
                              color: ms.completed
                                ? theme.textTertiary
                                : theme.textPrimary,
                              textDecorationLine: ms.completed
                                ? 'line-through'
                                : 'none',
                            },
                          ]}
                        >
                          {ms.title}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {/* Footer Actions */}
                <View style={styles.goalFooterRow}>
                  <Pressable
                    onPress={() => handleTurnIntoTask(goal)}
                    style={[
                      styles.actionChip,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <Target size={12} color={theme.fgBrandPrimary} />
                    <Text
                      style={[
                        styles.actionChipText,
                        { color: theme.textPrimary },
                      ]}
                    >
                      + Add Step to My Day
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => toggleLifeGoalAchieved(goal.id)}
                    style={[
                      styles.actionChip,
                      {
                        backgroundColor: achieved
                          ? theme.bgSecondary
                          : theme.utility.success.bg,
                        borderColor: achieved
                          ? theme.borderSecondary
                          : theme.utility.success.border,
                      },
                    ]}
                  >
                    <Check
                      size={12}
                      color={
                        achieved
                          ? theme.textSecondary
                          : theme.utility.success.text
                      }
                    />
                    <Text
                      style={[
                        styles.actionChipText,
                        {
                          color: achieved
                            ? theme.textSecondary
                            : theme.utility.success.text,
                        },
                      ]}
                    >
                      {achieved ? 'Reopen' : 'Mark Achieved'}
                    </Text>
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      )}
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
  filterCard: {
    gap: Space.md,
  },
  rowBetween: {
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
  progressTrack: {
    height: 7,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  segmentTrack: {
    flexDirection: 'row',
    gap: Space.xs,
  },
  segmentBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingVertical: 7,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterPill: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Space.md,
    paddingVertical: 5,
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space.md,
    paddingVertical: 7,
  },
  emptyCard: {
    alignItems: 'center',
    gap: Space.md,
  },
  goalCard: {
    gap: Space.md,
  },
  goalTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.sm,
  },
  goalTitle: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whyText: {
    fontSize: 12,
    fontStyle: 'italic',
    lineHeight: 17,
  },
  numericBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stepBtn: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  msCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space.md,
    paddingVertical: 7,
  },
  msCheckText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  goalFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Space.sm,
    flexWrap: 'wrap',
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
  },
  actionChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
