import { Calendar, Calculator, Plus, Trash2, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { CalendarDateModal } from '@/components/ui/CalendarDateModal';
import { Input } from '@/components/ui/Input';
import { confirmAction } from '@/lib/confirm';
import { formatLocalDate, getTodayIsoDate, offsetIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import {
  addTransaction,
  deleteTransaction,
  updateTransaction,
} from '../storage/store';
import {
  PAYMENT_METHODS,
  type FinanceProfileData,
  type PaymentMethod,
  type Transaction,
  type TransactionType,
} from '../types/finance';
import { formatMoney, getSmartTitleSuggestions } from '../utils/finance';
import { evaluateMathExpression } from '../utils/math-eval';
import { CategoryModal } from './CategoryModal';
import { FinanceIcon } from './FinanceIcon';

interface TransactionSheetModalProps {
  visible: boolean;
  data: FinanceProfileData;
  editingTransaction: Transaction | null;
  onClose: () => void;
}

export function TransactionSheetModal({
  visible,
  data,
  editingTransaction,
  onClose,
}: TransactionSheetModalProps) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      {visible ? (
        <TransactionSheetBody
          key={editingTransaction?.id ?? 'new-tx'}
          data={data}
          editingTransaction={editingTransaction}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

function TransactionSheetBody({
  data,
  editingTransaction,
  onClose,
}: Omit<TransactionSheetModalProps, 'visible'>) {
  const { theme } = useDaystackTheme();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const defAcc =
    data.accounts.find((a) => a.id === data.preferences.defaultAccountId)?.id ??
    data.accounts[0]?.id ??
    '';
  const altAcc = data.accounts.find((a) => a.id !== defAcc)?.id ?? defAcc;

  const [type, setType] = useState<TransactionType>(
    editingTransaction?.type ?? 'expense'
  );
  const [title, setTitle] = useState(editingTransaction?.title ?? '');
  const [amountRaw, setAmountRaw] = useState(
    editingTransaction ? String(editingTransaction.amount) : ''
  );
  const [mathKeyboard, setMathKeyboard] = useState(false);
  const [date, setDate] = useState(editingTransaction?.date ?? getTodayIsoDate());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [accountId, setAccountId] = useState(
    editingTransaction?.accountId ?? defAcc
  );
  const [toAccountId, setToAccountId] = useState(
    editingTransaction?.toAccountId ?? altAcc
  );
  const [categoryId, setCategoryId] = useState(
    editingTransaction?.categoryId ?? 'food'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingTransaction?.paymentMethod ?? data.preferences.defaultPaymentMethod
  );
  const [notes, setNotes] = useState(editingTransaction?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const todayIso = getTodayIsoDate();
  const yesterdayIso = offsetIsoDate(1);

  const categoriesForType = useMemo(() => {
    if (type === 'income') {
      return data.categories.filter((c) => c.kind === 'income');
    }
    return data.categories.filter((c) => c.kind === 'expense');
  }, [data.categories, type]);

  const activeCategoryId = useMemo(() => {
    if (type === 'transfer') return categoryId;
    const valid = categoriesForType.some((c) => c.id === categoryId);
    return valid ? categoryId : (categoriesForType[0]?.id ?? categoryId);
  }, [type, categoriesForType, categoryId]);

  const handleTypeSelect = (nextType: TransactionType) => {
    setType(nextType);
    if (nextType !== 'transfer') {
      const nextCats = data.categories.filter((c) =>
        nextType === 'income' ? c.kind === 'income' : c.kind === 'expense'
      );
      if (!nextCats.some((c) => c.id === categoryId) && nextCats[0]) {
        setCategoryId(nextCats[0].id);
      }
    }
  };

  const amountEval = useMemo(() => evaluateMathExpression(amountRaw), [amountRaw]);
  const suggestions = useMemo(
    () =>
      editingTransaction
        ? []
        : getSmartTitleSuggestions(data.transactions, title, 4),
    [data.transactions, title, editingTransaction]
  );

  const handleSave = () => {
    if (!amountEval.valid || amountEval.value <= 0) {
      setError('Enter a valid amount.');
      return;
    }
    if (!accountId) {
      setError('Select an account.');
      return;
    }
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) {
      setError('Select a different destination account for a transfer.');
      return;
    }
    const cleanTitle =
      title.trim() ||
      (type === 'transfer'
        ? 'Account Transfer'
        : data.categories.find((c) => c.id === activeCategoryId)?.label ?? 'Transaction');

    const payload = {
      type,
      title: cleanTitle,
      amount: amountEval.value,
      date: /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) ? date.trim() : todayIso,
      accountId,
      toAccountId: type === 'transfer' ? toAccountId : undefined,
      categoryId: type === 'transfer' ? 'other' : activeCategoryId,
      paymentMethod,
      notes: notes.trim() || undefined,
    };

    if (editingTransaction) {
      updateTransaction(editingTransaction.id, payload);
    } else {
      addTransaction(payload);
    }
    onClose();
  };

  const handleDelete = () => {
    if (!editingTransaction) return;
    confirmAction(
      'Delete Transaction',
      `Remove "${editingTransaction.title}" from your ledger?`,
      'Delete',
      () => {
        deleteTransaction(editingTransaction.id);
        onClose();
      }
    );
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 140);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.backdrop}
    >
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: theme.bgPrimary,
            borderColor: theme.borderSecondary,
          },
        ]}
      >
        <View style={[styles.header, { borderBottomColor: theme.borderSecondary }]}>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
            {editingTransaction ? 'Edit Transaction' : 'New Transaction'}
          </Text>
          <Pressable
            onPress={onClose}
            style={[
              styles.closeBtn,
              { backgroundColor: theme.bgSecondary, borderColor: theme.borderSecondary },
            ]}
          >
            <X size={18} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentContainerStyle={[
            styles.body,
            Platform.OS === 'android' && keyboardHeight > 0
              ? { paddingBottom: Math.min(280, keyboardHeight + 24) }
              : undefined,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.segmentRow,
              { backgroundColor: theme.bgSecondary, borderColor: theme.borderSecondary },
            ]}
          >
            {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => {
              const active = type === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => handleTypeSelect(t)}
                  style={[
                    styles.segmentItem,
                    active && {
                      backgroundColor: theme.utility.brand.bg,
                      borderColor: theme.utility.brand.border,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentLabel,
                      {
                        color: active ? theme.utility.brand.text : theme.textTertiary,
                      },
                    ]}
                  >
                    {t === 'expense' ? 'Expense' : t === 'income' ? 'Income' : 'Transfer'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Amount with default numeric keypad + optional math toggle */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Amount ({data.preferences.currency})
              </Text>
              <Pressable
                onPress={() => setMathKeyboard((v) => !v)}
                style={[
                  styles.modeChip,
                  {
                    backgroundColor: mathKeyboard ? theme.utility.brand.bg : theme.bgSecondary,
                    borderColor: mathKeyboard ? theme.utility.brand.border : theme.borderSecondary,
                  },
                ]}
              >
                <Calculator
                  size={12}
                  color={mathKeyboard ? theme.utility.brand.text : theme.textTertiary}
                />
                <Text
                  style={[
                    styles.modeChipText,
                    { color: mathKeyboard ? theme.utility.brand.text : theme.textSecondary },
                  ]}
                >
                  {mathKeyboard ? '123 Pad' : 'Math (+ - * /)'}
                </Text>
              </Pressable>
            </View>

            <Input
              placeholder={mathKeyboard ? 'e.g. 120+45*2' : '0.00'}
              value={amountRaw}
              onChangeText={setAmountRaw}
              keyboardType={
                mathKeyboard
                  ? Platform.OS === 'ios'
                    ? 'numbers-and-punctuation'
                    : 'default'
                  : 'decimal-pad'
              }
              leadingIcon={<Calculator size={16} color={theme.textQuaternary} />}
              hint={
                amountEval.valid && amountEval.isExpression
                  ? `Evaluates to ${formatMoney(amountEval.value, data.preferences.currency)}`
                  : undefined
              }
            />
          </View>

          <Input
            label="Title / Merchant"
            placeholder="e.g. Whole Foods Market"
            value={title}
            onChangeText={setTitle}
          />

          {suggestions.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {suggestions.map((s) => (
                <Pressable
                  key={s.title}
                  onPress={() => {
                    setTitle(s.title);
                    if (!amountRaw) setAmountRaw(String(s.amount));
                    setType(s.type);
                    setCategoryId(s.categoryId);
                    setAccountId(s.accountId);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <Text style={[styles.chipText, { color: theme.textSecondary }]}>
                    {s.title}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              {type === 'transfer' ? 'From Account' : 'Account'}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {data.accounts.map((acc) => {
                const active = accountId === acc.id;
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() => setAccountId(acc.id)}
                    style={[
                      styles.chip,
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
                    <FinanceIcon
                      name={acc.icon}
                      size={14}
                      color={active ? theme.utility.brand.text : theme.textTertiary}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: active ? theme.utility.brand.text : theme.textSecondary,
                        },
                      ]}
                    >
                      {acc.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {type === 'transfer' ? (
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                To Account
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {data.accounts
                  .filter((acc) => acc.id !== accountId)
                  .map((acc) => {
                    const active = toAccountId === acc.id;
                    return (
                      <Pressable
                        key={acc.id}
                        onPress={() => setToAccountId(acc.id)}
                        style={[
                          styles.chip,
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
                        <FinanceIcon
                          name={acc.icon}
                          size={14}
                          color={active ? theme.utility.brand.text : theme.textTertiary}
                        />
                        <Text
                          style={[
                            styles.chipText,
                            {
                              color: active
                                ? theme.utility.brand.text
                                : theme.textSecondary,
                            },
                          ]}
                        >
                          {acc.name}
                        </Text>
                      </Pressable>
                    );
                  })}
              </ScrollView>
            </View>
          ) : (
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Category
              </Text>
              <View style={styles.wrapRow}>
                {categoriesForType.map((cat) => {
                  const active = activeCategoryId === cat.id;
                  const util = theme.utility[cat.badgeColor] ?? theme.utility.gray;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? util.bg : theme.bgSecondary,
                          borderColor: active ? util.border : theme.borderSecondary,
                        },
                      ]}
                    >
                      <FinanceIcon
                        name={cat.icon}
                        size={14}
                        color={active ? util.text : theme.textTertiary}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          { color: active ? util.text : theme.textSecondary },
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setCatModalOpen(true)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: theme.utility.brand.bg,
                      borderColor: theme.utility.brand.border,
                    },
                  ]}
                >
                  <Plus size={14} color={theme.utility.brand.text} />
                  <Text
                    style={[
                      styles.chipText,
                      { color: theme.utility.brand.text },
                    ]}
                  >
                    New
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Payment Method
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {PAYMENT_METHODS.map((pm) => {
                const active = paymentMethod === pm;
                return (
                  <Pressable
                    key={pm}
                    onPress={() => setPaymentMethod(pm)}
                    style={[
                      styles.chip,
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
                        styles.chipText,
                        {
                          color: active ? theme.utility.brand.text : theme.textSecondary,
                        },
                      ]}
                    >
                      {pm}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Date Picker Field + Quick Pills + Calendar Popup */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Date
            </Text>
            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                setCalendarOpen(true);
              }}
              style={[
                styles.datePickerBtn,
                {
                  backgroundColor: theme.bgPrimary,
                  borderColor: theme.borderPrimary,
                },
              ]}
            >
              <View style={styles.dateLeft}>
                <Calendar size={16} color={theme.fgBrandPrimary} />
                <Text style={[styles.dateText, { color: theme.textPrimary }]}>
                  {formatLocalDate(date)} ({date})
                </Text>
              </View>
              <Text style={[styles.dateChange, { color: theme.textBrandSecondary }]}>
                Pick Date
              </Text>
            </Pressable>

            <View style={styles.quickDateRow}>
              {[
                { label: 'Today', iso: todayIso },
                { label: 'Yesterday', iso: yesterdayIso },
              ].map((opt) => {
                const active = date === opt.iso;
                return (
                  <Pressable
                    key={opt.label}
                    onPress={() => setDate(opt.iso)}
                    style={[
                      styles.chip,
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
                        styles.chipText,
                        {
                          color: active ? theme.utility.brand.text : theme.textSecondary,
                        },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Input
            label="Notes (optional)"
            placeholder="Add details..."
            value={notes}
            onChangeText={setNotes}
            onFocus={scrollToBottom}
          />

          {error ? (
            <Text style={[styles.errorText, { color: theme.textErrorPrimary }]}>
              {error}
            </Text>
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.borderSecondary }]}>
          {editingTransaction ? (
            <Button
              label="Delete"
              hierarchy="destructive"
              onPress={handleDelete}
              iconLeading={<Trash2 size={15} color={theme.utility.error.text} />}
            />
          ) : null}
          <Button
            label={editingTransaction ? 'Save Changes' : 'Add Transaction'}
            hierarchy="primary"
            onPress={handleSave}
            style={{ flex: 1 }}
          />
        </View>
      </View>

      <CalendarDateModal
        visible={calendarOpen}
        selectedDate={date}
        onSelect={setDate}
        onClose={() => setCalendarOpen(false)}
      />

      <CategoryModal
        visible={catModalOpen}
        editingCategory={null}
        defaultKind={type === 'income' ? 'income' : 'expense'}
        onSaved={(catId) => {
          if (catId) setCategoryId(catId);
        }}
        onClose={() => setCatModalOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    borderTopWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: Space.xl,
    gap: Space.xl,
  },
  segmentRow: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Space.md,
    borderRadius: Radius.sm,
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  fieldGroup: {
    gap: Space.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  modeChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  chipRow: {
    gap: Space.md,
    paddingRight: Space.md,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.sm,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  datePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: Radius.md,
    minHeight: 44,
    paddingHorizontal: Space.lg,
  },
  dateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  dateText: {
    fontSize: 14,
    fontWeight: '500',
  },
  dateChange: {
    fontSize: 12,
    fontWeight: '600',
  },
  quickDateRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    gap: Space.md,
    padding: Space.xl,
    borderTopWidth: 1,
  },
});
