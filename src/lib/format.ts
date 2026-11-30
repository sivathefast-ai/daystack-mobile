export type CurrencyCode =
  | 'USD'
  | 'INR'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'CAD'
  | 'AUD';

export interface CurrencyMeta {
  code: CurrencyCode;
  label: string;
  symbol: string;
  locale: string;
  decimals: number;
}

export const SUPPORTED_CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', label: 'US Dollar (USD)', symbol: '$', locale: 'en-US', decimals: 2 },
  { code: 'INR', label: 'Indian Rupee (INR)', symbol: '₹', locale: 'en-IN', decimals: 2 },
  { code: 'EUR', label: 'Euro (EUR)', symbol: '€', locale: 'en-IE', decimals: 2 },
  { code: 'GBP', label: 'British Pound (GBP)', symbol: '£', locale: 'en-GB', decimals: 2 },
  { code: 'JPY', label: 'Japanese Yen (JPY)', symbol: '¥', locale: 'ja-JP', decimals: 0 },
  { code: 'CAD', label: 'Canadian Dollar (CAD)', symbol: 'CA$', locale: 'en-CA', decimals: 2 },
  { code: 'AUD', label: 'Australian Dollar (AUD)', symbol: 'A$', locale: 'en-AU', decimals: 2 },
];

const CURRENCY_META_MAP: Record<CurrencyCode, CurrencyMeta> = Object.fromEntries(
  SUPPORTED_CURRENCIES.map((item) => [item.code, item])
) as Record<CurrencyCode, CurrencyMeta>;

export function isSupportedCurrency(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && value in CURRENCY_META_MAP;
}

export function getCurrencyMeta(code: CurrencyCode = 'USD'): CurrencyMeta {
  return CURRENCY_META_MAP[code] ?? CURRENCY_META_MAP.USD;
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'USD'
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const meta = getCurrencyMeta(currency);
  try {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency: meta.code,
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    }).format(safe);
  } catch {
    const sign = safe < 0 ? '-' : '';
    return `${sign}${meta.symbol}${Math.abs(safe).toFixed(meta.decimals)}`;
  }
}

export function formatCompactCurrency(
  amount: number,
  currency: CurrencyCode = 'USD'
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const meta = getCurrencyMeta(currency);
  try {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency: meta.code,
      maximumFractionDigits: 0,
    }).format(safe);
  } catch {
    const sign = safe < 0 ? '-' : '';
    return `${sign}${meta.symbol}${Math.round(Math.abs(safe))}`;
  }
}

export function formatLocalDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  return getTodayIsoDate().slice(0, 7);
}

export function offsetIsoDate(daysAgo: number): string {
  const now = new Date();
  now.setDate(now.getDate() - daysAgo);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
