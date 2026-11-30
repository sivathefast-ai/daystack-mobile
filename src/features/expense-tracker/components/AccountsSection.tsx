import { CheckCircle2, Plus, Trash2, X } from 'lucide-react-native';
import React, { useState } from 'react';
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
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import {
  addAccount,
  addAsset,
  addLoanItem,
  deleteAccount,
  deleteAsset,
  deleteLoanItem,
  toggleLoanSettled,
} from '../storage/store';
import {
  ACCOUNT_KIND_META,
  ASSET_KIND_META,
  type AccountKind,
  type AssetKind,
  type FinanceProfileData,
  type LoanDirection,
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
  const [accName, setAccName] = useState('');
  const [accKind, setAccKind] = useState<AccountKind>('bank');
  const [accBalance, setAccBalance] = useState('0');

  const [assetModal, setAssetModal] = useState(false);
  const [assetName, setAssetName] = useState('');
  const [assetKind, setAssetKind] = useState<AssetKind>('stocks');
  const [assetVal, setAssetVal] = useState('');

  const [loanModal, setLoanModal] = useState(false);
  const [loanTitle, setLoanTitle] = useState('');
  const [loanParty, setLoanParty] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDir, setLoanDir] = useState<LoanDirection>('lent');

  const createAcc = () => {
    if (!accName.trim()) return;
    const meta = ACCOUNT_KIND_META[accKind];
    const num = Number(accBalance) || 0;
    addAccount({
      name: accName.trim(),
      kind: accKind,
      initialBalance: num,
      currency,
      color: meta.defaultColor,
      icon: meta.defaultIcon,
      includeInNetWorth: true,
    });
    setAccName('');
    setAccBalance('0');
    setAccModal(false);
  };

  const createAsset = () => {
    const val = Number(assetVal);
    if (!assetName.trim() || !Number.isFinite(val) || val < 0) return;
    const meta = ASSET_KIND_META[assetKind];
    addAsset({
      name: assetName.trim(),
      kind: assetKind,
      valuation: val,
      color: meta.defaultColor,
      icon: meta.defaultIcon,
    });
    setAssetName('');
    setAssetVal('');
    setAssetModal(false);
  };

  const createLoan = () => {
    const amt = Number(loanAmount);
    if (!loanTitle.trim() || !loanParty.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addLoanItem({
      title: loanTitle.trim(),
      direction: loanDir,
      counterparty: loanParty.trim(),
      principal: amt,
    });
    setLoanTitle('');
    setLoanParty('');
    setLoanAmount('');
    setLoanModal(false);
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
            onPress={() => setAccModal(true)}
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
            onPress={() => setAssetModal(true)}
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
            onPress={() => setLoanModal(true)}
            iconLeading={<Plus size={14} color={theme.textSecondary} />}
          />
        </View>

        {data.loans.length === 0 ? (
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Keep track of money lent or borrowed.
          </Text>
        ) : (
          <View style={{ gap: Space.md }}>
            {data.loans.map((loan) => (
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
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                    {loan.title}
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {loan.direction === 'lent' ? 'Lent to' : 'Borrowed from'}{' '}
                    {loan.counterparty} {loan.settled ? '· Settled' : ''}
                  </Text>
                </View>
                <Text style={[styles.itemAmount, { color: theme.textPrimary }]}>
                  {formatMoney(loan.principal, currency, privacyMode)}
                </Text>
                <Pressable onPress={() => deleteLoanItem(loan.id)}>
                  <Trash2 size={16} color={theme.textQuaternary} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* Add Account Modal */}
      <Modal visible={accModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                New Account
              </Text>
              <Pressable onPress={() => setAccModal(false)}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Input label="Account Name" placeholder="e.g. Savings Bank" value={accName} onChangeText={setAccName} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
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
                    <Text style={{ fontSize: 12, fontWeight: '600', color: active ? theme.utility.brand.text : theme.textSecondary }}>
                      {ACCOUNT_KIND_META[k].label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Input label="Initial Balance" keyboardType="numeric" value={accBalance} onChangeText={setAccBalance} />
            <Button label="Create Account" onPress={createAcc} />
          </Card>
        </View>
      </Modal>

      {/* Add Asset Modal */}
      <Modal visible={assetModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                New Asset
              </Text>
              <Pressable onPress={() => setAssetModal(false)}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Input label="Asset Name" placeholder="e.g. Index ETF" value={assetName} onChangeText={setAssetName} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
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
                    <Text style={{ fontSize: 12, fontWeight: '600', color: active ? theme.utility.brand.text : theme.textSecondary }}>
                      {ASSET_KIND_META[k].label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Input label="Current Valuation" keyboardType="numeric" placeholder="5000" value={assetVal} onChangeText={setAssetVal} />
            <Button label="Save Asset" onPress={createAsset} />
          </Card>
        </View>
      </Modal>

      {/* Add Loan Modal */}
      <Modal visible={loanModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.headerRow}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Track Loan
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
                        borderColor: active ? theme.utility.brand.border : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: active ? theme.utility.brand.text : theme.textSecondary }}>
                      {d === 'lent' ? 'I Lent Money' : 'I Borrowed'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Input label="Title" placeholder="e.g. Trip Split" value={loanTitle} onChangeText={setLoanTitle} />
            <Input label="Person / Counterparty" placeholder="e.g. Alex" value={loanParty} onChangeText={setLoanParty} />
            <Input label="Principal Amount" keyboardType="numeric" placeholder="250" value={loanAmount} onChangeText={setLoanAmount} />
            <Button label="Save Loan" onPress={createLoan} />
          </Card>
        </View>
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
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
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
  },
  chip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: 6,
  },
});
