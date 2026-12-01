import {
  formatCompactCurrency,
  formatCurrency,
  type CurrencyCode,
} from '@/lib/format';
import {
  DEFAULT_FINANCE_CATEGORIES,
  type Account,
  type BudgetItem,
  type BudgetPeriod,
  type ExpensePeriodMode,
  type FinanceCategory,
  type FinanceProfileData,
  type LoanItem,
  type ProfilePreferences,
  type RecurrenceFrequency,
  type SavingsGoal,
  type SubscriptionItem,
  type Transaction,
  type TransactionType,
} from '../types/finance';

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  privacyMode = false,
  compact = false
): string {
  if (privacyMode) return '•••••';
  return compact
    ? formatCompactCurrency(amount, currency)
    : formatCurrency(amount, currency);
}

export function computeAccountBalances(
  accounts: Account[],
  transactions: Transaction[]
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const account of accounts) {
    balances[account.id] = account.initialBalance;
  }

  for (const tx of transactions) {
    if (tx.type === 'income') {
      if (tx.accountId in balances) balances[tx.accountId] += tx.amount;
    } else if (tx.type === 'expense') {
      if (tx.accountId in balances) balances[tx.accountId] -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.accountId in balances) balances[tx.accountId] -= tx.amount;
      if (tx.toAccountId && tx.toAccountId in balances) {
        balances[tx.toAccountId] += tx.amount;
      }
    }
  }

  for (const id of Object.keys(balances)) {
    balances[id] = Math.round(balances[id] * 100) / 100;
  }
  return balances;
}

export function computeLoanTotals(loans: LoanItem[]): {
  lentOutstanding: number;
  borrowedOutstanding: number;
} {
  let lentOutstanding = 0;
  let borrowedOutstanding = 0;

  for (const loan of loans) {
    if (loan.settled) continue;
    const repaid = loan.repayments.reduce((sum, item) => sum + item.amount, 0);
    const outstanding = Math.max(0, loan.principal - repaid);
    if (loan.direction === 'lent') {
      lentOutstanding += outstanding;
    } else {
      borrowedOutstanding += outstanding;
    }
  }

  return {
    lentOutstanding: Math.round(lentOutstanding * 100) / 100,
    borrowedOutstanding: Math.round(borrowedOutstanding * 100) / 100,
  };
}

export interface DashboardMetrics {
  accountBalances: Record<string, number>;
  totalAccountBalance: number;
  totalAssets: number;
  lentOutstanding: number;
  borrowedOutstanding: number;
  netWorth: number;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  periodMode: ExpensePeriodMode;
  monthIncome: number;
  monthExpense: number;
  monthNetCashflow: number;
  monthTransactionCount: number;
  monthlySeries: {
    monthKey: string;
    label: string;
    income: number;
    expense: number;
  }[];
}

export interface ExpensePeriodBounds {
  startDate: string;
  endDate: string;
  label: string;
  shortLabel: string;
  mode: ExpensePeriodMode;
}

