import { Plus, X } from 'lucide-react-native';
import React from 'react';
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
import { formatLocalDate, type CurrencyCode } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space, type BadgeColor } from '@/theme/tokens';
import type {
  Account,
  FinanceIconName,
  Transaction,
} from '../types/finance';
import { formatMoney, type BudgetEvaluation } from '../utils/finance';
import { FinanceIcon } from './FinanceIcon';

export interface BreakdownMetric {
  label: string;
  value: string;
  tone?: 'default' | 'error' | 'warning' | 'success';
}

interface BreakdownDetailModalProps {
  visible: boolean;
  title: string;
  subtitle: string;
  icon: FinanceIconName;
  badgeColor: BadgeColor;
  summaryMetrics: BreakdownMetric[];
  budgetSummaries?: BudgetEvaluation[];
  onCreateBudget?: () => void;
  transactions: Transaction[];
  accounts: Account[];
  currency: CurrencyCode;
  privacyMode: boolean;
  onSelectTransaction?: (tx: Transaction) => void;
  onClose: () => void;
}

export function BreakdownDetailModal({
  visible,
  title,
  subtitle,
  icon,
  badgeColor,
  summaryMetrics,
  budgetSummaries = [],
  onCreateBudget,
  transactions,
  accounts,
  currency,
  privacyMode,
  onSelectTransaction,
  onClose,
}: BreakdownDetailModalProps) {
  const { theme } = useDaystackTheme();
  const util = theme.utility[badgeColor] ?? theme.utility.brand;
  const accountMap = Object.fromEntries(accounts.map((a) => [a.id, a]));

  const toneColorFor = (tone?: BreakdownMetric['tone']) => {
    if (tone === 'error') return theme.textErrorPrimary;
    if (tone === 'warning') return theme.utility.warning.text;
    if (tone === 'success') return theme.utility.success.text;
    return theme.textPrimary;
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.bgPrimary,
              borderTopColor: theme.borderSecondary,
            },
          ]}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              { borderBottomColor: theme.borderSecondary },
            ]}
          >
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor: util.bg,
                    borderColor: util.border,
                  },
                ]}
              >
                <FinanceIcon name={icon} size={18} color={util.text} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.title, { color: theme.textPrimary }]}
                  numberOfLines={1}
                >
                  {title}
                </Text>
                <Text
                  style={[styles.subtitle, { color: theme.textTertiary }]}
                  numberOfLines={1}
                >
                  {subtitle}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Close breakdown details"
            >
              <X size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
          >
            {/* Summary Metrics */}
            <View style={styles.metricsRow}>
              {summaryMetrics.map((m) => (
                <View
                  key={m.label}
                  style={[
                    styles.metricBox,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <Text
                    style={[styles.metricLabel, { color: theme.textTertiary }]}
                  >
                    {m.label}
                  </Text>
                  <Text
                    style={[
                      styles.metricValue,
                      { color: toneColorFor(m.tone) },
                    ]}
                    numberOfLines={1}
                  >
                    {m.value}
                  </Text>
                </View>
              ))}
            </View>

            {/* Matching Budgets or Quick Create Budget */}
            {budgetSummaries.length > 0 ? (
              <View style={styles.section}>
                <Text
                  style={[styles.sectionLabel, { color: theme.textSecondary }]}
                >
                  Related Budgets
                </Text>
                <View style={{ gap: Space.sm }}>
                  {budgetSummaries.map((ev) => {
                    const barTone =
                      ev.status === 'exceeded'
                        ? theme.bgErrorSolid
                        : ev.status === 'warning'
                          ? theme.bgWarningSolid
                          : theme.bgSuccessSolid;
                    const badgeTone: BadgeColor =
                      ev.status === 'exceeded'
                        ? 'error'
                        : ev.status === 'warning'
                          ? 'warning'
                          : 'success';
                    return (
                      <View
                        key={ev.budget.id}
                        style={[
                          styles.budgetCard,
                          {
                            backgroundColor: theme.bgSecondary,
                            borderColor: theme.borderSecondary,
                          },
                        ]}
                      >
                        <View style={styles.rowBetween}>
                          <Text
                            style={[
                              styles.txTitle,
                              { color: theme.textPrimary },
                            ]}
                          >
                            {ev.budget.name}
                          </Text>
                          <Badge
                            label={`${ev.percentUsed}%`}
                            color={badgeTone}
                            size="sm"
                          />
                        </View>
                        <View
                          style={[
                            styles.track,
                            { backgroundColor: theme.bgTertiary },
                          ]}
                        >
                          <View
                            style={[
                              styles.fill,
                              {
                                backgroundColor: barTone,
                                width: `${Math.min(100, ev.percentUsed)}%`,
                              },
                            ]}
                          />
                        </View>
                        <Text
                          style={[
                            styles.txMeta,
                            { color: theme.textTertiary },
                          ]}
                        >
                          {formatMoney(ev.actual, currency, privacyMode)} of{' '}
                          {formatMoney(ev.limit, currency, privacyMode)} (
                          {ev.periodLabel})
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : onCreateBudget ? (
              <Button
                label={`Set Budget for ${title}`}
                size="sm"
                hierarchy="secondary-color"
                onPress={onCreateBudget}
                iconLeading={
                  <Plus size={14} color={theme.utility.brand.text} />
                }
              />
            ) : null}

            {/* Transactions List */}
            <View style={styles.section}>
              <View style={styles.rowBetween}>
                <Text
                  style={[styles.sectionLabel, { color: theme.textSecondary }]}
                >
                  Transactions ({transactions.length})
                </Text>
                {onSelectTransaction && transactions.length > 0 ? (
                  <Text style={[styles.hint, { color: theme.textQuaternary }]}>
                    Tap an entry to edit
                  </Text>
                ) : null}
              </View>

              {transactions.length === 0 ? (
                <Text
                  style={[styles.emptyText, { color: theme.textTertiary }]}
                >
                  No matching expense transactions in this period.
                </Text>
              ) : (
                <View style={{ gap: Space.sm }}>
                  {transactions.map((tx) => {
                    const accName =
                      accountMap[tx.accountId]?.name ?? 'Account';
                    return (
                      <Pressable
                        key={tx.id}
                        disabled={!onSelectTransaction}
                        onPress={() => {
                          if (!onSelectTransaction) return;
                          onClose();
                          onSelectTransaction(tx);
                        }}
                        style={({ pressed }) => [
                          styles.txRow,
                          {
                            backgroundColor: theme.bgSecondary,
                            borderColor: theme.borderSecondary,
                            opacity: pressed ? 0.72 : 1,
                          },
                        ]}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text
                            style={[
                              styles.txTitle,
                              { color: theme.textPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {tx.title || title}
                          </Text>
                          <Text
                            style={[
                              styles.txMeta,
                              { color: theme.textTertiary },
                            ]}
                            numberOfLines={1}
                          >
                            {formatLocalDate(tx.date)} · {accName}
                            {tx.paymentMethod ? ` · ${tx.paymentMethod}` : ''}
                          </Text>
                          {tx.notes ? (
                            <Text
                              style={[
                                styles.txNotes,
                                { color: theme.textQuaternary },
                              ]}
                              numberOfLines={1}
                            >
                              {tx.notes}
                            </Text>
                          ) : null}
                        </View>
                        <Text
                          style={[
                            styles.txAmount,
                            { color: theme.textPrimary },
                          ]}
                        >
                          -{formatMoney(tx.amount, currency, privacyMode)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    borderTopWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    flex: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  scroll: {
    flexShrink: 1,
  },
  body: {
    padding: Space.xl,
    gap: Space.xl,
    paddingBottom: Space['3xl'],
  },
  metricsRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  metricBox: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.md,
    gap: 2,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  section: {
    gap: Space.sm,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  hint: {
    fontSize: 11,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  budgetCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 6,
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
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  txTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  txMeta: {
    fontSize: 12,
  },
  txNotes: {
    fontSize: 11,
    fontStyle: 'italic',
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  emptyText: {
    fontSize: 13,
    paddingVertical: Space.md,
  },
});
