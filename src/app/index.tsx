import { useRouter } from 'expo-router';
import {
  ArrowRight,
  CheckSquare,
  Dumbbell,
  FileText,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SmartEntryBar } from '@/components/smart-ai/SmartEntryBar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { MetricCard } from '@/components/ui/MetricCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { FinanceIcon } from '@/features/expense-tracker/components/FinanceIcon';
import { TransactionSheetModal } from '@/features/expense-tracker/components/TransactionSheetModal';
import {
  loadSampleProfileData,
  togglePrivacyMode,
  useFinanceState,
} from '@/features/expense-tracker/storage/store';
import { useNotesState } from '@/features/notes-knowledge-base/storage/store';
import { useTodoHobbyState } from '@/features/todo-hobby-tracker/storage/store';
import { useFitnessState } from '@/features/fitness-tracker/storage/store';
import {
  computeDashboardMetrics,
  formatMoney,
  resolveCategory,
} from '@/features/expense-tracker/utils/finance';
import { getCurrentMonthKey } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';

export default function HubHomeScreen() {
  const router = useRouter();
  const { theme } = useDaystackTheme();
  const { activeProfile, data, isHydrated } = useFinanceState();
  const { data: notesData, isHydrated: notesHydrated } = useNotesState();
  const { data: todoData, isHydrated: todoHydrated } = useTodoHobbyState();
  const { data: fitData, isHydrated: fitHydrated } = useFitnessState();
  const monthKey = getCurrentMonthKey();
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const activeNotesCount = useMemo(
    () => notesData.notes.filter((n) => !n.trashed).length,
    [notesData.notes]
  );

  const openTasksCount = useMemo(
    () => todoData.tasks.filter((t) => t.status !== 'done').length,
    [todoData.tasks]
  );

  const metrics = useMemo(
    () => computeDashboardMetrics(data, monthKey),
    [data, monthKey]
  );

  const recentTxs = useMemo(
    () =>
      [...data.transactions]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 4),
    [data.transactions]
  );

  const { currency, privacyMode } = data.preferences;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgSecondary }]}
    >
      <ScreenHeader
        title="Daystack"
        subtitle="Personal utility hub"
        privacyMode={privacyMode}
        onTogglePrivacy={togglePrivacyMode}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Hero Card */}
        <Card style={styles.heroCard} padding="lg">
          <View style={styles.heroTop}>
            <Badge label="4 Active Utilities" color="brand" size="sm" dot />
            <Badge label={`${activeProfile.name} Profile`} color={activeProfile.color} size="sm" />
          </View>
          <Text style={[styles.heroTitle, { color: theme.textPrimary }]}>
            Welcome to Daystack
          </Text>
          <Text style={[styles.heroSubtitle, { color: theme.textTertiary }]}>
            Offline-first mobile workspace built with the Daystack design system. All 4 utilities — Expense Tracker, Notes, To-Do & Fitness — are live.
          </Text>
          <View style={styles.heroActions}>
            <Button
              label="Log Expense"
              hierarchy="primary"
              onPress={() => setQuickAddOpen(true)}
              iconLeading={<Plus size={16} color={Palette.white} />}
              style={{ flex: 1 }}
            />
            <Button
              label="Open Tracker"
              hierarchy="secondary-gray"
              onPress={() => router.push('/expenses')}
              iconTrailing={<ArrowRight size={15} color={theme.textSecondary} />}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        {/* Smart AI Quick Log */}
        <SmartEntryBar />

        {/* Live Finance Snapshot */}
        <View style={styles.kpiRow}>
          <MetricCard
            style={{ flex: 1 }}
            label="Net Worth"
            value={
              isHydrated
                ? formatMoney(metrics.netWorth, currency, privacyMode, true)
                : '—'
            }
            supportingText={`${data.accounts.length} account(s)`}
            icon={<Wallet size={16} color={theme.fgBrandPrimary} />}
          />
          <MetricCard
            style={{ flex: 1 }}
            label="Month Spend"
            value={
              isHydrated
                ? formatMoney(metrics.monthExpense, currency, privacyMode, true)
                : '—'
            }
            supportingText={`${metrics.monthTransactionCount} tx this month`}
          />
        </View>

        {/* Utilities Section */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeading, { color: theme.textPrimary }]}>
            Your Utilities
          </Text>

          {/* Active: Expense Tracker */}
          <Pressable onPress={() => router.push('/expenses')}>
            <Card
              style={[
                styles.moduleCard,
                { borderColor: theme.utility.brand.border },
              ]}
            >
              <View style={styles.moduleLeft}>
                <View
                  style={[
                    styles.moduleIcon,
                    {
                      backgroundColor: theme.utility.brand.bg,
                      borderColor: theme.utility.brand.border,
                    },
                  ]}
                >
                  <Wallet size={20} color={theme.utility.brand.text} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.titleBadgeRow}>
                    <Text style={[styles.moduleName, { color: theme.textPrimary }]}>
                      Money & Expense Tracker
                    </Text>
                    <Badge label="Active" color="success" size="sm" dot />
                  </View>
                  <Text style={[styles.moduleDesc, { color: theme.textTertiary }]}>
                    Accounts, ledger, budgets, savings goals, recurring bills & loans.
                  </Text>
                </View>
              </View>
              <ArrowRight size={18} color={theme.utility.brand.text} />
            </Card>
          </Pressable>

          {/* Active: Notes & Knowledge Base */}
          <Pressable onPress={() => router.push('/notes')}>
            <Card
              style={[
                styles.moduleCard,
                { borderColor: theme.utility.purple.border },
              ]}
            >
              <View style={styles.moduleLeft}>
                <View
                  style={[
                    styles.moduleIcon,
                    {
                      backgroundColor: theme.utility.purple.bg,
                      borderColor: theme.utility.purple.border,
                    },
                  ]}
                >
                  <FileText size={20} color={theme.utility.purple.text} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.titleBadgeRow}>
                    <Text style={[styles.moduleName, { color: theme.textPrimary }]}>
                      Notes & Knowledge Base
                    </Text>
                    <Badge label="Active" color="success" size="sm" dot />
                  </View>
                  <Text style={[styles.moduleDesc, { color: theme.textTertiary }]}>
                    {notesHydrated
                      ? `${activeNotesCount} note(s) · ${notesData.folders.length} folders · Markdown & wiki-links.`
                      : 'Offline Markdown notes, checklists & wiki-links.'}
                  </Text>
                </View>
              </View>
              <ArrowRight size={18} color={theme.utility.purple.text} />
            </Card>
          </Pressable>

          {/* Active: To-Do, Habits & Focus */}
          <Pressable onPress={() => router.push('/todo')}>
            <Card
              style={[
                styles.moduleCard,
                { borderColor: theme.utility.blue.border },
              ]}
            >
              <View style={styles.moduleLeft}>
                <View
                  style={[
                    styles.moduleIcon,
                    {
                      backgroundColor: theme.utility.blue.bg,
                      borderColor: theme.utility.blue.border,
                    },
                  ]}
                >
                  <CheckSquare size={20} color={theme.utility.blue.text} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.titleBadgeRow}>
                    <Text style={[styles.moduleName, { color: theme.textPrimary }]}>
                      To-Do, Habits & Focus
                    </Text>
                    <Badge label="Active" color="success" size="sm" dot />
                  </View>
                  <Text style={[styles.moduleDesc, { color: theme.textTertiary }]}>
                    {todoHydrated
                      ? `${openTasksCount} open task(s) · ${todoData.hobbies.length} hobbies · Pomodoro focus timer.`
                      : 'My Day planner, hobbies & Pomodoro focus timer.'}
                  </Text>
                </View>
              </View>
              <ArrowRight size={18} color={theme.utility.blue.text} />
            </Card>
          </Pressable>

          {/* Active: Fitness & Workouts */}
          <Pressable onPress={() => router.push('/fitness')}>
            <Card
              style={[
                styles.moduleCard,
                { borderColor: theme.utility.success.border },
              ]}
            >
              <View style={styles.moduleLeft}>
                <View
                  style={[
                    styles.moduleIcon,
                    {
                      backgroundColor: theme.utility.success.bg,
                      borderColor: theme.utility.success.border,
                    },
                  ]}
                >
                  <Dumbbell size={20} color={theme.utility.success.text} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.titleBadgeRow}>
                    <Text style={[styles.moduleName, { color: theme.textPrimary }]}>
                      Fitness & Workouts
                    </Text>
                    <Badge label="Active" color="success" size="sm" dot />
                  </View>
                  <Text style={[styles.moduleDesc, { color: theme.textTertiary }]}>
                    {fitHydrated
                      ? `${fitData.workouts.length} workout(s) · ${fitData.routines.length} routines · ${fitData.exercises.length} exercises.`
                      : 'Workout logging, routines, streaks & volume progress.'}
                  </Text>
                </View>
              </View>
              <ArrowRight size={18} color={theme.utility.success.text} />
            </Card>
          </Pressable>
        </View>

        {/* Recent Activity Preview */}
        <Card style={styles.recentCard}>
          <View style={styles.recentHeader}>
            <Text style={[styles.sectionHeading, { color: theme.textPrimary }]}>
              Recent Activity
            </Text>
            <Pressable onPress={() => router.push('/expenses')}>
              <Text style={[styles.linkText, { color: theme.textBrandSecondary }]}>
                Open Ledger
              </Text>
            </Pressable>
          </View>

          {recentTxs.length === 0 ? (
            <View style={{ gap: Space.md, alignItems: 'flex-start' }}>
              <Text style={[styles.moduleDesc, { color: theme.textTertiary }]}>
                Your Expense Tracker ledger is empty. Load sample entries or add your first transaction.
              </Text>
              <Button
                label="Load Sample Finance Data"
                size="sm"
                hierarchy="secondary-color"
                onPress={loadSampleProfileData}
                iconLeading={<Sparkles size={14} color={theme.utility.brand.text} />}
              />
            </View>
          ) : (
            <View style={{ gap: Space.sm }}>
              {recentTxs.map((tx) => {
                const cat = resolveCategory(data.categories, tx.categoryId);
                const util = theme.utility[cat.badgeColor] ?? theme.utility.gray;
                return (
                  <View
                    key={tx.id}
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
                        { backgroundColor: util.bg, borderColor: util.border },
                      ]}
                    >
                      <FinanceIcon name={cat.icon} size={14} color={util.text} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={[styles.txTitle, { color: theme.textPrimary }]}
                      >
                        {tx.title}
                      </Text>
                      <Text style={[styles.txMeta, { color: theme.textTertiary }]}>
                        {cat.label} · {tx.date}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.txAmt,
                        {
                          color:
                            tx.type === 'income'
                              ? theme.textSuccessPrimary
                              : theme.textPrimary,
                        },
                      ]}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                      {formatMoney(tx.amount, currency, privacyMode)}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </Card>
      </ScrollView>

      <TransactionSheetModal
        visible={quickAddOpen}
        data={data}
        editingTransaction={null}
        onClose={() => setQuickAddOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: Space.xl,
    gap: Space.xl,
    paddingBottom: Space['4xl'],
  },
  heroCard: {
    gap: Space.md,
  },
  heroTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  heroActions: {
    flexDirection: 'row',
    gap: Space.md,
    marginTop: Space.xs,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: Space.md,
  },
  sectionBlock: {
    gap: Space.md,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
  },
  moduleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },
  moduleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    flex: 1,
  },
  moduleIcon: {
    width: 42,
    height: 42,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    flexWrap: 'wrap',
  },
  moduleName: {
    fontSize: 14,
    fontWeight: '700',
  },
  moduleDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  recentCard: {
    gap: Space.md,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  txIcon: {
    width: 30,
    height: 30,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  txMeta: {
    fontSize: 11,
  },
  txAmt: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
