import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import {
  getCurrentMonthKey,
  getTodayIsoDate,
  offsetIsoDate,
  type CurrencyCode,
} from '@/lib/format';
import {
  fetchModuleStateFromCloud,
  getCurrentMobileUserId,
  initMobileAuth,
  pushModuleStateToCloud,
  setFinanceSyncStatus,
  subscribeMobileUserScope,
} from '@/lib/supabase';
import type { BadgeColor } from '@/theme/tokens';
import {
  ACCOUNT_KIND_META,
  ASSET_KIND_META,
  COLOR_OPTIONS,
  DEFAULT_FINANCE_CATEGORIES,
  type Account,
  type AccountInput,
  type Asset,
  type AssetInput,
  type BudgetItem,
  type BudgetPeriod,
  type FinanceCategory,
  type FinanceIconName,
  type FinanceProfileData,
  type FinanceRootState,
  type LabelTag,
  type LoanDirection,
  type LoanItem,
  type ProfileMeta,
  type ProfilePreferences,
  type RecurrenceFrequency,
  type SavingsGoal,
  type SubscriptionItem,
  type Transaction,
  type TransactionInput,
} from '../types/finance';
import { advanceRecurrenceDate } from '../utils/finance';

const BASE_STORAGE_KEY = 'utility-hub:finance-root-v2';

