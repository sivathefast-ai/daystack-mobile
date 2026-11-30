import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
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
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { getCurrentMonthKey, getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { ChartBarColors, Radius, Space } from '@/theme/tokens';
import {
  addBudgetItem,
  addSavingsGoal,
  addSubscriptionItem,
  deleteBudgetItem,
  deleteSavingsGoal,
  deleteSubscriptionItem,
  logGoalContribution,
  recordSubscriptionPayment,
} from '../storage/store';
import type {
  FinanceProfileData,
  RecurrenceFrequency,
  Transaction,
} from '../types/finance';
import {
  computeCategorySpending,
  computeRecurringSummary,
  evaluateBudgetProgress,
  evaluateGoalProgress,
  formatMoney,
} from '../utils/finance';
import { BreakdownDetailModal } from './BreakdownDetailModal';
import { FinanceIcon } from './FinanceIcon';

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y || 2026, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y || 2026, (m || 1) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function PlanningAnalyticsSection({
  data,
  onEditTransaction,
}: {
  data: FinanceProfileData;
  onEditTransaction?: (tx: Transaction) => void;
}) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();
  const currentMonthKey = getCurrentMonthKey();
  const { currency, privacyMode } = data.preferences;

  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
  const [detailTarget, setDetailTarget] = useState<
    | { kind: 'category'; categoryId: string }
    | { kind: 'budget'; budgetId: string }
    | null
  >(null);

  const [budgetModal, setBudgetModal] = useState(false);
  const [bdgName, setBdgName] = useState('');
  const [bdgAmt, setBdgAmt] = useState('');
  const [bdgCatId, setBdgCatId] = useState('food');

  const [goalModal, setGoalModal] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  const [subModal, setSubModal] = useState(false);
  const [subName, setSubName] = useState('');
  const [subAmt, setSubAmt] = useState('');
  const [subFreq, setSubFreq] = useState<RecurrenceFrequency>('monthly');

  const budgetEvals = useMemo(
    () =>
      data.budgets.map((b) =>
        evaluateBudgetProgress(b, data.transactions, today, data.preferences)
      ),
    [data.budgets, data.transactions, today, data.preferences]
  );

  const categoryBreakdown = useMemo(
    () => computeCategorySpending(data, selectedMonth),
    [data, selectedMonth]
  );

  const monthTotalSpend = useMemo(
    () =>
      Math.round(
        categoryBreakdown.reduce((sum, item) => sum + item.total, 0) * 100
      ) / 100,
    [categoryBreakdown]
  );

  const selectedCategoryDetail = useMemo(() => {
    if (detailTarget?.kind !== 'category') return null;
    const entry = categoryBreakdown.find(
      (c) => c.category.id === detailTarget.categoryId
    );
    if (!entry) return null;
    const txs = data.transactions
      .filter(
        (tx) =>
          tx.type === 'expense' &&
          tx.date.startsWith(selectedMonth) &&
          tx.categoryId === entry.category.id
      )
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      );
    const matchingBudgets = budgetEvals.filter(
      (ev) =>
        ev.budget.categoryIds.length === 0 ||
        ev.budget.categoryIds.includes(entry.category.id)
    );
    return { entry, txs, matchingBudgets };
  }, [detailTarget, categoryBreakdown, data.transactions, selectedMonth, budgetEvals]);

  const selectedBudgetDetail = useMemo(() => {
    if (detailTarget?.kind !== 'budget') return null;
    const ev = budgetEvals.find((b) => b.budget.id === detailTarget.budgetId);
    if (!ev) return null;
    const catSet = new Set(ev.budget.categoryIds);
    const txs = data.transactions
      .filter(
        (tx) =>
          tx.type === 'expense' &&
          tx.date >= ev.startDate &&
          tx.date <= ev.endDate &&
          (catSet.size === 0 || catSet.has(tx.categoryId))
      )
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      );
    return { ev, txs };
  }, [detailTarget, budgetEvals, data.transactions]);

  const recurringSummary = useMemo(
    () => computeRecurringSummary(data.subscriptions),
    [data.subscriptions]
  );

  const createBudget = () => {
    const amt = Number(bdgAmt);
    if (!bdgName.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addBudgetItem({
      name: bdgName.trim(),
      amount: amt,
      period: 'monthly',
      categoryIds: [bdgCatId],
    });
    setBdgName('');
    setBdgAmt('');
    setBudgetModal(false);
  };

  const createGoal = () => {
    const target = Number(goalTarget);
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) return;
    addSavingsGoal({ name: goalName.trim(), targetAmount: target });
    setGoalName('');
    setGoalTarget('');
    setGoalModal(false);
  };

  const createSub = () => {
    const amt = Number(subAmt);
    if (!subName.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addSubscriptionItem({
      name: subName.trim(),
      amount: amt,
      frequency: subFreq,
      nextDueDate: today,
      accountId: data.accounts[0]?.id ?? 'acc-checking',
      categoryId: 'subscriptions',
    });
    setSubName('');
    setSubAmt('');
    setSubModal(false);
  };

  return (
    <View style={styles.root}>
      {/* Category Spend Breakdown */}
      <Card style={styles.sectionCard}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Category Breakdown
            </Text>
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              {formatMonthLabel(selectedMonth)} · Total{' '}
              {formatMoney(monthTotalSpend, currency, privacyMode)}
            </Text>
          </View>
          <View style={styles.monthNav}>
            <Pressable
              onPress={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
              hitSlop={8}
              style={[
                styles.monthBtn,
                {
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.borderSecondary,
                },
              ]}
              accessibilityLabel="Previous month"
            >
              <ChevronLeft size={16} color={theme.textSecondary} />
            </Pressable>
            <Pressable
              disabled={selectedMonth >= currentMonthKey}
              onPress={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
              hitSlop={8}
              style={[
                styles.monthBtn,
                {
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.borderSecondary,
                  opacity: selectedMonth >= currentMonthKey ? 0.4 : 1,
                },
              ]}
              accessibilityLabel="Next month"
            >
              <ChevronRight size={16} color={theme.textSecondary} />
            </Pressable>
          </View>
        </View>
        {categoryBreakdown.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            No expenses recorded for {formatMonthLabel(selectedMonth)}.
          </Text>
        ) : (
          <View style={{ gap: Space.md }}>
            {categoryBreakdown.map(({ category, total, sharePercent, count }) => {
              const barColor =
                ChartBarColors[category.barColorVar] ?? theme.bgBrandSolid;
              return (
                <Pressable
                  key={category.id}
                  onPress={() =>
                    setDetailTarget({ kind: 'category', categoryId: category.id })
                  }
                  style={({ pressed }) => [
                    styles.breakdownRow,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                >
                  <View style={styles.headerRow}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        flex: 1,
                      }}
                    >
                      <FinanceIcon
                        name={category.icon}
                        size={15}
                        color={
                          theme.utility[category.badgeColor]?.text ??
                          theme.textSecondary
                        }
                      />
                      <Text
                        style={[styles.itemTitle, { color: theme.textPrimary }]}
                        numberOfLines={1}
                      >
                        {category.label}
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Text
                        style={[styles.itemAmount, { color: theme.textPrimary }]}
                      >
                        {formatMoney(total, currency, privacyMode)} (
                        {sharePercent}%)
                      </Text>
                      <ChevronRight size={15} color={theme.textQuaternary} />
                    </View>
                  </View>
                  <View style={[styles.track, { backgroundColor: theme.bgTertiary }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: barColor,
                          width: `${Math.min(100, sharePercent)}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
                    {count} transaction(s) · Tap for details
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>

      {/* Budgets */}
      <Card style={styles.sectionCard}>
        <View style={styles.headerRow}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Budgets ({budgetEvals.length})
          </Text>
          <Button
            label="Add Budget"
            size="sm"
            hierarchy="secondary-color"
            onPress={() => setBudgetModal(true)}
            iconLeading={<Plus size={14} color={theme.utility.brand.text} />}
          />
        </View>

        {budgetEvals.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Create category spending limits to monitor your month.
          </Text>
        ) : (
          <View style={{ gap: Space.lg }}>
            {budgetEvals.map((ev) => {
              const toneColor =
                ev.status === 'exceeded'
                  ? theme.bgErrorSolid
                  : ev.status === 'warning'
                    ? theme.bgWarningSolid
                    : theme.bgSuccessSolid;
              const badgeColor =
                ev.status === 'exceeded'
                  ? 'error'
                  : ev.status === 'warning'
                    ? 'warning'
                    : 'success';

              return (
                <Pressable
                  key={ev.budget.id}
                  onPress={() =>
                    setDetailTarget({ kind: 'budget', budgetId: ev.budget.id })
                  }
                  style={({ pressed }) => [
                    styles.breakdownRow,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                >
                  <View style={styles.headerRow}>
                    <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                      {ev.budget.name}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Badge label={`${ev.percentUsed}%`} color={badgeColor} size="sm" />
                      <Pressable
                        onPress={() => deleteBudgetItem(ev.budget.id)}
                        hitSlop={8}
                      >
                        <Trash2 size={15} color={theme.textQuaternary} />
                      </Pressable>
                      <ChevronRight size={15} color={theme.textQuaternary} />
                    </View>
                  </View>
                  <View style={[styles.track, { backgroundColor: theme.bgTertiary }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: toneColor,
                          width: `${Math.min(100, ev.percentUsed)}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {formatMoney(ev.actual, currency, privacyMode)} of{' '}
                    {formatMoney(ev.limit, currency, privacyMode)} ({ev.periodLabel}) · Tap for details
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>

      {/* Savings Goals */}
      <Card style={styles.sectionCard}>
        <View style={styles.headerRow}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Savings Goals ({data.goals.length})
          </Text>
          <Button
            label="Add Goal"
            size="sm"
            hierarchy="secondary-gray"
            onPress={() => setGoalModal(true)}
            iconLeading={<Plus size={14} color={theme.textSecondary} />}
          />
        </View>

        {data.goals.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Set target savings goals and log contributions directly.
          </Text>
        ) : (
          <View style={{ gap: Space.lg }}>
            {data.goals.map((goal) => {
              const prog = evaluateGoalProgress(goal, today);
              return (
                <View key={goal.id} style={{ gap: 8 }}>
                  <View style={styles.headerRow}>
                    <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                      {goal.name}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Badge
                        label={`${prog.percent}%`}
                        color={prog.isCompleted ? 'success' : 'brand'}
                        size="sm"
                      />
                      <Pressable onPress={() => deleteSavingsGoal(goal.id)}>
                        <Trash2 size={15} color={theme.textQuaternary} />
                      </Pressable>
                    </View>
                  </View>
                  <View style={[styles.track, { backgroundColor: theme.bgTertiary }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: prog.isCompleted
                            ? theme.bgSuccessSolid
                            : theme.bgBrandSolid,
                          width: `${prog.percent}%`,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.headerRow}>
                    <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                      {formatMoney(goal.savedAmount, currency, privacyMode)} /{' '}
                      {formatMoney(goal.targetAmount, currency, privacyMode)}
                    </Text>
                    <Button
                      label="+ $100"
                      size="sm"
                      hierarchy="secondary-color"
                      onPress={() =>
                        logGoalContribution(goal.id, 100, data.accounts[0]?.id)
                      }
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      {/* Subscriptions */}
      <Card style={styles.sectionCard}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Recurring & Bills
            </Text>
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              Est. {formatMoney(recurringSummary.monthlyAverage, currency, privacyMode)} / month
            </Text>
          </View>
          <Button
            label="Add Bill"
            size="sm"
            hierarchy="secondary-gray"
            onPress={() => setSubModal(true)}
            iconLeading={<Plus size={14} color={theme.textSecondary} />}
          />
        </View>

        {data.subscriptions.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Track recurring subscriptions and pay them in one tap.
          </Text>
        ) : (
          <View style={{ gap: Space.md }}>
            {data.subscriptions.map((sub) => (
              <View
                key={sub.id}
                style={[
                  styles.subRow,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                    {sub.name}
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {formatMoney(sub.amount, currency, privacyMode)} · {sub.frequency} · Due{' '}
                    {sub.nextDueDate}
                  </Text>
                </View>
                <Button
                  label="Pay"
                  size="sm"
                  hierarchy="secondary-color"
                  onPress={() => recordSubscriptionPayment(sub.id)}
                  iconLeading={<Check size={13} color={theme.utility.brand.text} />}
                />
                <Pressable onPress={() => deleteSubscriptionItem(sub.id)}>
                  <Trash2 size={15} color={theme.textQuaternary} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* Modals */}
      <Modal visible={budgetModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                New Monthly Budget
              </Text>
              <Pressable onPress={() => setBudgetModal(false)}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Input label="Budget Name" placeholder="e.g. Dining Out" value={bdgName} onChangeText={setBdgName} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {data.categories
                .filter((c) => c.kind === 'expense')
                .map((cat) => {
                  const active = bdgCatId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setBdgCatId(cat.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? theme.utility.brand.bg : theme.bgSecondary,
                          borderColor: active ? theme.utility.brand.border : theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '600', color: active ? theme.utility.brand.text : theme.textSecondary }}>
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
            </ScrollView>
            <Input label="Monthly Limit" keyboardType="numeric" placeholder="400" value={bdgAmt} onChangeText={setBdgAmt} />
            <Button label="Create Budget" onPress={createBudget} />
          </Card>
        </View>
      </Modal>

      <Modal visible={goalModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                New Savings Goal
              </Text>
              <Pressable onPress={() => setGoalModal(false)}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Input label="Goal Name" placeholder="e.g. Emergency Fund" value={goalName} onChangeText={setGoalName} />
            <Input label="Target Amount" keyboardType="numeric" placeholder="5000" value={goalTarget} onChangeText={setGoalTarget} />
            <Button label="Save Goal" onPress={createGoal} />
          </Card>
        </View>
      </Modal>

      <Modal visible={subModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                New Recurring Bill
              </Text>
              <Pressable onPress={() => setSubModal(false)}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Input label="Service Name" placeholder="e.g. Cloud Storage" value={subName} onChangeText={setSubName} />
            <Input label="Amount" keyboardType="numeric" placeholder="19.99" value={subAmt} onChangeText={setSubAmt} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['weekly', 'monthly', 'yearly'] as RecurrenceFrequency[]).map((f) => {
                const active = subFreq === f;
                return (
                  <Pressable
                    key={f}
                    onPress={() => setSubFreq(f)}
                    style={[
                      styles.chip,
                      {
                        flex: 1,
                        alignItems: 'center',
                        backgroundColor: active ? theme.utility.brand.bg : theme.bgSecondary,
                        borderColor: active ? theme.utility.brand.border : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: active ? theme.utility.brand.text : theme.textSecondary }}>
                      {f}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Button label="Add Subscription" onPress={createSub} />
          </Card>
        </View>
      </Modal>

      {/* Category Breakdown Detail Modal */}
      {selectedCategoryDetail ? (
        <BreakdownDetailModal
          visible
          title={selectedCategoryDetail.entry.category.label}
          subtitle={`${formatMonthLabel(selectedMonth)} · ${selectedCategoryDetail.entry.count} transaction(s)`}
          icon={selectedCategoryDetail.entry.category.icon}
          badgeColor={selectedCategoryDetail.entry.category.badgeColor}
          summaryMetrics={[
            {
              label: 'Total Spent',
              value: formatMoney(
                selectedCategoryDetail.entry.total,
                currency,
                privacyMode
              ),
            },
            {
              label: 'Share',
              value: `${selectedCategoryDetail.entry.sharePercent}%`,
            },
            {
              label: 'Avg / Txn',
              value: formatMoney(
                selectedCategoryDetail.entry.count > 0
                  ? selectedCategoryDetail.entry.total /
                      selectedCategoryDetail.entry.count
                  : 0,
                currency,
                privacyMode
              ),
            },
          ]}
          budgetSummaries={selectedCategoryDetail.matchingBudgets}
          onCreateBudget={() => {
            const cat = selectedCategoryDetail.entry.category;
            setBdgCatId(cat.id);
            setBdgName(cat.label);
            setDetailTarget(null);
            setBudgetModal(true);
          }}
          transactions={selectedCategoryDetail.txs}
          accounts={data.accounts}
          currency={currency}
          privacyMode={privacyMode}
          onSelectTransaction={onEditTransaction}
          onClose={() => setDetailTarget(null)}
        />
      ) : null}

      {/* Budget Breakdown Detail Modal */}
      {selectedBudgetDetail ? (
        <BreakdownDetailModal
          visible
          title={selectedBudgetDetail.ev.budget.name}
          subtitle={`${selectedBudgetDetail.ev.periodLabel} (${selectedBudgetDetail.ev.startDate} to ${selectedBudgetDetail.ev.endDate})`}
          icon={
            data.categories.find(
              (c) => c.id === selectedBudgetDetail.ev.budget.categoryIds[0]
            )?.icon ?? 'bar-chart'
          }
          badgeColor={
            selectedBudgetDetail.ev.status === 'exceeded'
              ? 'error'
              : selectedBudgetDetail.ev.status === 'warning'
                ? 'warning'
                : 'success'
          }
          summaryMetrics={[
            {
              label: 'Spent',
              value: formatMoney(
                selectedBudgetDetail.ev.actual,
                currency,
                privacyMode
              ),
            },
            {
              label: 'Limit',
              value: formatMoney(
                selectedBudgetDetail.ev.limit,
                currency,
                privacyMode
              ),
            },
            {
              label:
                selectedBudgetDetail.ev.remaining >= 0 ? 'Remaining' : 'Over',
              value: formatMoney(
                Math.abs(selectedBudgetDetail.ev.remaining),
                currency,
                privacyMode
              ),
              tone:
                selectedBudgetDetail.ev.status === 'exceeded'
                  ? 'error'
                  : selectedBudgetDetail.ev.status === 'warning'
                    ? 'warning'
                    : 'success',
            },
          ]}
          transactions={selectedBudgetDetail.txs}
          accounts={data.accounts}
          currency={currency}
          privacyMode={privacyMode}
          onSelectTransaction={onEditTransaction}
          onClose={() => setDetailTarget(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.xl,
  },
  sectionCard: {
    gap: Space.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  itemAmount: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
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
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  breakdownRow: {
    gap: 6,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  monthBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'center',
    padding: Space.xl,
  },
  modalBox: {
    gap: Space.lg,
  },
  chip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: 6,
  },
});
