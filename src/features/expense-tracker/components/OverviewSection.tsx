import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Landmark,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { MetricCard } from '@/components/ui/MetricCard';
import { formatLocalDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import { loadSampleProfileData } from '../storage/store';
import {
  ACCOUNT_KIND_META,
  type FinanceProfileData,
  type Transaction,
} from '../types/finance';
import {
  formatMoney,
  groupTransactionsByDate,
  resolveCategory,
  type DashboardMetrics,
} from '../utils/finance';
import { FinanceIcon } from './FinanceIcon';

interface OverviewSectionProps {
  data: FinanceProfileData;
  metrics: DashboardMetrics;
  onQuickAdd: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onGoToAccounts: () => void;
  onGoToTransactions: () => void;
}

export function OverviewSection({
  data,
  metrics,
  onQuickAdd,
  onEditTransaction,
  onGoToAccounts,
  onGoToTransactions,
}: OverviewSectionProps) {
  const { theme } = useDaystackTheme();
  const { currency, monthlyBudget, budgetWarningThreshold, privacyMode } =
    data.preferences;

  const budgetPercent =
    monthlyBudget > 0
      ? Math.min(999, Math.round((metrics.monthExpense / monthlyBudget) * 100))
      : 0;

  const budgetBarColor =
    budgetPercent > 100
      ? theme.bgErrorSolid
      : budgetPercent >= budgetWarningThreshold
        ? theme.bgWarningSolid
        : theme.bgBrandSolid;

  const maxChartValue = useMemo(
    () =>
      metrics.monthlySeries.reduce(
        (max, point) => Math.max(max, point.income, point.expense),
        0
      ),
    [metrics.monthlySeries]
  );

  const recentGroups = useMemo(
    () => groupTransactionsByDate(data.transactions.slice(0, 10)).slice(0, 4),
    [data.transactions]
  );

  const accountMap = useMemo(
    () => Object.fromEntries(data.accounts.map((a) => [a.id, a])),
    [data.accounts]
  );

  return (
    <View style={styles.root}>
      {/* Active Cycle Banner */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: Space.sm,
        }}
      >
        <Badge
          label={`Period: ${metrics.periodLabel}`}
          color={metrics.periodMode === 'calendar' ? 'gray' : 'brand'}
          size="sm"
        />
        <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
          {metrics.monthTransactionCount} txns · Change in Settings
        </Text>
      </View>

      {/* KPI 2x2 Grid */}
      <View style={styles.kpiGrid}>
        <MetricCard
          style={styles.kpiItem}
          label="Net Worth"
          value={formatMoney(metrics.netWorth, currency, privacyMode, true)}
          supportingText={`Assets: ${formatMoney(metrics.totalAssets, currency, privacyMode, true)}`}
          icon={<Landmark size={16} color={theme.fgBrandPrimary} />}
        />
        <MetricCard
          style={styles.kpiItem}
          label="Total Balance"
          value={formatMoney(metrics.totalAccountBalance, currency, privacyMode, true)}
          supportingText={`${data.accounts.length} account(s)`}
          icon={<Wallet size={16} color={theme.fgBrandPrimary} />}
        />
        <MetricCard
          style={styles.kpiItem}
          label={metrics.periodMode === 'calendar' ? 'Month Income' : 'Period Income'}
          value={formatMoney(metrics.monthIncome, currency, privacyMode, true)}
          supportingText={`Net: ${metrics.monthNetCashflow >= 0 ? '+' : ''}${formatMoney(metrics.monthNetCashflow, currency, privacyMode, true)}`}
          icon={<ArrowDownLeft size={16} color={theme.fgSuccessPrimary} />}
        />
        <MetricCard
          style={styles.kpiItem}
          label={metrics.periodMode === 'calendar' ? 'Month Expense' : 'Period Expense'}
          value={formatMoney(metrics.monthExpense, currency, privacyMode, true)}
          supportingText={`Target: ${formatMoney(monthlyBudget, currency, privacyMode, true)}`}
          icon={<ArrowUpRight size={16} color={theme.fgErrorPrimary} />}
          footer={
            <View style={{ gap: 4 }}>
              <View style={[styles.progressTrack, { backgroundColor: theme.bgTertiary }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: budgetBarColor,
                      width: `${Math.min(100, budgetPercent)}%`,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                {budgetPercent}% used
              </Text>
            </View>
          }
        />
      </View>

      {/* Accounts Strip */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Accounts
          </Text>
          <Pressable onPress={onGoToAccounts}>
            <Text style={[styles.linkText, { color: theme.textBrandSecondary }]}>
              Manage
            </Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalCards}
        >
          {data.accounts.map((acc) => {
            const bal = metrics.accountBalances[acc.id] ?? acc.initialBalance;
            return (
              <Pressable key={acc.id} onPress={onGoToAccounts}>
                <Card style={styles.accountCard}>
                  <View style={styles.accountCardTop}>
                    <View
                      style={[
                        styles.accountIconBox,
                        {
                          backgroundColor: theme.bgSecondary,
                          borderColor: theme.borderSecondary,
                        },
                      ]}
                    >
                      <FinanceIcon
                        name={acc.icon}
                        size={17}
                        color={theme.fgBrandPrimary}
                      />
                    </View>
                    <Badge
                      label={ACCOUNT_KIND_META[acc.kind].label}
                      color={acc.color}
                      size="sm"
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.accountName, { color: theme.textTertiary }]}
                  >
                    {acc.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.accountBalance, { color: theme.textPrimary }]}
                  >
                    {formatMoney(bal, acc.currency, privacyMode)}
                  </Text>
                </Card>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Income vs Expense Monthly Trend */}
      <Card style={styles.chartCard}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Income vs. Expense
            </Text>
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              Recent 6-period cashflow comparison
            </Text>
          </View>
          <TrendingUp size={18} color={theme.fgQuaternary} />
        </View>

        <View style={[styles.chartBars, { borderBottomColor: theme.borderSecondary }]}>
          {metrics.monthlySeries.map((point) => {
            const incH =
              maxChartValue > 0
                ? Math.max(point.income > 0 ? 12 : 4, Math.round((point.income / maxChartValue) * 110))
                : 4;
            const expH =
              maxChartValue > 0
                ? Math.max(point.expense > 0 ? 12 : 4, Math.round((point.expense / maxChartValue) * 110))
                : 4;

            return (
              <View key={point.monthKey} style={styles.chartCol}>
                <View style={styles.chartPair}>
                  <View
                    style={[
                      styles.bar,
                      { height: incH, backgroundColor: Palette.success[500] },
                    ]}
                  />
                  <View
                    style={[
                      styles.bar,
                      { height: expH, backgroundColor: Palette.brand[600] },
                    ]}
                  />
                </View>
                <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
                  {point.label}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: Palette.success[500] }]} />
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>Income</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: Palette.brand[600] }]} />
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>Expense</Text>
          </View>
        </View>
      </Card>

      {/* Recent Transactions */}
      <Card style={styles.recentCard}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Recent Transactions
          </Text>
          {data.transactions.length > 0 ? (
            <Pressable onPress={onGoToTransactions}>
              <Text style={[styles.linkText, { color: theme.textBrandSecondary }]}>
                View All ({data.transactions.length})
              </Text>
            </Pressable>
          ) : null}
        </View>

        {recentGroups.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              No transactions yet
            </Text>
            <Text style={[styles.emptyDesc, { color: theme.textTertiary }]}>
              Log your first expense or income, or load sample data to explore Daystack Finance.
            </Text>
            <View style={styles.emptyActions}>
              <Button
                label="Add Transaction"
                size="sm"
                hierarchy="primary"
                onPress={onQuickAdd}
                iconLeading={<Plus size={14} color={Palette.white} />}
              />
              <Button
                label="Sample Data"
                size="sm"
                hierarchy="secondary-gray"
                onPress={loadSampleProfileData}
                iconLeading={<Sparkles size={14} color={theme.textSecondary} />}
              />
            </View>
          </View>
        ) : (
          <View style={{ gap: Space.lg }}>
            {recentGroups.map((group) => (
              <View key={group.date} style={{ gap: Space.sm }}>
                <View style={styles.dateRow}>
                  <Text style={[styles.dateLabel, { color: theme.textQuaternary }]}>
                    {formatLocalDate(group.date)}
                  </Text>
                  <Text style={[styles.dateLabel, { color: theme.textTertiary }]}>
                    {group.netTotal >= 0 ? '+' : ''}
                    {formatMoney(group.netTotal, currency, privacyMode)}
                  </Text>
                </View>

                {group.items.map((tx) => {
                  const cat = resolveCategory(data.categories, tx.categoryId);
                  const acc = accountMap[tx.accountId];
                  const isTransfer = tx.type === 'transfer';
                  const badgeUtil = isTransfer
                    ? theme.utility.gray
                    : theme.utility[cat.badgeColor] ?? theme.utility.gray;
                  const amountColor =
                    tx.type === 'income'
                      ? theme.textSuccessPrimary
                      : tx.type === 'transfer'
                        ? theme.textSecondary
                        : theme.textPrimary;

                  return (
                    <Pressable
                      key={tx.id}
                      onPress={() => onEditTransaction(tx)}
                      style={[
                        styles.txRow,
                        {
                          backgroundColor: theme.bgSecondary,
                          borderColor: theme.borderSecondary,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.txIcon,
                          {
                            backgroundColor: badgeUtil.bg,
                            borderColor: badgeUtil.border,
                          },
                        ]}
                      >
                        {isTransfer ? (
                          <ArrowLeftRight size={15} color={badgeUtil.text} />
                        ) : (
                          <FinanceIcon name={cat.icon} size={15} color={badgeUtil.text} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={[styles.txTitle, { color: theme.textPrimary }]}
                        >
                          {tx.title}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[styles.tinyText, { color: theme.textTertiary }]}
                        >
                          {isTransfer ? 'Transfer' : cat.label}
                          {acc ? ` · ${acc.name}` : ''}
                        </Text>
                      </View>
                      <Text style={[styles.txAmount, { color: amountColor }]}>
                        {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                        {formatMoney(tx.amount, acc?.currency ?? currency, privacyMode)}
                      </Text>
                    </Pressable>
                  );
                })}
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
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.md,
  },
  kpiItem: {
    width: '48%',
    flexGrow: 1,
  },
  progressTrack: {
    height: 6,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  sectionBlock: {
    gap: Space.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
  },
  horizontalCards: {
    gap: Space.md,
    paddingRight: Space.md,
  },
  accountCard: {
    width: 196,
    gap: Space.md,
  },
  accountCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  accountIconBox: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountName: {
    fontSize: 12,
    fontWeight: '500',
  },
  accountBalance: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  chartCard: {
    gap: Space.lg,
  },
  chartBars: {
    height: 145,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    borderBottomWidth: 1,
    paddingBottom: Space.md,
  },
  chartCol: {
    alignItems: 'center',
    gap: Space.xs,
  },
  chartPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  bar: {
    width: 11,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  legendRow: {
    flexDirection: 'row',
    gap: Space.xl,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  recentCard: {
    gap: Space.lg,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: Space.xl,
    gap: Space.md,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyActions: {
    flexDirection: 'row',
    gap: Space.md,
    marginTop: Space.xs,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dateLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  txIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tinyText: {
    fontSize: 12,
  },
});
