import { BarChart3, CalendarDays, Trophy } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { MetricCard } from '@/components/ui/MetricCard';
import { getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import type { FitnessStoreData } from '../types/fitness';
import {
  buildActivityHeatmap,
  computeMuscleGroupWeeklySets,
  computeWeeklyTrendSeries,
  formatDurationVerbose,
  formatVolume,
  groupPRsByExercise,
  isDateInAnalyticsRange,
  toLocalDateKey,
  type AnalyticsDateRange,
  type GroupedPRMetric,
} from '../utils/fitness';

const DATE_RANGES: AnalyticsDateRange[] = ['1M', '3M', '6M', '1Y', 'ALL'];

export function AnalyticsPRsSection({ data }: { data: FitnessStoreData }) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();
  const [range, setRange] = useState<AnalyticsDateRange>('3M');
  const { weightUnit, weekStartsOn } = data.preferences;

  const exercisesMap = useMemo(
    () => new Map(data.exercises.map((e) => [e.id, e])),
    [data.exercises]
  );

  const filteredWorkouts = useMemo(
    () =>
      data.workouts.filter((w) =>
        isDateInAnalyticsRange(
          toLocalDateKey(w.completedAt ?? w.startedAt),
          today,
          range
        )
      ),
    [data.workouts, today, range]
  );

  const stats = useMemo(() => {
    const totalVol = filteredWorkouts.reduce(
      (sum, w) => sum + w.totalVolume,
      0
    );
    const totalDur = filteredWorkouts.reduce(
      (sum, w) => sum + w.durationSec,
      0
    );
    const avgDur =
      filteredWorkouts.length > 0
        ? Math.round(totalDur / filteredWorkouts.length)
        : 0;
    const allPrs = filteredWorkouts.flatMap((w) => w.prsAchieved);
    const groupedPrs = groupPRsByExercise(allPrs);
    return { totalVol, avgDur, allPrs, groupedPrs };
  }, [filteredWorkouts]);

  const heatmap = useMemo(
    () => buildActivityHeatmap(data.workouts, data.cardioLogs, today, 16),
    [data.workouts, data.cardioLogs, today]
  );

  const weeklySetsBalance = useMemo(
    () =>
      computeMuscleGroupWeeklySets(
        data.workouts,
        exercisesMap,
        today,
        weekStartsOn
      ).filter((item) => item.effectiveSets > 0),
    [data.workouts, exercisesMap, today, weekStartsOn]
  );

  const weeklyTrend = useMemo(
    () => computeWeeklyTrendSeries(data.workouts, today, range, weekStartsOn),
    [data.workouts, today, range, weekStartsOn]
  );

  const maxTrendVol = useMemo(
    () => Math.max(1, ...weeklyTrend.map((p) => p.volume)),
    [weeklyTrend]
  );

  return (
    <View style={styles.root}>
      {/* Range Filter */}
      <View style={styles.rangeRow}>
        {DATE_RANGES.map((r) => {
          const active = range === r;
          return (
            <Pressable
              key={r}
              onPress={() => setRange(r)}
              style={[
                styles.rangePill,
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
                  styles.rangeText,
                  {
                    color: active
                      ? theme.utility.brand.text
                      : theme.textSecondary,
                  },
                ]}
              >
                {r}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* KPIs */}
      <View style={styles.kpiRow}>
        <MetricCard
          style={{ flex: 1 }}
          label="Total Volume"
          value={formatVolume(stats.totalVol, weightUnit)}
          supportingText={`${filteredWorkouts.length} workout(s) · ${formatDurationVerbose(stats.avgDur)} avg`}
          icon={<BarChart3 size={16} color={theme.fgBrandPrimary} />}
        />
        <MetricCard
          style={{ flex: 1 }}
          label="PRs Hit"
          value={String(stats.allPrs.length)}
          supportingText={`Across ${range} window`}
          icon={<Trophy size={16} color={theme.utility.warning.text} />}
        />
      </View>

      {/* 16-Week Consistency Heatmap */}
      <Card style={styles.card}>
        <View style={styles.rowHeader}>
          <CalendarDays size={16} color={theme.fgBrandPrimary} />
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            16-Week Activity Heatmap
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.heatmapGrid}>
            {heatmap.map((col, cIdx) => (
              <View key={cIdx} style={styles.heatCol}>
                {col.map((cell) => {
                  const active = cell.count > 0;
                  const high = cell.count >= 2 || cell.volume >= 5000;
                  return (
                    <View
                      key={cell.dateKey}
                      style={[
                        styles.heatCell,
                        {
                          backgroundColor: high
                            ? theme.bgBrandSolid
                            : active
                              ? theme.utility.brand.border
                              : theme.bgTertiary,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
        <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
          Includes strength workouts & cardio logs over the last 16 weeks
        </Text>
      </Card>

      {/* Weekly Muscle Set Balance */}
      <Card style={styles.card}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          This Week’s Muscle Set Balance
        </Text>
        <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
          Target 10–20 effective sets/week (direct + 0.5× secondary sets)
        </Text>
        {weeklySetsBalance.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
            Complete working sets this week to see muscle volume distribution.
          </Text>
        ) : (
          <View style={{ gap: Space.sm }}>
            {weeklySetsBalance.map((item) => {
              const badgeColor =
                item.status === 'optimal'
                  ? 'success'
                  : item.status === 'high'
                    ? 'warning'
                    : 'blue';
              return (
                <View key={item.muscle} style={{ gap: 4 }}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.itemName, { color: theme.textPrimary }]}>
                      {item.muscle}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.tinyText, { color: theme.textSecondary }]}>
                        {item.effectiveSets} sets
                      </Text>
                      <Badge
                        label={item.status}
                        color={badgeColor}
                        size="sm"
                      />
                    </View>
                  </View>
                  <View
                    style={[styles.track, { backgroundColor: theme.bgTertiary }]}
                  >
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: theme.utility[badgeColor].text,
                          width: `${Math.min(100, Math.round((item.effectiveSets / 20) * 100))}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      {/* Weekly Volume Trend */}
      <Card style={styles.card}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Weekly Volume Trend
        </Text>
        {weeklyTrend.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
            No workout sessions in this range yet.
          </Text>
        ) : (
          <View style={{ gap: Space.sm }}>
            {weeklyTrend.map((pt) => (
              <View key={pt.weekKey} style={{ gap: 3 }}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.tinyText, { color: theme.textSecondary }]}>
                    Wk {pt.label} ({pt.sessions}x)
                  </Text>
                  <Text style={[styles.itemName, { color: theme.textPrimary }]}>
                    {formatVolume(pt.volume, weightUnit)}
                  </Text>
                </View>
                <View style={[styles.track, { backgroundColor: theme.bgTertiary }]}>
                  <View
                    style={[
                      styles.fill,
                      {
                        backgroundColor: theme.bgBrandSolid,
                        width: `${Math.round((pt.volume / maxTrendVol) * 100)}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* PR Trophy Wall */}
      <Card style={styles.card}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Personal Records Wall ({stats.groupedPrs.length})
        </Text>
        {stats.groupedPrs.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
            PRs are automatically recorded whenever you beat a past lift or set volume.
          </Text>
        ) : (
          <View style={styles.prCardList}>
            {stats.groupedPrs.map((group) => {
              const renderMetricCell = (
                label: string,
                metric: GroupedPRMetric | null
              ) => (
                <View style={styles.prGridCell}>
                  <Text
                    style={[styles.prCellLabel, { color: theme.textTertiary }]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                  {metric ? (
                    <View style={styles.prCellValueRow}>
                      <Badge
                        label={`${metric.value} ${metric.unit}`}
                        color="warning"
                        size="sm"
                        style={styles.prBadge}
                      />
                      <Text
                        style={[styles.prCellDate, { color: theme.textTertiary }]}
                        numberOfLines={1}
                      >
                        {metric.date}
                      </Text>
                    </View>
                  ) : (
                    <Text
                      style={[
                        styles.prEmptyVal,
                        { color: theme.textQuaternary },
                      ]}
                    >
                      —
                    </Text>
                  )}
                </View>
              );

              return (
                <View
                  key={group.exerciseKey}
                  style={[
                    styles.prGroupCard,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <Text
                    style={[styles.prExerciseTitle, { color: theme.textPrimary }]}
                    numberOfLines={2}
                  >
                    {group.exerciseName}
                  </Text>
                  <View
                    style={[
                      styles.prDivider,
                      { backgroundColor: theme.borderPrimary },
                    ]}
                  />
                  <View style={styles.prGrid}>
                    <View style={styles.prGridRow}>
                      {renderMetricCell('Heaviest Weight', group.heaviestWeight)}
                      {renderMetricCell('Best Est. 1RM', group.bestEst1RM)}
                    </View>
                    <View style={styles.prGridRow}>
                      {renderMetricCell('Best Set Volume', group.bestSetVolume)}
                      {renderMetricCell(
                        'Best Session Volume',
                        group.bestSessionVolume
                      )}
                    </View>
                    {group.extraPrs.length > 0 ? (
                      <View style={styles.prGridRow}>
                        {group.extraPrs
                          .slice(0, 2)
                          .map((extra) => (
                            <React.Fragment key={extra.kind}>
                              {renderMetricCell(extra.label, extra.metric)}
                            </React.Fragment>
                          ))}
                        {group.extraPrs.length === 1 ? (
                          <View style={styles.prGridCell} />
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                </View>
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
  rangeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  rangePill: {
    flex: 1,
    alignItems: 'center',
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingVertical: 7,
  },
  rangeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: Space.md,
  },
  card: {
    gap: Space.md,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  itemName: {
    fontSize: 13,
    fontWeight: '600',
  },
  heatmapGrid: {
    flexDirection: 'row',
    gap: 4,
    paddingVertical: 4,
  },
  heatCol: {
    gap: 4,
  },
  heatCell: {
    width: 14,
    height: 14,
    borderRadius: 3,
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
  prCardList: {
    gap: Space.lg,
  },
  prGroupCard: {
    borderRadius: Radius['2xl'],
    borderWidth: 1,
    padding: Space.xl,
    gap: Space.lg,
  },
  prExerciseTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  prDivider: {
    height: 1,
    width: '100%',
  },
  prGrid: {
    gap: Space.lg,
  },
  prGridRow: {
    flexDirection: 'row',
    gap: Space.lg,
  },
  prGridCell: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  prCellLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  prCellValueRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  prBadge: {
    maxWidth: '100%',
  },
  prCellDate: {
    fontSize: 11,
    fontWeight: '500',
  },
  prEmptyVal: {
    fontSize: 14,
    fontWeight: '600',
  },
});