function formatRangeHumanLabel(start: Date, end: Date): string {
  const sameYear = start.getFullYear() === end.getFullYear();
  const sStr = start.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const eStr = end.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${sStr} – ${eStr}`;
}

export function resolveExpensePeriodBounds(
  preferences: Pick<
    ProfilePreferences,
    | 'periodMode'
    | 'monthStartsOn'
    | 'cycleEndInclusive'
    | 'customPeriodStart'
    | 'customPeriodEnd'
  >,
  referenceDateIso: string,
  cycleOffset = 0
): ExpensePeriodBounds {
  const mode: ExpensePeriodMode =
    preferences.periodMode ??
    ((preferences.monthStartsOn || 1) > 1 ? 'billing_cycle' : 'calendar');

  if (mode === 'custom_range' && preferences.customPeriodStart) {
    const baseStart = parseIsoDate(preferences.customPeriodStart);
    const hasEnd =
      preferences.customPeriodEnd &&
      preferences.customPeriodEnd >= preferences.customPeriodStart;
    const baseEnd = hasEnd
      ? parseIsoDate(preferences.customPeriodEnd!)
      : new Date(
          baseStart.getFullYear(),
          baseStart.getMonth() + 1,
          baseStart.getDate()
        );

    let shiftedStart = baseStart;
    let shiftedEnd = baseEnd;
    if (cycleOffset !== 0) {
      if (baseStart.getDate() === baseEnd.getDate()) {
        shiftedStart = new Date(
          baseStart.getFullYear(),
          baseStart.getMonth() + cycleOffset,
          baseStart.getDate()
        );
        shiftedEnd = new Date(
          baseEnd.getFullYear(),
          baseEnd.getMonth() + cycleOffset,
          baseEnd.getDate()
        );
      } else {
        const spanDays =
          Math.max(
            1,
            Math.round((baseEnd.getTime() - baseStart.getTime()) / 86400000) + 1
          );
        shiftedStart = new Date(
          baseStart.getFullYear(),
          baseStart.getMonth(),
          baseStart.getDate() + cycleOffset * spanDays
        );
        shiftedEnd = new Date(
          baseEnd.getFullYear(),
          baseEnd.getMonth(),
          baseEnd.getDate() + cycleOffset * spanDays
        );
      }
    }

    return {
      startDate: toIsoDate(shiftedStart),
      endDate: toIsoDate(shiftedEnd),
      label: formatRangeHumanLabel(shiftedStart, shiftedEnd),
      shortLabel: shiftedStart.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
      mode,
    };
  }

  const ref = parseIsoDate(referenceDateIso);

  if (mode === 'billing_cycle') {
    const startDay = Math.min(
      28,
      Math.max(1, Math.round(preferences.monthStartsOn || 1))
    );
    const anchorStart =
      ref.getDate() >= startDay
        ? new Date(ref.getFullYear(), ref.getMonth(), startDay)
        : new Date(ref.getFullYear(), ref.getMonth() - 1, startDay);
    const cycleStart = new Date(
      anchorStart.getFullYear(),
      anchorStart.getMonth() + cycleOffset,
      startDay
    );
    const nextStart = new Date(
      cycleStart.getFullYear(),
      cycleStart.getMonth() + 1,
      startDay
    );
    const cycleEnd = preferences.cycleEndInclusive
      ? nextStart
      : new Date(
          nextStart.getFullYear(),
          nextStart.getMonth(),
          nextStart.getDate() - 1
        );

    return {
      startDate: toIsoDate(cycleStart),
      endDate: toIsoDate(cycleEnd),
      label: formatRangeHumanLabel(cycleStart, cycleEnd),
      shortLabel: cycleStart.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
      mode,
    };
  }

  const cycleStart = new Date(
    ref.getFullYear(),
    ref.getMonth() + cycleOffset,
    1
  );
  const cycleEnd = new Date(
    cycleStart.getFullYear(),
    cycleStart.getMonth() + 1,
    0
  );
  return {
    startDate: toIsoDate(cycleStart),
    endDate: toIsoDate(cycleEnd),
    label: cycleStart.toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    }),
    shortLabel: cycleStart.toLocaleDateString('en-US', { month: 'short' }),
    mode: 'calendar',
  };
}

export function computeDashboardMetrics(
  profile: FinanceProfileData,
  referenceDateOrMonthKey: string
): DashboardMetrics {
  const accountBalances = computeAccountBalances(
    profile.accounts,
    profile.transactions
  );

  let totalAccountBalance = 0;
  let netWorthAccounts = 0;
  for (const acc of profile.accounts) {
    const bal = accountBalances[acc.id] ?? acc.initialBalance;
    totalAccountBalance += bal;
    if (acc.includeInNetWorth) netWorthAccounts += bal;
  }

  const totalAssets = profile.assets.reduce((sum, a) => sum + a.valuation, 0);
  const { lentOutstanding, borrowedOutstanding } = computeLoanTotals(profile.loans);
  const netWorth =
    Math.round(
      (netWorthAccounts + totalAssets + lentOutstanding - borrowedOutstanding) * 100
    ) / 100;

  const refDateIso =
    referenceDateOrMonthKey.length === 7
      ? `${referenceDateOrMonthKey}-01`
      : referenceDateOrMonthKey;
  const activeBounds = resolveExpensePeriodBounds(
    profile.preferences,
    refDateIso,
    0
  );

  let monthIncome = 0;
  let monthExpense = 0;
  let monthTransactionCount = 0;

  for (const tx of profile.transactions) {
    if (tx.date >= activeBounds.startDate && tx.date <= activeBounds.endDate) {
      monthTransactionCount += 1;
      if (tx.type === 'income') monthIncome += tx.amount;
      if (tx.type === 'expense') monthExpense += tx.amount;
    }
  }

  const monthlySeries = [-5, -4, -3, -2, -1, 0].map((offset) => {
    const b = resolveExpensePeriodBounds(profile.preferences, refDateIso, offset);
    let inc = 0;
    let exp = 0;
    for (const tx of profile.transactions) {
      if (tx.date >= b.startDate && tx.date <= b.endDate) {
        if (tx.type === 'income') inc += tx.amount;
        if (tx.type === 'expense') exp += tx.amount;
      }
    }
    return {
      monthKey: `${b.startDate}_${offset}`,
      label: b.shortLabel,
      income: Math.round(inc * 100) / 100,
      expense: Math.round(exp * 100) / 100,
    };
  });

  return {
    accountBalances,
    totalAccountBalance: Math.round(totalAccountBalance * 100) / 100,
    totalAssets: Math.round(totalAssets * 100) / 100,
    lentOutstanding,
    borrowedOutstanding,
    netWorth,
    periodLabel: activeBounds.label,
    periodStart: activeBounds.startDate,
    periodEnd: activeBounds.endDate,
    periodMode: activeBounds.mode,
    monthIncome: Math.round(monthIncome * 100) / 100,
    monthExpense: Math.round(monthExpense * 100) / 100,
    monthNetCashflow: Math.round((monthIncome - monthExpense) * 100) / 100,
    monthTransactionCount,
    monthlySeries,
  };
}

export function groupTransactionsByDate(
  transactions: Transaction[]
): { date: string; items: Transaction[]; netTotal: number }[] {
  const groups = new Map<string, Transaction[]>();
  const sorted = [...transactions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );

  for (const tx of sorted) {
    const existing = groups.get(tx.date);
    if (existing) existing.push(tx);
    else groups.set(tx.date, [tx]);
  }

  return Array.from(groups.entries()).map(([date, items]) => {
    const netTotal = items.reduce((sum, tx) => {
      if (tx.type === 'income') return sum + tx.amount;
      if (tx.type === 'expense') return sum - tx.amount;
      return sum;
    }, 0);
    return { date, items, netTotal: Math.round(netTotal * 100) / 100 };
  });
}

export function resolveCategory(
  categories: FinanceCategory[],
  categoryId: string
): FinanceCategory {
  return (
    categories.find((c) => c.id === categoryId) ??
    DEFAULT_FINANCE_CATEGORIES.find((c) => c.id === categoryId) ??
    DEFAULT_FINANCE_CATEGORIES[7]
  );
}

export function getSmartTitleSuggestions(
  transactions: Transaction[],
  query: string,
  limit = 5
): {
  title: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  accountId: string;
}[] {
  const normalized = query.trim().toLowerCase();
  const seen = new Set<string>();
  const results: {
    title: string;
    type: TransactionType;
    amount: number;
    categoryId: string;
    accountId: string;
  }[] = [];

  const sorted = [...transactions].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  for (const tx of sorted) {
    const key = tx.title.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    if (normalized && !key.includes(normalized)) continue;
    seen.add(key);
    results.push({
      title: tx.title,
      type: tx.type,
      amount: tx.amount,
      categoryId: tx.categoryId,
      accountId: tx.accountId,
    });
    if (results.length >= limit) break;
  }
  return results;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function advanceRecurrenceDate(
  isoDate: string,
  frequency: RecurrenceFrequency
): string {
  const d = parseIsoDate(isoDate);
  switch (frequency) {
    case 'daily':
      return toIsoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
    case 'weekly':
      return toIsoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7));
    case 'monthly': {
      const targetMonth = d.getMonth() + 1;
      const day = d.getDate();
      const next = new Date(d.getFullYear(), targetMonth, 1);
      const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
      next.setDate(Math.min(day, last));
      return toIsoDate(next);
    }
    case 'yearly': {
      const day = d.getDate();
      const next = new Date(d.getFullYear() + 1, d.getMonth(), 1);
      const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
      next.setDate(Math.min(day, last));
      return toIsoDate(next);
    }
  }
}

function getPeriodBounds(
  period: BudgetPeriod,
  referenceIso: string,
  preferences: Pick<
    ProfilePreferences,
    | 'weekStartsOn'
    | 'monthStartsOn'
    | 'periodMode'
    | 'cycleEndInclusive'
    | 'customPeriodStart'
    | 'customPeriodEnd'
  >,
  customStart?: string,
  customEnd?: string
) {
  const ref = parseIsoDate(referenceIso);
  if (period === 'custom') {
    const start = customStart || referenceIso;
    const end = customEnd && customEnd >= start ? customEnd : start;
    return { start, end, label: `${start} -> ${end}` };
  }
  if (period === 'daily') {
    return { start: referenceIso, end: referenceIso, label: 'Today' };
  }
  if (period === 'weekly') {
    const diff = (ref.getDay() - preferences.weekStartsOn + 7) % 7;
    const start = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - diff);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { start: toIsoDate(start), end: toIsoDate(end), label: 'This week' };
  }
  if (period === 'yearly') {
    const y = ref.getFullYear();
    return { start: `${y}-01-01`, end: `${y}-12-31`, label: `${y}` };
  }
  const resolved = resolveExpensePeriodBounds(preferences, referenceIso, 0);
  return {
    start: resolved.startDate,
    end: resolved.endDate,
    label: resolved.label,
  };
}

export interface BudgetEvaluation {
  budget: BudgetItem;
  periodLabel: string;
  startDate: string;
  endDate: string;
  actual: number;
  limit: number;
  remaining: number;
  percentUsed: number;
  status: 'ok' | 'warning' | 'exceeded';
}

export function evaluateBudgetProgress(
  budget: BudgetItem,
  transactions: Transaction[],
  referenceIso: string,
  preferences: Pick<
    ProfilePreferences,
    | 'weekStartsOn'
    | 'monthStartsOn'
    | 'periodMode'
    | 'cycleEndInclusive'
    | 'customPeriodStart'
    | 'customPeriodEnd'
    | 'budgetWarningThreshold'
  >
): BudgetEvaluation {
  const bounds = getPeriodBounds(
    budget.period,
    referenceIso,
    preferences,
    budget.startDate,
    budget.endDate
  );
  const catSet = new Set(budget.categoryIds);
  let actual = 0;
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.date < bounds.start || tx.date > bounds.end) continue;
    if (catSet.size > 0 && !catSet.has(tx.categoryId)) continue;
    actual += tx.amount;
  }
  actual = Math.round(actual * 100) / 100;
  const remaining = Math.round((budget.amount - actual) * 100) / 100;
  const percentUsed =
    budget.amount > 0 ? Math.round((actual / budget.amount) * 100) : actual > 0 ? 100 : 0;
  const status: BudgetEvaluation['status'] =
    actual > budget.amount
      ? 'exceeded'
      : percentUsed >= preferences.budgetWarningThreshold
        ? 'warning'
        : 'ok';

  return {
    budget,
    periodLabel: bounds.label,
    startDate: bounds.start,
    endDate: bounds.end,
    actual,
    limit: budget.amount,
    remaining,
    percentUsed,
    status,
  };
}

export function evaluateGoalProgress(goal: SavingsGoal, referenceIso: string) {
  const remaining = Math.max(0, Math.round((goal.targetAmount - goal.savedAmount) * 100) / 100);
  const percent =
    goal.targetAmount > 0
      ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100))
      : 0;
  let daysLeft: number | null = null;
  if (goal.deadline) {
    const diff = parseIsoDate(goal.deadline).getTime() - parseIsoDate(referenceIso).getTime();
    daysLeft = Math.ceil(diff / (1000 * 60 * 60 * 24));
  }
  return {
    percent,
    remaining,
    isCompleted: goal.savedAmount >= goal.targetAmount && goal.targetAmount > 0,
    daysLeft,
  };
}

export function computeCategorySpending(
  data: FinanceProfileData,
  monthKeyOrBounds?: string | { startDate: string; endDate: string }
): {
  category: FinanceCategory;
  total: number;
  sharePercent: number;
  count: number;
}[] {
  const map = new Map<string, { total: number; count: number }>();
  let grandTotal = 0;

  for (const tx of data.transactions) {
    if (tx.type !== 'expense') continue;
    if (typeof monthKeyOrBounds === 'string') {
      if (monthKeyOrBounds && !tx.date.startsWith(monthKeyOrBounds)) continue;
    } else if (monthKeyOrBounds) {
      if (
        tx.date < monthKeyOrBounds.startDate ||
        tx.date > monthKeyOrBounds.endDate
      ) {
        continue;
      }
    }
    const prev = map.get(tx.categoryId) ?? { total: 0, count: 0 };
    map.set(tx.categoryId, { total: prev.total + tx.amount, count: prev.count + 1 });
    grandTotal += tx.amount;
  }

  return Array.from(map.entries())
    .map(([categoryId, stat]) => {
      const category = resolveCategory(data.categories, categoryId);
      const total = Math.round(stat.total * 100) / 100;
      const sharePercent = grandTotal > 0 ? Math.round((total / grandTotal) * 100) : 0;
      return { category, total, sharePercent, count: stat.count };
    })
    .sort((a, b) => b.total - a.total);
}

export function computeRecurringSummary(subscriptions: SubscriptionItem[]) {
  let monthly = 0;
  let activeCount = 0;
  for (const sub of subscriptions) {
    if (!sub.active) continue;
    activeCount += 1;
    if (sub.frequency === 'daily') monthly += sub.amount * 30.4375;
    else if (sub.frequency === 'weekly') monthly += sub.amount * (52 / 12);
    else if (sub.frequency === 'monthly') monthly += sub.amount;
    else monthly += sub.amount / 12;
  }
  return {
    activeCount,
    monthlyAverage: Math.round(monthly * 100) / 100,
    annualProjected: Math.round(monthly * 12 * 100) / 100,
  };
}
