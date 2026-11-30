import { CheckCircle2, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  addAccount,
  addAsset,
  addLoanItem,
  deleteAccount,
  deleteAsset,
  deleteLoanItem,
  toggleLoanSettled,
  updateAccount,
  updateAsset,
  updateLoanItem,
} from '../storage/store';
import {
  ACCOUNT_KIND_META,
  ASSET_KIND_META,
  type Account,
  type AccountKind,
  type Asset,
  type AssetKind,
  type FinanceProfileData,
  type LoanDirection,
  type LoanItem,
} from '../types/finance';
import { formatMoney, type DashboardMetrics } from '../utils/finance';
import { FinanceIcon } from './FinanceIcon';

export function AccountsSection({
  data,
  metrics,
}: {
  data: FinanceProfileData;
  metrics: DashboardMetrics;
}) {
  const { theme } = useDaystackTheme();
  const { currency, privacyMode } = data.preferences;

  const [accModal, setAccModal] = useState(false);
  const [editingAcc, setEditingAcc] = useState<Account | null>(null);
  const [accName, setAccName] = useState('');
  const [accKind, setAccKind] = useState<AccountKind>('bank');
  const [accBalance, setAccBalance] = useState('0');
  const [accIncludeNetWorth, setAccIncludeNetWorth] = useState(true);

  const [assetModal, setAssetModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [assetName, setAssetName] = useState('');
  const [assetKind, setAssetKind] = useState<AssetKind>('stocks');
  const [assetVal, setAssetVal] = useState('');

  const defaultAccId =
    data.accounts.find((a) => a.id === data.preferences.defaultAccountId)?.id ??
    data.accounts[0]?.id ??
    '';

  const [loanModal, setLoanModal] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanItem | null>(null);
  const [loanTitle, setLoanTitle] = useState('');
  const [loanParty, setLoanParty] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDir, setLoanDir] = useState<LoanDirection>('lent');
  const [loanAccountId, setLoanAccountId] = useState<string>(defaultAccId);
  const [loanUpdateBalance, setLoanUpdateBalance] = useState(true);

  const accountMap = useMemo(
    () => Object.fromEntries(data.accounts.map((a) => [a.id, a])),
    [data.accounts]
  );

  const openAddAcc = () => {
    setEditingAcc(null);
    setAccName('');
    setAccKind('bank');
    setAccBalance('0');
    setAccIncludeNetWorth(true);
    setAccModal(true);
  };

  const openEditAcc = (acc: Account) => {
    const liveBalance = metrics.accountBalances[acc.id] ?? acc.initialBalance;
    setEditingAcc(acc);
    setAccName(acc.name);
    setAccKind(acc.kind);
    setAccBalance(String(liveBalance));
    setAccIncludeNetWorth(acc.includeInNetWorth);
    setAccModal(true);
  };

  const openAddAsset = () => {
    setEditingAsset(null);
    setAssetName('');
    setAssetKind('stocks');
    setAssetVal('');
    setAssetModal(true);
  };

  const openEditAsset = (asset: Asset) => {
    setEditingAsset(asset);
    setAssetName(asset.name);
    setAssetKind(asset.kind);
    setAssetVal(String(asset.valuation));
    setAssetModal(true);
  };

  const openLoanModal = () => {
    setEditingLoan(null);
    setLoanTitle('');
    setLoanParty('');
    setLoanAmount('');
    setLoanDir('lent');
    setLoanAccountId(defaultAccId);
    setLoanUpdateBalance(true);
    setLoanModal(true);
  };

  const openEditLoan = (loan: LoanItem) => {
    setEditingLoan(loan);
    setLoanTitle(loan.title);
    setLoanParty(loan.counterparty);
    setLoanAmount(String(loan.principal));
    setLoanDir(loan.direction);
    setLoanAccountId(loan.accountId ?? '');
    setLoanUpdateBalance(false);
    setLoanModal(true);
  };

  const saveAccount = () => {
    if (!accName.trim()) return;
    const meta = ACCOUNT_KIND_META[accKind];
    const num = Number(accBalance);
    const enteredBalance = Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;

    if (editingAcc) {
      const currentComputed =
        metrics.accountBalances[editingAcc.id] ?? editingAcc.initialBalance;
      const txDelta = currentComputed - editingAcc.initialBalance;
      const nextInitialBalance =
        Math.round((enteredBalance - txDelta) * 100) / 100;

      updateAccount(editingAcc.id, {
        name: accName.trim(),
        kind: accKind,
        initialBalance: nextInitialBalance,
        currency: editingAcc.currency,
        color: accKind === editingAcc.kind ? editingAcc.color : meta.defaultColor,
        icon: accKind === editingAcc.kind ? editingAcc.icon : meta.defaultIcon,
        institution: editingAcc.institution,
        includeInNetWorth: accIncludeNetWorth,
      });
    } else {
      addAccount({
        name: accName.trim(),
        kind: accKind,
        initialBalance: enteredBalance,
        currency,
        color: meta.defaultColor,
        icon: meta.defaultIcon,
        includeInNetWorth: accIncludeNetWorth,
      });
    }
    setAccModal(false);
    setEditingAcc(null);
  };

  const saveAsset = () => {
    const val = Number(assetVal);
    if (!assetName.trim() || !Number.isFinite(val) || val < 0) return;
    const meta = ASSET_KIND_META[assetKind];
    const valuation = Math.round(val * 100) / 100;

    if (editingAsset) {
      updateAsset(editingAsset.id, {
        name: assetName.trim(),
        kind: assetKind,
        valuation,
        color: assetKind === editingAsset.kind ? editingAsset.color : meta.defaultColor,
        icon: assetKind === editingAsset.kind ? editingAsset.icon : meta.defaultIcon,
        notes: editingAsset.notes,
      });
    } else {
      addAsset({
        name: assetName.trim(),
        kind: assetKind,
        valuation,
        color: meta.defaultColor,
        icon: meta.defaultIcon,
      });
    }
    setAssetModal(false);
    setEditingAsset(null);
  };

  const saveLoan = () => {
    const amt = Number(loanAmount);
    if (!loanTitle.trim() || !loanParty.trim() || !Number.isFinite(amt) || amt <= 0) return;

    if (editingLoan) {
      updateLoanItem(editingLoan.id, {
        title: loanTitle.trim(),
        direction: loanDir,
        counterparty: loanParty.trim(),
        principal: amt,
        accountId: loanAccountId || undefined,
        dueDate: editingLoan.dueDate,
      });
    } else {
      addLoanItem({
        title: loanTitle.trim(),
        direction: loanDir,
        counterparty: loanParty.trim(),
        principal: amt,
        accountId: loanAccountId || undefined,
        recordAccountTransaction: Boolean(loanAccountId && loanUpdateBalance),
      });
    }
    setLoanModal(false);
    setEditingLoan(null);
  };

  return (
    <View style={styles.root}>
      {/* Summary Strip */}
      <Card style={styles.bannerCard}>
        <Text style={[styles.bannerLabel, { color: theme.textTertiary }]}>
          Combined Net Worth
        </Text>
        <Text style={[styles.bannerValue, { color: theme.textPrimary }]}>
          {formatMoney(metrics.netWorth, currency, privacyMode)}
        </Text>
        <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
          Accounts {formatMoney(metrics.totalAccountBalance, currency, privacyMode)} · Assets{' '}
          {formatMoney(metrics.totalAssets, currency, privacyMode)}
        </Text>
      </Card>

      {/* Accounts */}
      <Card style={styles.sectionCard}>
        <View style={styles.headerRow}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Accounts ({data.accounts.length})
          </Text>
          <Button
            label="Add Account"
            size="sm"
            hierarchy="secondary-color"
            onPress={openAddAcc}
            iconLeading={<Plus size={14} color={theme.utility.brand.text} />}
          />
        </View>

        <View style={{ gap: Space.md }}>
          {data.accounts.map((acc) => {
            const bal = metrics.accountBalances[acc.id] ?? acc.initialBalance;
            return (
              <View
                key={acc.id}
                style={[
                  styles.itemRow,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Pressable
                  onPress={() => openEditAcc(acc)}
                  style={styles.rowTapArea}
                >
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: theme.bgPrimary, borderColor: theme.borderSecondary },
                    ]}
                  >
                    <FinanceIcon name={acc.icon} size={17} color={theme.fgBrandPrimary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                      {acc.name}
                    </Text>
                    <Badge
                      label={ACCOUNT_KIND_META[acc.kind].label}
                      color={acc.color}
                      size="sm"
                    />
                  </View>
                  <Text style={[styles.itemAmount, { color: theme.textPrimary }]}>
                    {formatMoney(bal, acc.currency, privacyMode)}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => openEditAcc(acc)}
                  accessibilityLabel={`Edit ${acc.name}`}
                >
                  <Pencil size={15} color={theme.textTertiary} />
                </Pressable>

                {data.accounts.length > 1 ? (
                  <Pressable
                    onPress={() =>
                      confirmAction(
                        'Delete Account',
                        `Remove "${acc.name}"?`,
                        'Delete',
                        () => deleteAccount(acc.id)
                      )
                    }
                    accessibilityLabel={`Delete ${acc.name}`}
                  >
                    <Trash2 size={16} color={theme.textQuaternary} />
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      </Card>

      {/* Assets */}
      <Card style={styles.sectionCard}>
        <View style={styles.headerRow}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Assets ({data.assets.length})
          </Text>
          <Button
            label="Add Asset"
            size="sm"
            hierarchy="secondary-gray"
            onPress={openAddAsset}
            iconLeading={<Plus size={14} color={theme.textSecondary} />}
          />
        </View>

        {data.assets.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Track stocks, mutual funds, gold, real estate, or crypto valuations.
          </Text>
        ) : (
          <View style={{ gap: Space.md }}>
            {data.assets.map((asset) => (
              <View
                key={asset.id}
                style={[
                  styles.itemRow,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Pressable
                  onPress={() => openEditAsset(asset)}
                  style={styles.rowTapArea}
                >
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: theme.bgPrimary, borderColor: theme.borderSecondary },
                    ]}
                  >
                    <FinanceIcon name={asset.icon} size={17} color={theme.fgBrandPrimary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                      {asset.name}
                    </Text>
                    <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                      {ASSET_KIND_META[asset.kind].label}
                    </Text>
                  </View>
                  <Text style={[styles.itemAmount, { color: theme.textSuccessPrimary }]}>
                    {formatMoney(asset.valuation, currency, privacyMode)}
                  </Text>
                </Pressable>

                <Pressable onPress={() => openEditAsset(asset)}>
                  <Pencil size={15} color={theme.textTertiary} />
                </Pressable>
                <Pressable onPress={() => deleteAsset(asset.id)}>
                  <Trash2 size={16} color={theme.textQuaternary} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* Loans */}
      <Card style={styles.sectionCard}>
        <View style={styles.headerRow}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Loans & Debts ({data.loans.length})
          </Text>
          <Button
            label="Add Loan"
            size="sm"
            hierarchy="secondary-gray"
            onPress={openLoanModal}
            iconLeading={<Plus size={14} color={theme.textSecondary} />}
          />
        </View>

        {data.loans.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Keep track of money lent or borrowed across any account.
          </Text>
        ) : (
          <View style={{ gap: Space.md }}>
            {data.loans.map((loan) => {
              const linkedAcc = loan.accountId ? accountMap[loan.accountId] : undefined;
              return (
                <View
                  key={loan.id}
                  style={[
                    styles.itemRow,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <Pressable onPress={() => toggleLoanSettled(loan.id)}>
                    <CheckCircle2
                      size={20}
                      color={loan.settled ? theme.fgSuccessPrimary : theme.textQuaternary}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => openEditLoan(loan)}
                    style={styles.rowTapArea}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                        {loan.title}
                      </Text>
                      <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                        {loan.direction === 'lent' ? 'Lent to' : 'Borrowed from'}{' '}
                        {loan.counterparty}
                        {linkedAcc ? ` · ${linkedAcc.name}` : ''}
                        {loan.settled ? ' · Settled' : ''}
                      </Text>
                    </View>
                    <Text style={[styles.itemAmount, { color: theme.textPrimary }]}>
                      {formatMoney(loan.principal, currency, privacyMode)}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => openEditLoan(loan)}>
                    <Pencil size={15} color={theme.textTertiary} />
                  </Pressable>
                  <Pressable onPress={() => deleteLoanItem(loan.id)}>
                    <Trash2 size={16} color={theme.textQuaternary} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      {/* Add / Edit Account Modal */}
      <Modal visible={accModal} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                {editingAcc ? 'Edit Account' : 'New Account'}
              </Text>
              <Pressable onPress={() => setAccModal(false)}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Input
              label="Account Name"
              placeholder="e.g. Savings Bank"
              value={accName}
              onChangeText={setAccName}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {(Object.keys(ACCOUNT_KIND_META) as AccountKind[]).map((k) => {
                const active = accKind === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => setAccKind(k)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.utility.brand.bg : theme.bgSecondary,
                        borderColor: active ? theme.utility.brand.border : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: active ? theme.utility.brand.text : theme.textSecondary,
                      }}
                    >
                      {ACCOUNT_KIND_META[k].label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Input
              label={editingAcc ? 'Current Balance' : 'Initial Balance'}
              keyboardType={
                Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'decimal-pad'
              }
              value={accBalance}
              onChangeText={setAccBalance}
              hint={
                editingAcc
                  ? 'Updates your live balance while keeping past transaction history intact.'
                  : undefined
              }
            />
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                  Include in Net Worth
                </Text>
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  Count this balance toward total net worth
                </Text>
              </View>
              <Switch
                value={accIncludeNetWorth}
                trackColor={{ false: theme.borderPrimary, true: Palette.brand[600] }}
                thumbColor={Palette.white}
                onValueChange={setAccIncludeNetWorth}
              />
            </View>
            <Button
              label={editingAcc ? 'Save Changes' : 'Create Account'}
              onPress={saveAccount}
            />
          </Card>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add / Edit Asset Modal */}
      <Modal visible={assetModal} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                {editingAsset ? 'Edit Asset' : 'New Asset'}
              </Text>
              <Pressable onPress={() => setAssetModal(false)}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Input
              label="Asset Name"
              placeholder="e.g. Index ETF"
              value={assetName}
              onChangeText={setAssetName}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {(Object.keys(ASSET_KIND_META) as AssetKind[]).map((k) => {
                const active = assetKind === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => setAssetKind(k)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.utility.brand.bg : theme.bgSecondary,
                        borderColor: active ? theme.utility.brand.border : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: active ? theme.utility.brand.text : theme.textSecondary,
                      }}
                    >
                      {ASSET_KIND_META[k].label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Input
              label="Current Valuation"
              keyboardType="decimal-pad"
              placeholder="5000"
              value={assetVal}
              onChangeText={setAssetVal}
            />
            <Button
              label={editingAsset ? 'Save Changes' : 'Save Asset'}
              onPress={saveAsset}
            />
          </Card>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add / Edit Loan Modal */}
      <Modal visible={loanModal} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Card style={styles.modalBox} padding="lg">
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: Space.lg }}
            >
              <View style={styles.headerRow}>
                <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                  {editingLoan ? 'Edit Loan' : 'Track Loan'}
                </Text>
                <Pressable onPress={() => setLoanModal(false)}>
                  <X size={18} color={theme.textSecondary} />
                </Pressable>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['lent', 'borrowed'] as LoanDirection[]).map((d) => {
                  const active = loanDir === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => setLoanDir(d)}
                      style={[
                        styles.chip,
                        {
                          flex: 1,
                          alignItems: 'center',
                          backgroundColor: active ? theme.utility.brand.bg : theme.bgSecondary,
                          borderColor: active
                            ? theme.utility.brand.border
                            : theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color: active ? theme.utility.brand.text : theme.textSecondary,
                        }}
                      >
                        {d === 'lent' ? 'I Lent Money' : 'I Borrowed'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Input
                label="Title"
                placeholder="e.g. Trip Split"
                value={loanTitle}
                onChangeText={setLoanTitle}
              />
              <Input
                label="Person / Counterparty"
                placeholder="e.g. Alex"
                value={loanParty}
                onChangeText={setLoanParty}
              />
              <Input
                label="Principal Amount"
                keyboardType="decimal-pad"
                placeholder="250"
                value={loanAmount}
                onChangeText={setLoanAmount}
              />

              {/* Account Selector */}
              <View style={{ gap: 6 }}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  {loanDir === 'lent' ? 'Paid From Account' : 'Received Into Account'}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {data.accounts.map((acc) => {
                    const active = loanAccountId === acc.id;
                    return (
                      <Pressable
                        key={acc.id}
                        onPress={() => setLoanAccountId(acc.id)}
                        style={[
                          styles.chipRowItem,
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
                          style={{
                            fontSize: 12,
                            fontWeight: '600',
                            color: active
                              ? theme.utility.brand.text
                              : theme.textSecondary,
                          }}
                        >
                          {acc.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    onPress={() => setLoanAccountId('')}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: !loanAccountId
                          ? theme.utility.brand.bg
                          : theme.bgSecondary,
                        borderColor: !loanAccountId
                          ? theme.utility.brand.border
                          : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: !loanAccountId
                          ? theme.utility.brand.text
                          : theme.textSecondary,
                      }}
                    >
                      No Account (Record Only)
                    </Text>
                  </Pressable>
                </ScrollView>
              </View>

              {!editingLoan && loanAccountId ? (
                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                      Update Account Balance
                    </Text>
                    <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                      {loanDir === 'lent'
                        ? 'Deduct from chosen account & log in ledger'
                        : 'Add to chosen account & log in ledger'}
                    </Text>
                  </View>
                  <Switch
                    value={loanUpdateBalance}
                    trackColor={{ false: theme.borderPrimary, true: Palette.brand[600] }}
                    thumbColor={Palette.white}
                    onValueChange={setLoanUpdateBalance}
                  />
                </View>
              ) : null}

              <Button
                label={editingLoan ? 'Save Changes' : 'Save Loan'}
                onPress={saveLoan}
              />
            </ScrollView>
          </Card>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.xl,
  },
  bannerCard: {
    gap: 4,
  },
  bannerLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  bannerValue: {
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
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
  fieldLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  rowTapArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  itemAmount: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tinyText: {
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'center',
    padding: Space.xl,
  },
  modalBox: {
    gap: Space.lg,
    maxHeight: '88%',
  },
  chip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: 6,
  },
  chipRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: 6,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },
});
