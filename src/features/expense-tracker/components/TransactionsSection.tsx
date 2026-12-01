import { ArrowLeftRight, Plus, Search } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { formatLocalDate, getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import type {
  FinanceProfileData,
  Transaction,
  TransactionType,
} from '../types/finance';
import {
  formatMoney,
  groupTransactionsByDate,
  resolveCategory,
  resolveExpensePeriodBounds,
} from '../utils/finance';
import { FinanceIcon } from './FinanceIcon';

interface TransactionsSectionProps {
  data: FinanceProfileData;
  onAdd: () => void;
  onEdit: (tx: Transaction) => void;
}

export function TransactionsSection({
  data,
  onAdd,
  onEdit,
}: TransactionsSectionProps) {
  const { theme } = useDaystackTheme();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [currentPeriodOnly, setCurrentPeriodOnly] = useState(false);

  const todayIso = getTodayIsoDate();
  const periodBounds = useMemo(
    () => resolveExpensePeriodBounds(data.preferences, todayIso, 0),
    [data.preferences, todayIso]
  );

  const { currency, privacyMode } = data.preferences;
  const accountMap = useMemo(
    () => Object.fromEntries(data.accounts.map((a) => [a.id, a])),
    [data.accounts]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.transactions.filter((tx) => {
      if (
        currentPeriodOnly &&
        (tx.date < periodBounds.startDate || tx.date > periodBounds.endDate)
      ) {
        return false;
      }
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (
        accountFilter !== 'all' &&
        tx.accountId !== accountFilter &&
        tx.toAccountId !== accountFilter
      ) {
        return false;
      }
      if (!q) return true;
      const cat = resolveCategory(data.categories, tx.categoryId);
      return (
        tx.title.toLowerCase().includes(q) ||
        cat.label.toLowerCase().includes(q) ||
        (tx.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [
    data.transactions,
    data.categories,
    search,
    typeFilter,
    accountFilter,
    currentPeriodOnly,
    periodBounds,
  ]);

  const groups = useMemo(() => groupTransactionsByDate(filtered), [filtered]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      if (tx.type === 'expense') expense += tx.amount;
    }
    return { income, expense };
  }, [filtered]);

  return (
    <View style={styles.root}>
      {/* Search + Add */}
      <Card style={styles.filterCard}>
        <Input
          placeholder="Search title, category, or notes..."
          value={search}
          onChangeText={setSearch}
          leadingIcon={<Search size={16} color={theme.textQuaternary} />}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          <Pressable
            onPress={() => setCurrentPeriodOnly((v) => !v)}
            style={[
              styles.chip,
              {
                backgroundColor: currentPeriodOnly
                  ? theme.utility.indigo.bg
                  : theme.bgSecondary,
                borderColor: currentPeriodOnly
                  ? theme.utility.indigo.border
                  : theme.borderSecondary,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color: currentPeriodOnly
                    ? theme.utility.indigo.text
                    : theme.textSecondary,
                },
              ]}
            >
              {currentPeriodOnly
                ? `Period: ${periodBounds.label}`
                : `Period (${periodBounds.shortLabel})`}
            </Text>
          </Pressable>
          {(['all', 'expense', 'income', 'transfer'] as const).map((t) => {
            const active = typeFilter === t;
            return (
              <Pressable
                key={t}
                onPress={() => setTypeFilter(t)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.utility.brand.bg : theme.bgSecondary,
                    borderColor: active
                      ? theme.utility.brand.border
                      : theme.borderSecondary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? theme.utility.brand.text : theme.textSecondary },
                  ]}
                >
                  {t === 'all'
                    ? 'All Types'
                    : t === 'expense'
                      ? 'Expenses'
                      : t === 'income'
                        ? 'Income'
                        : 'Transfers'}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          <Pressable
            onPress={() => setAccountFilter('all')}
            style={[
              styles.chip,
              {
                backgroundColor:
                  accountFilter === 'all' ? theme.utility.brand.bg : theme.bgSecondary,
                borderColor:
                  accountFilter === 'all'
                    ? theme.utility.brand.border
                    : theme.borderSecondary,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color:
                    accountFilter === 'all'
                      ? theme.utility.brand.text
                      : theme.textSecondary,
                },
              ]}
            >
              All Accounts
            </Text>
          </Pressable>
          {data.accounts.map((acc) => {
            const active = accountFilter === acc.id;
            return (
              <Pressable
                key={acc.id}
                onPress={() => setAccountFilter(acc.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.utility.brand.bg : theme.bgSecondary,
                    borderColor: active
                      ? theme.utility.brand.border
                      : theme.borderSecondary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? theme.utility.brand.text : theme.textSecondary },
                  ]}
                >
                  {acc.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Card>

      {/* Filtered Summary */}
      <View style={styles.summaryRow}>
        <Text style={[styles.summaryLabel, { color: theme.textTertiary }]}>
          {filtered.length} matching item(s)
        </Text>
        <Text style={[styles.summaryStats, { color: theme.textSecondary }]}>
          +{formatMoney(summary.income, currency, privacyMode, true)} / -
          {formatMoney(summary.expense, currency, privacyMode, true)}
        </Text>
      </View>

      {/* Grouped List */}
      {groups.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
            No matching transactions
          </Text>
          <Text style={[styles.emptyDesc, { color: theme.textTertiary }]}>
            Adjust your filters or add a new entry to your ledger.
          </Text>
          <Button
            label="Add Transaction"
            size="sm"
            onPress={onAdd}
            iconLeading={<Plus size={14} color={Palette.white} />}
          />
        </Card>
      ) : (
        <View style={{ gap: Space.lg }}>
          {groups.map((group) => (
            <Card key={group.date} style={styles.groupCard}>
              <View style={styles.groupHeader}>
                <Text style={[styles.groupDate, { color: theme.textSecondary }]}>
                  {formatLocalDate(group.date)}
                </Text>
                <Text style={[styles.groupNet, { color: theme.textTertiary }]}>
                  {group.netTotal >= 0 ? '+' : ''}
                  {formatMoney(group.netTotal, currency, privacyMode)}
                </Text>
              </View>

              <View style={{ gap: Space.sm }}>
                {group.items.map((tx) => {
                  const cat = resolveCategory(data.categories, tx.categoryId);
                  const acc = accountMap[tx.accountId];
                  const toAcc = tx.toAccountId ? accountMap[tx.toAccountId] : undefined;
                  const isTransfer = tx.type === 'transfer';
                  const util = isTransfer
                    ? theme.utility.gray
                    : theme.utility[cat.badgeColor] ?? theme.utility.gray;
                  const amountColor =
                    tx.type === 'income'
                      ? theme.textSuccessPrimary
                      : isTransfer
                        ? theme.textSecondary
                        : theme.textPrimary;

                  return (
                    <Pressable
                      key={tx.id}
                      onPress={() => onEdit(tx)}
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
                        {isTransfer ? (
                          <ArrowLeftRight size={15} color={util.text} />
                        ) : (
                          <FinanceIcon name={cat.icon} size={15} color={util.text} />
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
                          style={[styles.txMeta, { color: theme.textTertiary }]}
                        >
                          {isTransfer
                            ? `${acc?.name ?? 'Account'} -> ${toAcc?.name ?? 'Account'}`
                            : `${cat.label} · ${acc?.name ?? 'Account'}`}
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
            </Card>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.lg,
  },
  filterCard: {
    gap: Space.md,
  },
  chipRow: {
    gap: Space.sm,
  },
  chip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xs,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  summaryStats: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  emptyCard: {
    alignItems: 'center',
    gap: Space.md,
    paddingVertical: Space['2xl'],
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
  },
  groupCard: {
    gap: Space.md,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  groupDate: {
    fontSize: 13,
    fontWeight: '700',
  },
  groupNet: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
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
  txMeta: {
    fontSize: 12,
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