function getStorageKey(userId: string | null): string {
  return userId ? `${BASE_STORAGE_KEY}:${userId}` : BASE_STORAGE_KEY;
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyProfileData(
  currency: CurrencyCode = 'USD',
  monthlyBudget = 2000
): FinanceProfileData {
  const now = '2026-01-01T00:00:00.000Z';
  const bankId = 'acc-checking';
  const cashId = 'acc-cash';

  return {
    accounts: [
      {
        id: bankId,
        name: 'Primary Bank',
        kind: 'bank',
        initialBalance: 0,
        currency,
        color: ACCOUNT_KIND_META.bank.defaultColor,
        icon: ACCOUNT_KIND_META.bank.defaultIcon,
        includeInNetWorth: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: cashId,
        name: 'Cash Wallet',
        kind: 'cash',
        initialBalance: 0,
        currency,
        color: ACCOUNT_KIND_META.cash.defaultColor,
        icon: ACCOUNT_KIND_META.cash.defaultIcon,
        includeInNetWorth: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    assets: [],
    transactions: [],
    templates: [],
    categories: DEFAULT_FINANCE_CATEGORIES.map((c) => ({
      ...c,
      subCategories: [...c.subCategories],
    })),
    labels: [
      { id: 'lbl-essential', name: 'essential', color: 'brand' },
      { id: 'lbl-tax', name: 'tax-deductible', color: 'indigo' },
      { id: 'lbl-work', name: 'work-trip', color: 'blue' },
    ],
    people: [],
    places: [],
    budgets: [],
    goals: [],
    subscriptions: [],
    loans: [],
    splitBills: [],
    preferences: {
      currency,
      monthlyBudget,
      budgetWarningThreshold: 80,
      defaultAccountId: bankId,
      defaultPaymentMethod: 'Card',
      weekStartsOn: 1,
      monthStartsOn: 1,
      periodMode: 'calendar',
      cycleEndInclusive: false,
      privacyMode: false,
      excludedReportCategoryIds: [],
      themeVariant: 'default',
      dashboardWidgets: {
        netWorth: true,
        accounts: true,
        incomeVsExpense: true,
        recentTransactions: true,
      },
    },
  };
}

function createDefaultRootState(): FinanceRootState {
  const now = '2026-01-01T00:00:00.000Z';
  return {
    activeProfileId: 'personal',
    profiles: [
      { id: 'personal', name: 'Personal', kind: 'personal', color: 'brand', createdAt: now },
      { id: 'business', name: 'Business', kind: 'business', color: 'blue', createdAt: now },
    ],
    dataByProfile: {
      personal: createEmptyProfileData('USD', 2000),
      business: createEmptyProfileData('USD', 5000),
    },
  };
}

function normalizeProfileData(raw: unknown): FinanceProfileData {
  const fallback = createEmptyProfileData();
  if (!raw || typeof raw !== 'object') return fallback;
  const rec = raw as Partial<FinanceProfileData>;
  return {
    accounts: Array.isArray(rec.accounts) ? rec.accounts : fallback.accounts,
    assets: Array.isArray(rec.assets) ? rec.assets : [],
    transactions: Array.isArray(rec.transactions) ? rec.transactions : [],
    templates: Array.isArray(rec.templates) ? rec.templates : [],
    categories:
      Array.isArray(rec.categories) && rec.categories.length > 0
        ? (rec.categories as FinanceCategory[])
        : fallback.categories,
    labels: Array.isArray(rec.labels) ? rec.labels : fallback.labels,
    people: Array.isArray(rec.people) ? rec.people : [],
    places: Array.isArray(rec.places) ? rec.places : [],
    budgets: Array.isArray(rec.budgets) ? rec.budgets : [],
    goals: Array.isArray(rec.goals) ? rec.goals : [],
    subscriptions: Array.isArray(rec.subscriptions) ? rec.subscriptions : [],
    loans: Array.isArray(rec.loans) ? rec.loans : [],
    splitBills: Array.isArray(rec.splitBills) ? rec.splitBills : [],
    preferences: {
      ...fallback.preferences,
      ...(rec.preferences ?? {}),
      dashboardWidgets: {
        ...fallback.preferences.dashboardWidgets,
        ...(rec.preferences?.dashboardWidgets ?? {}),
      },
    },
  };
}

function normalizeRootState(raw: unknown): FinanceRootState {
  const fallback = createDefaultRootState();
  if (!raw || typeof raw !== 'object') return fallback;
  const rec = raw as Partial<FinanceRootState>;
  if (!Array.isArray(rec.profiles) || rec.profiles.length === 0) return fallback;

  const dataByProfile: Record<string, FinanceProfileData> = {};
  for (const p of rec.profiles) {
    dataByProfile[p.id] = normalizeProfileData(rec.dataByProfile?.[p.id]);
  }
  const activeProfileId =
    rec.activeProfileId && rec.activeProfileId in dataByProfile
      ? rec.activeProfileId
      : rec.profiles[0].id;

  return { activeProfileId, profiles: rec.profiles, dataByProfile };
}

export interface FinanceStoreSnapshot {
  state: FinanceRootState;
  activeProfile: ProfileMeta;
  data: FinanceProfileData;
  isHydrated: boolean;
}

function buildSnapshot(
  state: FinanceRootState,
  isHydrated: boolean
): FinanceStoreSnapshot {
  const activeProfile =
    state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0];
  const data = state.dataByProfile[activeProfile.id] ?? createEmptyProfileData();
  return { state, activeProfile, data, isHydrated };
}

const SERVER_ROOT_STATE = createDefaultRootState();
const SERVER_SNAPSHOT: FinanceStoreSnapshot = buildSnapshot(SERVER_ROOT_STATE, false);

let clientState: FinanceRootState = SERVER_ROOT_STATE;
let hydrated = false;
let currentSnapshot: FinanceStoreSnapshot = SERVER_SNAPSHOT;
let initStarted = false;
let activeScopeUserId: string | null = null;
let authBound = false;
let cloudPushTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function notify() {
  currentSnapshot = buildSnapshot(clientState, hydrated);
  listeners.forEach((l) => l());
}

function subscribeFinanceStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getFinanceSnapshot(): FinanceStoreSnapshot {
  return currentSnapshot;
}

function getServerFinanceSnapshot(): FinanceStoreSnapshot {
  return SERVER_SNAPSHOT;
}

function scheduleCloudPush(userId: string | null, next: FinanceRootState) {
  if (!userId) return;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  setFinanceSyncStatus('syncing', null);
  cloudPushTimer = setTimeout(() => {
    cloudPushTimer = null;
    if (activeScopeUserId !== userId) return;
    void pushModuleStateToCloud(userId, 'finance', next);
  }, 600);
}

async function persistState(next: FinanceRootState, syncCloud = true): Promise<void> {
  const scopeId = activeScopeUserId;
  clientState = next;
  notify();

  try {
    await AsyncStorage.setItem(getStorageKey(scopeId), JSON.stringify(next));
  } catch {
    // Ignore storage error
  }

  if (syncCloud && scopeId) {
    scheduleCloudPush(scopeId, next);
  }
}

function bindAuthListener() {
  if (authBound) return;
  authBound = true;
  initMobileAuth();
  subscribeMobileUserScope((nextUserId) => {
    if (nextUserId === activeScopeUserId && initStarted) return;
    if (cloudPushTimer) {
      clearTimeout(cloudPushTimer);
      cloudPushTimer = null;
    }
    activeScopeUserId = nextUserId;
    initStarted = false;
    hydrated = false;
    clientState = createDefaultRootState();
    notify();
    void initializeStore();
  });
}

export async function initializeStore(): Promise<void> {
  if (initStarted) return;
  initStarted = true;
  bindAuthListener();

  activeScopeUserId = getCurrentMobileUserId();
  const scopeId = activeScopeUserId;
  let loaded: FinanceRootState | null = null;

  try {
    const raw = await AsyncStorage.getItem(getStorageKey(scopeId));
    if (raw) loaded = normalizeRootState(JSON.parse(raw));
  } catch {
    // Ignore
  }

  if (scopeId) {
    const cloud = await fetchModuleStateFromCloud<FinanceRootState>(scopeId, 'finance');
    if (activeScopeUserId !== scopeId) return;
    if (cloud.exists && cloud.data) {
      loaded = normalizeRootState(cloud.data);
      try {
        await AsyncStorage.setItem(getStorageKey(scopeId), JSON.stringify(loaded));
      } catch {
        // Ignore
      }
    } else if (loaded && !cloud.error) {
      void pushModuleStateToCloud(scopeId, 'finance', loaded);
    }
  } else {
    setFinanceSyncStatus('local', null);
  }

  if (activeScopeUserId !== scopeId) return;
  clientState = loaded ?? createDefaultRootState();
  hydrated = true;
  notify();
}

export async function syncNowWithCloud(): Promise<void> {
  const scopeId = activeScopeUserId;
  if (!scopeId) return;
  const cloud = await fetchModuleStateFromCloud<FinanceRootState>(scopeId, 'finance');
  if (cloud.exists && cloud.data) {
    const normalized = normalizeRootState(cloud.data);
    clientState = normalized;
    notify();
    await AsyncStorage.setItem(getStorageKey(scopeId), JSON.stringify(normalized));
  } else if (!cloud.error) {
    await pushModuleStateToCloud(scopeId, 'finance', clientState);
  }
}

export function useFinanceState(): FinanceStoreSnapshot {
  useEffect(() => {
    void initializeStore();
  }, []);

  return useSyncExternalStore(
    subscribeFinanceStore,
    getFinanceSnapshot,
    getServerFinanceSnapshot
  );
}

function updateActiveProfileData(
  updater: (data: FinanceProfileData) => FinanceProfileData
): void {
  const pid = clientState.activeProfileId;
  const current = clientState.dataByProfile[pid] ?? createEmptyProfileData();
  const nextData = updater(current);
  void persistState({
    ...clientState,
    dataByProfile: { ...clientState.dataByProfile, [pid]: nextData },
  });
}

// ---------- Profiles ----------
export function switchProfile(profileId: string): void {
  if (!(profileId in clientState.dataByProfile)) return;
  void persistState({ ...clientState, activeProfileId: profileId });
}

export function createProfile(
  name: string,
  kind: ProfileMeta['kind'] = 'custom',
  color: BadgeColor = 'brand'
): { ok: boolean; error?: string } {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: 'Profile name is required.' };
  const id = createId('profile');
  const now = new Date().toISOString();
  const activeData = clientState.dataByProfile[clientState.activeProfileId];
  const currency = activeData?.preferences.currency ?? 'USD';

  void persistState({
    ...clientState,
    activeProfileId: id,
    profiles: [...clientState.profiles, { id, name: trimmed, kind, color, createdAt: now }],
    dataByProfile: {
      ...clientState.dataByProfile,
      [id]: createEmptyProfileData(currency, 2000),
    },
  });
  return { ok: true };
}

export function deleteProfile(profileId: string): void {
  if (clientState.profiles.length <= 1) return;
  const nextProfiles = clientState.profiles.filter((p) => p.id !== profileId);
  const nextData = { ...clientState.dataByProfile };
  delete nextData[profileId];
  const nextActive =
    clientState.activeProfileId === profileId ? nextProfiles[0].id : clientState.activeProfileId;
  void persistState({
    activeProfileId: nextActive,
    profiles: nextProfiles,
    dataByProfile: nextData,
  });
}

// ---------- Accounts & Assets ----------
export function addAccount(input: AccountInput): Account {
  const now = new Date().toISOString();
  const acc: Account = { ...input, id: createId('acc'), createdAt: now, updatedAt: now };
  updateActiveProfileData((d) => ({ ...d, accounts: [...d.accounts, acc] }));
  return acc;
}

export function updateAccount(id: string, input: AccountInput): void {
  const now = new Date().toISOString();
  updateActiveProfileData((d) => ({
    ...d,
    accounts: d.accounts.map((a) => (a.id === id ? { ...a, ...input, updatedAt: now } : a)),
  }));
}

export function deleteAccount(id: string): void {
  updateActiveProfileData((d) => {
    if (d.accounts.length <= 1) return d;
    const nextAccounts = d.accounts.filter((a) => a.id !== id);
    const nextDefault =
      d.preferences.defaultAccountId === id
        ? nextAccounts[0].id
        : d.preferences.defaultAccountId;
    return {
      ...d,
      accounts: nextAccounts,
      preferences: { ...d.preferences, defaultAccountId: nextDefault },
    };
  });
}

export function addAsset(input: AssetInput): Asset {
  const now = new Date().toISOString();
  const asset: Asset = { ...input, id: createId('asset'), createdAt: now, updatedAt: now };
  updateActiveProfileData((d) => ({ ...d, assets: [...d.assets, asset] }));
  return asset;
}

export function updateAsset(id: string, input: AssetInput): void {
  const now = new Date().toISOString();
  updateActiveProfileData((d) => ({
    ...d,
    assets: d.assets.map((a) => (a.id === id ? { ...a, ...input, updatedAt: now } : a)),
  }));
}

export function deleteAsset(id: string): void {
  updateActiveProfileData((d) => ({
    ...d,
    assets: d.assets.filter((a) => a.id !== id),
  }));
}

// ---------- Transactions ----------
export function addTransaction(input: TransactionInput): Transaction {
  const now = new Date().toISOString();
  const tx: Transaction = {
    ...input,
    id: createId('tx'),
    labelIds: input.labelIds ?? [],
    createdAt: now,
    updatedAt: now,
  };
  updateActiveProfileData((d) => ({ ...d, transactions: [tx, ...d.transactions] }));
  return tx;
}

export function updateTransaction(id: string, input: TransactionInput): void {
  const now = new Date().toISOString();
  updateActiveProfileData((d) => ({
    ...d,
    transactions: d.transactions.map((tx) =>
      tx.id === id
        ? { ...tx, ...input, labelIds: input.labelIds ?? tx.labelIds, updatedAt: now }
        : tx
    ),
  }));
}

export function deleteTransaction(id: string): void {
  updateActiveProfileData((d) => ({
    ...d,
    transactions: d.transactions.filter((tx) => tx.id !== id),
  }));
}

// ---------- Preferences ----------
export function updateProfilePreferences(patch: Partial<ProfilePreferences>): void {
  updateActiveProfileData((d) => {
    const nextPrefs = { ...d.preferences, ...patch };
    const nextAccounts =
      patch.currency && patch.currency !== d.preferences.currency
        ? d.accounts.map((a) => ({ ...a, currency: patch.currency as CurrencyCode }))
        : d.accounts;
    return { ...d, accounts: nextAccounts, preferences: nextPrefs };
  });
}

export function togglePrivacyMode(): void {
  updateActiveProfileData((d) => ({
    ...d,
    preferences: { ...d.preferences, privacyMode: !d.preferences.privacyMode },
  }));
}

// ---------- Categories & Labels ----------
export function addCategory(input: {
  label: string;
  kind: 'expense' | 'income';
  badgeColor: BadgeColor;
  icon: FinanceIconName;
}): { ok: true; category: FinanceCategory } | { ok: false; error: string } {
  const trimmed = input.label.trim();
  if (!trimmed) return { ok: false, error: 'Category name is required.' };

  const current =
    clientState.dataByProfile[clientState.activeProfileId]?.categories ?? [];
  if (
    current.some(
      (c) =>
        c.kind === input.kind &&
        c.label.toLowerCase() === trimmed.toLowerCase()
    )
  ) {
    return {
      ok: false,
      error: `Category "${trimmed}" already exists for ${input.kind}.`,
    };
  }

  const meta =
    COLOR_OPTIONS.find((c) => c.color === input.badgeColor) ?? COLOR_OPTIONS[0];
  const cat: FinanceCategory = {
    id: createId('cat'),
    label: trimmed,
    kind: input.kind,
    badgeColor: input.badgeColor,
    barColorVar: meta.barColorVar,
    icon: input.icon,
    subCategories: [],
    isCustom: true,
  };
  updateActiveProfileData((d) => ({ ...d, categories: [...d.categories, cat] }));
  return { ok: true, category: cat };
}

export function updateCategoryItem(
  categoryId: string,
  updates: {
    label?: string;
    kind?: 'expense' | 'income';
    badgeColor?: BadgeColor;
    icon?: FinanceIconName;
  }
): { ok: true } | { ok: false; error: string } {
  const current =
    clientState.dataByProfile[clientState.activeProfileId]?.categories ?? [];
  const target = current.find((c) => c.id === categoryId);
  if (!target) return { ok: false, error: 'Category not found.' };

  const nextLabel =
    updates.label !== undefined ? updates.label.trim() : target.label;
  if (!nextLabel) return { ok: false, error: 'Category name is required.' };

  const nextKind =
    target.isCustom && updates.kind ? updates.kind : target.kind;

  if (
    current.some(
      (c) =>
        c.id !== categoryId &&
        c.kind === nextKind &&
        c.label.toLowerCase() === nextLabel.toLowerCase()
    )
  ) {
    return {
      ok: false,
      error: `Category "${nextLabel}" already exists for ${nextKind}.`,
    };
  }

  const nextColor = updates.badgeColor ?? target.badgeColor;
  const meta = COLOR_OPTIONS.find((c) => c.color === nextColor);

  updateActiveProfileData((d) => ({
    ...d,
    categories: d.categories.map((c) =>
      c.id === categoryId
        ? {
            ...c,
            label: nextLabel,
            kind: nextKind,
            badgeColor: nextColor,
            barColorVar: meta?.barColorVar ?? c.barColorVar,
            icon: updates.icon ?? c.icon,
          }
        : c
    ),
  }));
  return { ok: true };
}

export function deleteCategoryItem(id: string): void {
  if (id === 'other' || id === 'other-income') return;
  updateActiveProfileData((d) => {
    const target = d.categories.find((c) => c.id === id);
    if (!target || !target.isCustom) return d;
    const fallbackId = target.kind === 'income' ? 'other-income' : 'other';
    return {
      ...d,
      categories: d.categories.filter((c) => c.id !== id),
      transactions: d.transactions.map((tx) =>
        tx.categoryId === id
          ? { ...tx, categoryId: fallbackId, subCategoryId: undefined }
          : tx
      ),
      budgets: d.budgets.map((b) => ({
        ...b,
        categoryIds: b.categoryIds.filter((catId) => catId !== id),
      })),
    };
  });
}

export function addLabelTag(name: string, color: BadgeColor = 'brand'): LabelTag | null {
  const clean = name.trim().replace(/^#/, '');
  if (!clean) return null;
  const tag: LabelTag = { id: createId('lbl'), name: clean, color };
  updateActiveProfileData((d) => ({ ...d, labels: [...d.labels, tag] }));
  return tag;
}

export function deleteLabelTag(id: string): void {
  updateActiveProfileData((d) => ({
    ...d,
    labels: d.labels.filter((l) => l.id !== id),
  }));
}

// ---------- Budgets, Goals, Subscriptions, Loans ----------
export function addBudgetItem(input: {
  name: string;
  amount: number;
  period: BudgetPeriod;
  categoryIds: string[];
  rolloverEnabled?: boolean;
}): void {
  const item: BudgetItem = {
    id: createId('bdg'),
    name: input.name.trim(),
    amount: Math.round(input.amount * 100) / 100,
    period: input.period,
    categoryIds: input.categoryIds,
    rolloverEnabled: Boolean(input.rolloverEnabled),
    createdAt: new Date().toISOString(),
  };
  updateActiveProfileData((d) => ({ ...d, budgets: [...d.budgets, item] }));
}

export function deleteBudgetItem(id: string): void {
  updateActiveProfileData((d) => ({
    ...d,
    budgets: d.budgets.filter((b) => b.id !== id),
  }));
}

export function addSavingsGoal(input: {
  name: string;
  targetAmount: number;
  savedAmount?: number;
  deadline?: string;
  color?: BadgeColor;
}): void {
  const goal: SavingsGoal = {
    id: createId('goal'),
    name: input.name.trim(),
    targetAmount: Math.round(input.targetAmount * 100) / 100,
    savedAmount: Math.round((input.savedAmount ?? 0) * 100) / 100,
    deadline: input.deadline,
    color: input.color ?? 'brand',
    icon: 'piggy-bank',
    createdAt: new Date().toISOString(),
  };
  updateActiveProfileData((d) => ({ ...d, goals: [...d.goals, goal] }));
}

export function logGoalContribution(id: string, amount: number, accountId?: string): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  const now = new Date().toISOString();
  const today = getTodayIsoDate();
  updateActiveProfileData((d) => {
    const goal = d.goals.find((g) => g.id === id);
    if (!goal) return d;
    const nextGoals = d.goals.map((g) =>
      g.id === id
        ? { ...g, savedAmount: Math.round((g.savedAmount + amount) * 100) / 100 }
        : g
    );
    const nextTxs = accountId
      ? [
          {
            id: createId('tx'),
            type: 'expense' as const,
            title: `Goal: ${goal.name}`,
            amount: Math.round(amount * 100) / 100,
            date: today,
            accountId,
            categoryId: 'other',
            labelIds: [],
            goalId: goal.id,
            notes: 'Savings goal contribution',
            createdAt: now,
            updatedAt: now,
          },
          ...d.transactions,
        ]
      : d.transactions;
    return { ...d, goals: nextGoals, transactions: nextTxs };
  });
}

export function deleteSavingsGoal(id: string): void {
  updateActiveProfileData((d) => ({
    ...d,
    goals: d.goals.filter((g) => g.id !== id),
  }));
}

export function addSubscriptionItem(input: {
  name: string;
  amount: number;
  frequency: RecurrenceFrequency;
  nextDueDate: string;
  accountId: string;
  categoryId: string;
}): void {
  const sub: SubscriptionItem = {
    ...input,
    id: createId('sub'),
    active: true,
  };
  updateActiveProfileData((d) => ({ ...d, subscriptions: [...d.subscriptions, sub] }));
}

export function recordSubscriptionPayment(id: string): void {
  const now = new Date().toISOString();
  const today = getTodayIsoDate();
  updateActiveProfileData((d) => {
    const sub = d.subscriptions.find((s) => s.id === id);
    if (!sub) return d;
    const nextDate = advanceRecurrenceDate(sub.nextDueDate, sub.frequency);
    return {
      ...d,
      subscriptions: d.subscriptions.map((s) =>
        s.id === id ? { ...s, nextDueDate: nextDate } : s
      ),
      transactions: [
        {
          id: createId('tx'),
          type: 'expense',
          title: sub.name,
          amount: sub.amount,
          date: today,
          accountId: sub.accountId,
          categoryId: sub.categoryId,
          labelIds: [],
          notes: `Recurring (${sub.frequency})`,
          createdAt: now,
          updatedAt: now,
        },
        ...d.transactions,
      ],
    };
  });
}

export function deleteSubscriptionItem(id: string): void {
  updateActiveProfileData((d) => ({
    ...d,
    subscriptions: d.subscriptions.filter((s) => s.id !== id),
  }));
}

export function addLoanItem(input: {
  title: string;
  direction: LoanDirection;
  counterparty: string;
  principal: number;
  accountId?: string;
  recordAccountTransaction?: boolean;
  dueDate?: string;
}): void {
  const now = new Date().toISOString();
  const today = getTodayIsoDate();
  const amount = Math.round(input.principal * 100) / 100;
  const loan: LoanItem = {
    id: createId('loan'),
    title: input.title.trim(),
    direction: input.direction,
    counterparty: input.counterparty.trim(),
    principal: amount,
    accountId: input.accountId || undefined,
    dueDate: input.dueDate,
    settled: false,
    repayments: [],
  };
  updateActiveProfileData((d) => {
    const shouldLogTx = Boolean(input.recordAccountTransaction && input.accountId);
    const tx: Transaction | null = shouldLogTx
      ? {
          id: createId('tx'),
          type: input.direction === 'lent' ? 'expense' : 'income',
          title:
            input.direction === 'lent'
              ? `Lent to ${loan.counterparty} (${loan.title})`
              : `Borrowed from ${loan.counterparty} (${loan.title})`,
          amount,
          date: today,
          accountId: input.accountId!,
          categoryId: input.direction === 'lent' ? 'other' : 'other-income',
          labelIds: [],
          loanId: loan.id,
          notes:
            input.direction === 'lent'
              ? 'Loan given'
              : 'Loan received',
          createdAt: now,
          updatedAt: now,
        }
      : null;

    return {
      ...d,
      loans: [loan, ...d.loans],
      transactions: tx ? [tx, ...d.transactions] : d.transactions,
    };
  });
}

export function toggleLoanSettled(id: string): void {
  updateActiveProfileData((d) => ({
    ...d,
    loans: d.loans.map((l) => (l.id === id ? { ...l, settled: !l.settled } : l)),
  }));
}

export function updateLoanItem(
  id: string,
  input: {
    title: string;
    direction: LoanDirection;
    counterparty: string;
    principal: number;
    accountId?: string;
    dueDate?: string;
  }
): void {
  updateActiveProfileData((d) => ({
    ...d,
    loans: d.loans.map((l) =>
      l.id === id
        ? {
            ...l,
            title: input.title.trim(),
            direction: input.direction,
            counterparty: input.counterparty.trim(),
            principal: Math.round(input.principal * 100) / 100,
            accountId: input.accountId || undefined,
            dueDate: input.dueDate,
          }
        : l
    ),
  }));
}

export function deleteLoanItem(id: string): void {
  updateActiveProfileData((d) => ({
    ...d,
    loans: d.loans.filter((l) => l.id !== id),
  }));
}

// ---------- Sample & Reset ----------
export function loadSampleProfileData(): void {
  const today = getTodayIsoDate();
  const monthPrefix = getCurrentMonthKey();
  const now = new Date().toISOString();

  updateActiveProfileData((data) => {
    const primaryAcc = data.accounts[0]?.id ?? 'acc-checking';
    const cashAcc = data.accounts[1]?.id ?? primaryAcc;
    const hasCredit = data.accounts.some((a) => a.kind === 'credit-card');
    const creditAccId = hasCredit
      ? data.accounts.find((a) => a.kind === 'credit-card')!.id
      : createId('acc');

    const nextAccounts: Account[] = hasCredit
      ? data.accounts
      : [
          ...data.accounts.map((a) =>
            a.id === primaryAcc && a.initialBalance === 0
              ? { ...a, initialBalance: 3250 }
              : a
          ),
          {
            id: creditAccId,
            name: 'Rewards Credit Card',
            kind: 'credit-card',
            initialBalance: 0,
            currency: data.preferences.currency,
            color: ACCOUNT_KIND_META['credit-card'].defaultColor,
            icon: ACCOUNT_KIND_META['credit-card'].defaultIcon,
            includeInNetWorth: true,
            createdAt: now,
            updatedAt: now,
          },
        ];

    const sampleAssets: Asset[] =
      data.assets.length > 0
        ? data.assets
        : [
            {
              id: createId('asset'),
              name: 'Index Fund Portfolio',
              kind: 'mutual-funds',
              valuation: 12400,
              color: ASSET_KIND_META['mutual-funds'].defaultColor,
              icon: ASSET_KIND_META['mutual-funds'].defaultIcon,
              notes: 'S&P 500 & Total Market',
              createdAt: now,
              updatedAt: now,
            },
            {
              id: createId('asset'),
              name: 'Gold Reserve',
              kind: 'gold',
              valuation: 2800,
              color: ASSET_KIND_META.gold.defaultColor,
              icon: ASSET_KIND_META.gold.defaultIcon,
              createdAt: now,
              updatedAt: now,
            },
          ];

    const sampleTransactions: Transaction[] = [
      {
        id: createId('tx'),
        type: 'income',
        title: 'Monthly Salary Deposit',
        amount: 4200,
        date: `${monthPrefix}-01`,
        accountId: primaryAcc,
        categoryId: 'salary',
        labelIds: [],
        paymentMethod: 'Bank Transfer',
        notes: 'Direct deposit',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId('tx'),
        type: 'expense',
        title: 'Whole Foods Market',
        amount: 92.4,
        date: today,
        accountId: creditAccId,
        categoryId: 'food',
        subCategoryId: 'groceries',
        labelIds: ['lbl-essential'],
        paymentMethod: 'Card',
        notes: 'Weekly groceries',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId('tx'),
        type: 'expense',
        title: 'City Transit & Fuel',
        amount: 48.5,
        date: offsetIsoDate(1),
        accountId: primaryAcc,
        categoryId: 'transport',
        subCategoryId: 'transit',
        labelIds: [],
        paymentMethod: 'Digital Wallet',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId('tx'),
        type: 'transfer',
        title: 'ATM Cash Withdrawal',
        amount: 150,
        date: offsetIsoDate(2),
        accountId: primaryAcc,
        toAccountId: cashAcc,
        categoryId: 'other',
        labelIds: [],
        paymentMethod: 'Cash',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId('tx'),
        type: 'expense',
        title: 'Apartment Rent',
        amount: 1250,
        date: `${monthPrefix}-03`,
        accountId: primaryAcc,
        categoryId: 'housing',
        subCategoryId: 'rent',
        labelIds: ['lbl-essential'],
        paymentMethod: 'Bank Transfer',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId('tx'),
        type: 'expense',
        title: 'Blue Bottle Coffee',
        amount: 14.75,
        date: offsetIsoDate(3),
        accountId: cashAcc,
        categoryId: 'food',
        subCategoryId: 'coffee',
        labelIds: [],
        paymentMethod: 'Cash',
        createdAt: now,
        updatedAt: now,
      },
    ];

    const sampleBudgets: BudgetItem[] =
      data.budgets.length > 0
        ? data.budgets
        : [
            {
              id: createId('bdg'),
              name: 'Food & Dining Limit',
              amount: 450,
              period: 'monthly',
              categoryIds: ['food'],
              rolloverEnabled: false,
              createdAt: now,
            },
            {
              id: createId('bdg'),
              name: 'Transport & Commute',
              amount: 200,
              period: 'monthly',
              categoryIds: ['transport'],
              rolloverEnabled: false,
              createdAt: now,
            },
          ];

    const sampleGoals: SavingsGoal[] =
      data.goals.length > 0
        ? data.goals
        : [
            {
              id: createId('goal'),
              name: 'Emergency Fund',
              targetAmount: 10000,
              savedAmount: 4800,
              color: 'success',
              icon: 'piggy-bank',
              createdAt: now,
            },
            {
              id: createId('goal'),
              name: 'Japan Trip',
              targetAmount: 3500,
              savedAmount: 1250,
              color: 'brand',
              icon: 'plane',
              createdAt: now,
            },
          ];

    const sampleSubscriptions: SubscriptionItem[] =
      data.subscriptions.length > 0
        ? data.subscriptions
        : [
            {
              id: createId('sub'),
              name: 'Cloud Backup & Tools',
              amount: 19,
              frequency: 'monthly',
              nextDueDate: offsetIsoDate(-5),
              accountId: creditAccId,
              categoryId: 'subscriptions',
              active: true,
            },
          ];

    return {
      ...data,
      accounts: nextAccounts,
      assets: sampleAssets,
      transactions: [...sampleTransactions, ...data.transactions],
      budgets: sampleBudgets,
      goals: sampleGoals,
      subscriptions: sampleSubscriptions,
    };
  });
}

export function getFinanceRootStateSnapshot(): FinanceRootState {
  return clientState;
}

export function exportFinanceBackupJson(): string {
  return JSON.stringify(
    {
      app: 'utility-hub/paisa-finance',
      version: 2,
      exportedAt: new Date().toISOString(),
      state: clientState,
    },
    null,
    2
  );
}

export function importFinanceBackupPayload(
  raw: unknown
): { ok: true; profileCount: number } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid finance backup object.' };
  }
  const rec = raw as Record<string, unknown>;
  const candidate =
    rec.state && typeof rec.state === 'object' ? rec.state : raw;
  const candObj = candidate as Partial<FinanceRootState>;
  if (!Array.isArray(candObj.profiles) || !candObj.dataByProfile) {
    return {
      ok: false,
      error: 'Backup does not contain Expense Tracker profiles.',
    };
  }
  const normalized = normalizeRootState(candidate);
  void persistState(normalized);
  return { ok: true, profileCount: normalized.profiles.length };
}

export function resetActiveProfileData(mode: 'transactions-only' | 'all'): void {
  if (mode === 'transactions-only') {
    updateActiveProfileData((d) => ({ ...d, transactions: [] }));
    return;
  }
  updateActiveProfileData((d) =>
    createEmptyProfileData(d.preferences.currency, d.preferences.monthlyBudget)
  );
}
