import {
  BarChart3,
  Landmark,
  LayoutDashboard,
  ListOrdered,
  Plus,
  Tags,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { getCurrentMonthKey } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  switchProfile,
  togglePrivacyMode,
  useFinanceState,
} from '../storage/store';
import type { Transaction } from '../types/finance';
import { computeDashboardMetrics } from '../utils/finance';
import { AccountsSection } from './AccountsSection';
import { CategoriesSection } from './CategoriesSection';
import { OverviewSection } from './OverviewSection';
import { PlanningAnalyticsSection } from './PlanningAnalyticsSection';
import { TransactionSheetModal } from './TransactionSheetModal';
import { TransactionsSection } from './TransactionsSection';

type ExpenseSection =
  | 'overview'
  | 'transactions'
  | 'accounts'
  | 'categories'
  | 'planning';

const SECTIONS: {
  id: ExpenseSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Ledger', icon: ListOrdered },
  { id: 'accounts', label: 'Accounts', icon: Landmark },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'planning', label: 'Plan & Stats', icon: BarChart3 },
];

export function ExpenseTrackerScreen() {
  const { theme } = useDaystackTheme();
  const { state, activeProfile, data, isHydrated } = useFinanceState();
  const monthKey = getCurrentMonthKey();

  const [section, setSection] = useState<ExpenseSection>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const metrics = useMemo(
    () => computeDashboardMetrics(data, monthKey),
    [data, monthKey]
  );

  const openQuickAdd = () => {
    setEditingTx(null);
    setModalOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setModalOpen(true);
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgSecondary }]}
    >
      <ScreenHeader
        title="Expense Tracker"
        subtitle={`${activeProfile.name} · ${data.preferences.currency}`}
        privacyMode={data.preferences.privacyMode}
        onTogglePrivacy={togglePrivacyMode}
      />

      {/* Profile Switcher + Segmented Section Nav */}
      <View
        style={[
          styles.navBar,
          {
            backgroundColor: theme.bgPrimary,
            borderBottomColor: theme.borderSecondary,
          },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.navScroll}
        >
          {state.profiles.map((prof) => {
            const isActive = prof.id === activeProfile.id;
            return (
              <Pressable key={prof.id} onPress={() => switchProfile(prof.id)}>
                <Badge
                  label={prof.name}
                  color={isActive ? prof.color : 'gray'}
                  size="sm"
                  dot={isActive}
                />
              </Pressable>
            );
          })}

          <View style={[styles.divider, { backgroundColor: theme.borderSecondary }]} />

          {SECTIONS.map((item) => {
            const active = section === item.id;
            const Icon = item.icon;
            return (
              <Pressable
                key={item.id}
                onPress={() => setSection(item.id)}
                style={[
                  styles.sectionTab,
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
                <Icon
                  size={14}
                  color={active ? theme.utility.brand.text : theme.textTertiary}
                />
                <Text
                  style={[
                    styles.sectionTabText,
                    {
                      color: active ? theme.utility.brand.text : theme.textSecondary,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {!isHydrated ? (
          <View style={{ gap: Space.md }}>
            <View
              style={[
                styles.skeleton,
                { backgroundColor: theme.bgPrimary, borderColor: theme.borderSecondary },
              ]}
            />
            <View
              style={[
                styles.skeleton,
                { backgroundColor: theme.bgPrimary, borderColor: theme.borderSecondary },
              ]}
            />
          </View>
        ) : section === 'overview' ? (
          <OverviewSection
            data={data}
            metrics={metrics}
            onQuickAdd={openQuickAdd}
            onEditTransaction={openEditTx}
            onGoToAccounts={() => setSection('accounts')}
            onGoToTransactions={() => setSection('transactions')}
          />
        ) : section === 'transactions' ? (
          <TransactionsSection
            data={data}
            onAdd={openQuickAdd}
            onEdit={openEditTx}
          />
        ) : section === 'accounts' ? (
          <AccountsSection data={data} metrics={metrics} />
        ) : section === 'categories' ? (
          <CategoriesSection data={data} />
        ) : (
          <PlanningAnalyticsSection data={data} onEditTransaction={openEditTx} />
        )}
      </ScrollView>

      {/* Floating Quick Add FAB */}
      <Pressable
        onPress={openQuickAdd}
        accessibilityLabel="Add Transaction"
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: Palette.brand[600],
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Plus size={24} color={Palette.white} />
      </Pressable>

      <TransactionSheetModal
        visible={modalOpen}
        data={data}
        editingTransaction={editingTx}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  navBar: {
    borderBottomWidth: 1,
    paddingVertical: Space.md,
  },
  navScroll: {
    alignItems: 'center',
    paddingHorizontal: Space.xl,
    gap: Space.sm,
  },
  divider: {
    width: 1,
    height: 18,
    marginHorizontal: Space.xs,
  },
  sectionTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: 6,
  },
  sectionTabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    padding: Space.xl,
    paddingBottom: 96,
  },
  skeleton: {
    height: 110,
    borderRadius: Radius.xl,
    borderWidth: 1,
  },
  fab: {
    position: 'absolute',
    right: Space.xl,
    bottom: Space.xl,
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0c111d',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
});
