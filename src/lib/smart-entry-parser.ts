import AsyncStorage from '@react-native-async-storage/async-storage';

export type SmartExpenseCategory =
  | 'Food'
  | 'Transport'
  | 'Shopping'
  | 'Bills'
  | 'Health'
  | 'Salary'
  | 'Transfer'
  | 'Other';

export type SmartWorkoutMuscle =
  | 'Chest'
  | 'Back'
  | 'Legs'
  | 'Shoulders'
  | 'Arms'
  | 'Wrists'
  | 'Neck'
  | 'Core'
  | 'Cardio'
  | 'Full Body';

export interface SmartExpenseResult {
  module: 'expense';
  type: 'debit' | 'credit';
  amount: number;
  category: SmartExpenseCategory;
  tags: string[];
  merchant: string | null;
  note: string;
}

export interface SmartWorkoutSetTarget {
  weightKg?: number | null;
  reps?: number | null;
}

export interface SmartWorkoutResult {
  module: 'workout';
  exercise: string;
  muscleGroup: SmartWorkoutMuscle;
  sets: number | null;
  reps: number | null;
  repRange?: string | null;
  weightKg: number | null;
  setTargets?: SmartWorkoutSetTarget[] | null;
  durationMin: number | null;
  restSeconds?: number | null;
  supersetGroup?: string | null;
  tags: string[];
  note: string;
}

export interface SmartTaskResult {
  module: 'task';
  title: string;
  priority: 'p1' | 'p2' | 'p3' | 'p4';
  dueToday: boolean;
  tags: string[];
  note: string;
}

export interface SmartNoteResult {
  module: 'note';
  title: string;
  content: string;
  tags: string[];
}

export interface SmartUnknownResult {
  module: 'unknown';
  error: string;
}

export type SmartParseResult =
  | SmartExpenseResult
  | SmartWorkoutResult
  | SmartTaskResult
  | SmartNoteResult
  | SmartUnknownResult;

export type SmartParsedItem =
  | SmartExpenseResult
  | SmartWorkoutResult
  | SmartTaskResult
  | SmartNoteResult;

export type SmartAiMode = 'hybrid' | 'offline';
export type SmartAiProvider = 'auto' | 'gemini' | 'openai';

export interface SmartModelOption {
  id: string;
  label: string;
  provider: 'gemini' | 'openai';
}

export const CUSTOM_MODEL_SENTINEL = '__custom__';

export interface SmartAiConfig {
  mode: SmartAiMode;
  provider: SmartAiProvider;
  model: string;
  customModel: string;
  customApiKey: string;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

export const CURATED_GEMINI_MODELS: SmartModelOption[] = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', provider: 'gemini' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite', provider: 'gemini' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', provider: 'gemini' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', provider: 'gemini' },
];

export const CURATED_OPENAI_MODELS: SmartModelOption[] = [
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini', provider: 'openai' },
  { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini', provider: 'openai' },
  { id: 'gpt-4.1-nano', label: 'GPT-4.1 Nano', provider: 'openai' },
  { id: 'gpt-4o', label: 'GPT-4o', provider: 'openai' },
];

export const SMART_AI_MODELS: SmartModelOption[] = [
  ...CURATED_GEMINI_MODELS,
  ...CURATED_OPENAI_MODELS,
];

const AI_CONFIG_KEY = 'utility-hub:smart-ai-config:v1';

export const DEFAULT_AI_CONFIG: SmartAiConfig = {
  mode: 'hybrid',
  provider: 'auto',
  model: '',
  customModel: '',
  customApiKey: '',
};

export async function loadSmartAiConfig(): Promise<SmartAiConfig> {
  try {
    const raw = await AsyncStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SmartAiConfig>;
    return {
      mode: parsed.mode === 'offline' ? 'offline' : 'hybrid',
      provider:
        parsed.provider === 'gemini' || parsed.provider === 'openai'
          ? parsed.provider
          : 'auto',
      model: typeof parsed.model === 'string' ? parsed.model : '',
      customModel: typeof parsed.customModel === 'string' ? parsed.customModel : '',
      customApiKey: typeof parsed.customApiKey === 'string' ? parsed.customApiKey : '',
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export async function saveSmartAiConfig(cfg: SmartAiConfig): Promise<void> {
  try {
    await AsyncStorage.setItem(AI_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage error
  }
}

const VALID_EXPENSE_CATEGORIES: SmartExpenseCategory[] = [
  'Food',
  'Transport',
  'Shopping',
  'Bills',
  'Health',
  'Salary',
  'Transfer',
  'Other',
];

const VALID_WORKOUT_MUSCLES: SmartWorkoutMuscle[] = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Wrists',
  'Neck',
  'Core',
  'Cardio',
  'Full Body',
];

export function buildSmartAssistantPrompt(userInput: string): string {
  return `You are a smart personal assistant for Daystack, a personal utility hub with Expense Tracker, Workout Tracker, To-Do Tracker, and Notes & Knowledge Base.
Analyze the user's input and classify it as "expense", "workout", "task", or "note" (or multiple entries separated by commas, "and", or newlines).
Return ONLY valid JSON matching either a single object OR { "entries": [ ... ] } containing objects matching these schemas:
1. EXPENSE / INCOME / BANK SMS:
{
  "module": "expense",
  "type": "debit" | "credit",
  "amount": number,
  "category": "Food" | "Transport" | "Shopping" | "Bills" | "Health" | "Salary" | "Transfer" | "Other",
  "tags": ["lowercase", "tags"],
  "merchant": string | null,
  "note": string
}
2. WORKOUT / EXERCISE (including multi-line programs, tables, supersets 6A/6B, rep ranges 3 × 5–8, per-set different weights like 60kgx10, 70kgx8, 80kgx6 or 60/70/80kg, rest times 90 sec / 2.5–3 min, RIR/RPE notes):
{
  "module": "workout",
  "exercise": string,
  "muscleGroup": "Chest" | "Back" | "Legs" | "Shoulders" | "Arms" | "Wrists" | "Neck" | "Core" | "Cardio" | "Full Body",
  "sets": number | null,
  "reps": number | null,
  "repRange": string | null,
  "weightKg": number | null,
  "setTargets": [{ "weightKg": number | null, "reps": number | null }] | null,
  "durationMin": number | null,
  "restSeconds": number | null,
  "supersetGroup": string | null,
  "tags": ["lowercase", "tags"],
  "note": string
}
3. TO-DO TASK:
{
  "module": "task",
  "title": string,
  "priority": "p1" | "p2" | "p3" | "p4",
  "dueToday": boolean,
  "tags": ["lowercase", "tags"],
  "note": string
}
4. QUICK NOTE:
{
  "module": "note",
  "title": string,
  "content": string,
  "tags": ["lowercase", "tags"]
}
Rules:
- Short natural shorthand like "coffee 30" or "petrol 300" is a debit expense with amount 30 / 300 and merchant "Coffee" / "Petrol".
- Prompts starting with "todo:", "task:", or reminders are "task".
- Prompts starting with "note:", "memo:", or "idea:" are "note".
- If multiple items are entered, return { "entries": [ ... ] } with one item each.
- Keep tags short (1-2 words, lowercase, max 3 tags).
- If the input cannot be understood as any of the four, return: { "module": "unknown", "error": "Could not parse input" }.
User input: "${userInput.replaceAll('"', '\\"')}"`;
}

function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const clean: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const tag = item.trim().toLowerCase().replace(/\s+/g, '-');
    if (tag && !clean.includes(tag)) clean.push(tag);
    if (clean.length >= 3) break;
  }
  return clean;
}

export function validateSmartParseResult(raw: unknown): SmartParseResult {
  if (!raw || typeof raw !== 'object') {
    return { module: 'unknown', error: 'Could not parse input' };
  }
  const obj = raw as Record<string, unknown>;

  if (obj.module === 'expense') {
    const amount = Number(obj.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { module: 'unknown', error: 'Could not extract a valid amount' };
    }
    const category = VALID_EXPENSE_CATEGORIES.includes(
      obj.category as SmartExpenseCategory
    )
      ? (obj.category as SmartExpenseCategory)
      : 'Other';
    const type = obj.type === 'credit' ? 'credit' : 'debit';
    const merchant =
      typeof obj.merchant === 'string' && obj.merchant.trim()
        ? obj.merchant.trim()
        : null;
    const note =
      typeof obj.note === 'string' && obj.note.trim()
        ? obj.note.trim()
        : merchant ?? 'Smart Entry';
    return {
      module: 'expense',
      type,
      amount: Math.round(amount * 100) / 100,
      category,
      tags: normalizeTags(obj.tags),
      merchant,
      note,
    };
  }

  if (obj.module === 'workout') {
    const exercise = typeof obj.exercise === 'string' ? obj.exercise.trim() : '';
    if (!exercise) {
      return { module: 'unknown', error: 'Could not identify exercise name' };
    }
    const muscleGroup = VALID_WORKOUT_MUSCLES.includes(
      obj.muscleGroup as SmartWorkoutMuscle
    )
      ? (obj.muscleGroup as SmartWorkoutMuscle)
      : 'Full Body';
    const toPosOrNull = (v: unknown) => {
      if (v === null || v === undefined || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null;
    };
    const repRange =
      typeof obj.repRange === 'string' && obj.repRange.trim()
        ? obj.repRange.trim()
        : null;
    const supersetGroup =
      typeof obj.supersetGroup === 'string' && obj.supersetGroup.trim()
        ? obj.supersetGroup.trim()
        : null;
    const setTargetsRaw = Array.isArray(obj.setTargets)
      ? obj.setTargets
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const rec = item as Record<string, unknown>;
            return {
              weightKg: toPosOrNull(rec.weightKg),
              reps: toPosOrNull(rec.reps),
            };
          })
          .filter(
            (x): x is { weightKg: number | null; reps: number | null } =>
              x !== null && (x.weightKg !== null || x.reps !== null)
          )
      : [];
    return {
      module: 'workout',
      exercise,
      muscleGroup,
      sets: toPosOrNull(obj.sets),
      reps: toPosOrNull(obj.reps),
      repRange,
      weightKg: toPosOrNull(obj.weightKg),
      setTargets: setTargetsRaw.length > 0 ? setTargetsRaw : null,
      durationMin: toPosOrNull(obj.durationMin),
      restSeconds: toPosOrNull(obj.restSeconds),
      supersetGroup,
      tags: normalizeTags(obj.tags),
      note: typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : exercise,
    };
  }

  if (obj.module === 'task') {
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    if (!title) return { module: 'unknown', error: 'Could not identify task title' };
    const prio =
      obj.priority === 'p1' ||
      obj.priority === 'p2' ||
      obj.priority === 'p3' ||
      obj.priority === 'p4'
        ? obj.priority
        : 'p3';
    return {
      module: 'task',
      title,
      priority: prio,
      dueToday: Boolean(obj.dueToday),
      tags: normalizeTags(obj.tags),
      note: typeof obj.note === 'string' ? obj.note.trim() : '',
    };
  }

  if (obj.module === 'note') {
    const title =
      typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim()
        : 'Quick Note';
    const content = typeof obj.content === 'string' ? obj.content.trim() : '';
    if (!content && title === 'Quick Note') {
      return { module: 'unknown', error: 'Could not extract note content' };
    }
    return {
      module: 'note',
      title,
      content: content || title,
      tags: normalizeTags(obj.tags),
    };
  }

  return {
    module: 'unknown',
    error:
      typeof obj.error === 'string' && obj.error.trim()
        ? obj.error.trim()
        : 'Could not parse input',
  };
}

export function validateSmartParseBatchResult(raw: unknown): {
  entries: SmartParsedItem[];
  unknownError?: string;
} {
  if (Array.isArray(raw)) {
    const entries = raw
      .map((item) => validateSmartParseResult(item))
      .filter((r): r is SmartParsedItem => r.module !== 'unknown');
    return entries.length > 0
      ? { entries }
      : { entries: [], unknownError: 'Could not parse input' };
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.entries)) {
      const entries = obj.entries
        .map((item) => validateSmartParseResult(item))
        .filter((r): r is SmartParsedItem => r.module !== 'unknown');
      return entries.length > 0
        ? { entries }
        : { entries: [], unknownError: 'Could not parse input' };
    }
  }

  const single = validateSmartParseResult(raw);
  if (single.module === 'unknown') {
    return { entries: [], unknownError: single.error };
  }
  return { entries: [single] };
}

const WORKOUT_KEYWORDS: { pattern: RegExp; muscle: SmartWorkoutMuscle }[] = [
  { pattern: /\b(reverse\s*wrist\s*curls?|wrist\s*(?:curls?|rollers?|extensions?|flexion|pronation|supination)|wrists?)\b/i, muscle: 'Wrists' },
  { pattern: /\b(pike\s*push[-\s]*ups?|wall\s*handstand|handstand|overhead\s*press|ohp|shoulder\s*press|lateral\s*raises?|face\s*pulls?|rear\s*delts?|upright\s*rows?|arnold\s*press|front\s*raises?)\b/i, muscle: 'Shoulders' },
  { pattern: /\b(chest\s*dips?|bench\s*press|incline.*press|chest\s*press|chest\s*fly|cable\s*fly|pec\s*deck|(?:incline|decline)\s*push[-\s]*ups?|push[-\s]*ups?)\b/i, muscle: 'Chest' },
  { pattern: /\b(rdl|romanian(?:\s+deadlift)?|squat|wall\s*sit|step[-\s]*ups?|glute\s*bridge|leg\s*press|hip\s*thrust|leg\s*extension|leg\s*curl|hamstring(?:\s*curl)?|swiss\s*ball\s*curl|nordic|lunge|calf|calves)\b/i, muscle: 'Legs' },
  { pattern: /\b(deadlift|pull[-\s]*ups?|chin[-\s]*ups?|inverted\s*rows?|bodyweight\s*rows?|superman\s*hold|lat\s*pulldown|barbell\s*row|seal\s*row|machine\s*row|cable\s*row|t-bar\s*row|rows?)\b/i, muscle: 'Back' },
  { pattern: /\b(preacher\s*curls?|hammer\s*curls?|biceps?|curls?|skullcrushers?|triceps?|pushdowns?|overhead\s*extensions?|diamond\s*push[-\s]*ups?|(?:bench|parallel\s*bar)?\s*dips?)\b/i, muscle: 'Arms' },
  { pattern: /\b(neck\s*(?:curl|extension|flexion))\b/i, muscle: 'Neck' },
  { pattern: /\b(plank|crunch|bicycle\s*crunch|leg\s*raise|ab\s*wheel|hollow\s*body|mountain\s*climbers?|core|russian\s*twist)\b/i, muscle: 'Core' },
  { pattern: /\b(ran|run|running|jog|cycling|cycle|bike|swim|walk|hiit|treadmill|jumping\s*jacks?|cardio)\b/i, muscle: 'Cardio' },
];

const EXPENSE_CATEGORY_KEYWORDS: { pattern: RegExp; category: SmartExpenseCategory }[] = [
  { pattern: /\b(swiggy|zomato|uber\s*eats|coffee|cafe|starbucks|tea|chai|lunch|dinner|breakfast|food|restaurant|pizza|burger|grocery|groceries|blinkit|zepto|bakery|whole\s*foods)\b/i, category: 'Food' },
  { pattern: /\b(uber|ola|rapido|fuel|petrol|diesel|shell|metro|bus|train|flight|parking|toll|cab|taxi|transport)\b/i, category: 'Transport' },
  { pattern: /\b(amazon|flipkart|myntra|mall|shoes|clothing|shopping|electronics|apple|store)\b/i, category: 'Shopping' },
  { pattern: /\b(electricity|water\s*bill|gas|wifi|broadband|recharge|rent|maintenance|netflix|spotify|prime|bill|utility|insurance|emi)\b/i, category: 'Bills' },
  { pattern: /\b(pharmacy|apollo|doctor|clinic|hospital|dental|health|medicine|protein|creatine|supplement)\b/i, category: 'Health' },
  { pattern: /\b(salary|payroll|stipend|freelance|dividend|interest\s*credited|bonus|refund|cashback)\b/i, category: 'Salary' },
  { pattern: /\b(transfer|neft|imps|rtgs|self|sent\s*to\s*bank|atm)\b/i, category: 'Transfer' },
];

const CREDIT_HINT_RE = /\b(credited|received|deposited|salary|refund|cashback|got\s+paid|earned)\b/i;
const EXPENSE_HINT_RE = /\b(debited|credited|spent|paid|bought|purchased|rs\.?|inr|₹|\$|€|£|upi|vpa|a\/c|acct|txn|bank|neft|imps|card|sent|received)\b/i;

function titleCase(str: string): string {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

function cleanMerchantCandidate(raw: string): string {
  return raw
    .replace(/\b(on|via|using|ref|no|id|avl|bal|balance|upi|txn)\b.*$/i, '')
    .replace(/[^a-zA-Z0-9@._&\-\s]/g, '')
    .trim()
    .slice(0, 48);
}

const TABLE_HEADER_RE =
  /^(?:#|step|no\.?)?(?:\t|\s{2,}|\s*\|\s*)*exercise\b.*\bsets?\b/i;

function parseDurationValueSeconds(
  rawNum1: string,
  rawNum2: string | undefined,
  unit: string
): number {
  const n1 = Number(rawNum1);
  const n2 = rawNum2 ? Number(rawNum2) : NaN;
  const val = Number.isFinite(n2) ? n2 : n1;
  if (!Number.isFinite(val) || val <= 0) return 0;
  const u = unit.toLowerCase();
  if (u.startsWith('h')) return Math.round(val * 3600);
  if (u.startsWith('m')) return Math.round(val * 60);
  return Math.round(val);
}

function stripLeadingOrderAndSuperset(raw: string): {
  text: string;
  supersetGroup: string | null;
} {
  let text = raw.trim();
  let supersetGroup: string | null = null;

  const prefixMatch =
    /^(?:#?(\d+)([A-Za-z])?[.)]?\s+)(.+)$/.exec(text);
  if (prefixMatch) {
    const num = Number(prefixMatch[1]);
    const suffix = prefixMatch[2];
    const rest = prefixMatch[3].trim();
    const startsWithUnit =
      /^(?:x|×|sets?|reps?|kg|kgs|lbs?|pounds?|min|mins|minutes?|sec|secs|seconds?|km|mi|hr|hrs|hours?|rir|rpe)\b/i.test(
        rest
      );
    if (!startsWithUnit && num > 0 && num <= 30 && rest.length > 0) {
      if (suffix) {
        supersetGroup = `Superset ${num}`;
      }
      text = rest;
    }
  }

  const ssMatch = /^superset\s*[:\-]\s*(.+)$/i.exec(text);
  if (ssMatch) {
    if (!supersetGroup) supersetGroup = 'Superset';
    text = ssMatch[1].trim();
  }

  return { text, supersetGroup };
}

function parseWorkoutEntryOffline(inputText: string): SmartWorkoutResult | null {
  const looksLikeFinanceSms =
    /\b(debited|credited|a\/c|acct|vpa|upi|avl\s*bal|rs\.?|inr|₹)\b/i.test(
      inputText
    );
  if (looksLikeFinanceSms) return null;

  const rawCols = inputText
    .split(/\t+|\s{2,}|\s*\|\s*/)
    .map((c) => c.trim())
    .filter(Boolean);

  const setsXRepsRe = /\b(\d+)\s*[x×]\s*(\d+)(?:\s*[-–—]\s*(\d+))?\b/i;
  const setsOnlyRe = /\b(\d+)\s*sets?\b/i;
  const weightRe = /\b(\d+(?:\.\d+)?)\s*(kg|kgs|lbs?|pounds?)\b/i;
  const restColRe =
    /^(?:rest\s*[:\-]?\s*)?~?(\d+(?:\.\d+)?)(?:\s*[-–—]\s*(\d+(?:\.\d+)?))?\s*(s|sec|secs|seconds?|m|min|mins|minutes?)$/i;
  const inlineRestRe =
    /(?:^|\s)(?:rest\s*[:\-]?\s*)?(\d+(?:\.\d+)?)(?:\s*[-–—]\s*(\d+(?:\.\d+)?))?\s*(sec|secs|seconds?|min|mins|minutes?)(?!\s*[-–—]|\s+(?:eccentric|concentric|pause|hold|tempo))\b/i;
  const durationRe =
    /\b(\d+(?:\.\d+)?)\s*(min|mins|minutes?|hrs?|hours?)\b/i;
  const rirNoteRe =
    /\b(\d+(?:\s*[-–—]\s*\d+)?\s*(?:RIR|RPE)\b.*)$/i;

  if (rawCols.length >= 2) {
    const cols = [...rawCols];
    let supersetGroup: string | null = null;

    const firstTokenMatch = /^(?:#?(\d+)([A-Za-z])?)[.)]?$/.exec(cols[0]);
    if (firstTokenMatch) {
      if (firstTokenMatch[2]) {
        supersetGroup = `Superset ${firstTokenMatch[1]}`;
      }
      cols.shift();
    }

    let sets: number | null = null;
    let reps: number | null = null;
    let repRange: string | null = null;
    let weightKg: number | null = null;
    let restSeconds: number | null = null;
    let durationMin: number | null = null;
    let exerciseRaw = '';
    const noteParts: string[] = [];

    for (const col of cols) {
      const sr = setsXRepsRe.exec(col);
      if (sr && sets === null) {
        sets = Number(sr[1]);
        const rMin = Number(sr[2]);
        const rMax = sr[3] ? Number(sr[3]) : null;
        reps = rMax ?? rMin;
        repRange = rMax ? `${rMin}-${rMax}` : null;
        const wInSr = weightRe.exec(col);
        if (wInSr && weightKg === null) {
          const val = Number(wInSr[1]);
          weightKg = /^lbs?|pounds?$/i.test(wInSr[2])
            ? Math.round((val / 2.20462) * 10) / 10
            : val;
        }
        continue;
      }

      const rc = restColRe.exec(col);
      if (rc && restSeconds === null && (sets !== null || noteParts.length === 0)) {
        const secs = parseDurationValueSeconds(rc[1], rc[2], rc[3]);
        if (secs > 0 && secs <= 900 && exerciseRaw) {
          restSeconds = secs;
          continue;
        }
      }

      const wc = /^\s*(\d+(?:\.\d+)?)\s*(kg|kgs|lbs?|pounds?)\s*$/i.exec(col);
      if (wc && weightKg === null) {
        const val = Number(wc[1]);
        weightKg = /^lbs?|pounds?$/i.test(wc[2])
          ? Math.round((val / 2.20462) * 10) / 10
          : val;
        continue;
      }

      if (!exerciseRaw) {
        const cleaned = stripLeadingOrderAndSuperset(col);
        exerciseRaw = cleaned.text;
        if (cleaned.supersetGroup && !supersetGroup) {
          supersetGroup = cleaned.supersetGroup;
        }
        const inlineWeight = weightRe.exec(exerciseRaw);
        if (inlineWeight && weightKg === null) {
          const val = Number(inlineWeight[1]);
          weightKg = /^lbs?|pounds?$/i.test(inlineWeight[2])
            ? Math.round((val / 2.20462) * 10) / 10
            : val;
          exerciseRaw = exerciseRaw.replace(inlineWeight[0], '').trim();
        }
      } else if (sets === null && /^\d{1,2}$/.test(col)) {
        sets = Number(col);
      } else if (
        sets !== null &&
        reps === null &&
        /^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?(?:\s*\/\s*(?:leg|side|arm))?$/i.test(col)
      ) {
        const rm =
          /^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?/i.exec(col);
        if (rm) {
          const rMin = Number(rm[1]);
          const rMax = rm[2] ? Number(rm[2]) : null;
          reps = rMax ?? rMin;
          repRange = rMax ? `${rMin}-${rMax}` : null;
        }
      } else if (
        sets !== null &&
        reps !== null &&
        restSeconds !== null &&
        /^(\d(?:\.\d)?)(?:\s*[-–—]\s*(\d(?:\.\d)?))?$/.test(col)
      ) {
        noteParts.push(`${col} RIR`);
      } else {
        noteParts.push(col);
      }
    }

    if (exerciseRaw) {
      const matchedWorkoutRule =
        WORKOUT_KEYWORDS.find((k) => k.pattern.test(exerciseRaw)) ??
        WORKOUT_KEYWORDS.find((k) => k.pattern.test(inputText));
      if (matchedWorkoutRule || sets !== null || restSeconds !== null) {
        const muscleGroup = matchedWorkoutRule?.muscle ?? 'Full Body';
        if (muscleGroup === 'Cardio' && restSeconds && !durationMin) {
          durationMin = Math.round((restSeconds / 60) * 10) / 10;
          restSeconds = null;
        }
        const finalExercise =
          exerciseRaw === exerciseRaw.toLowerCase()
            ? titleCase(exerciseRaw)
            : exerciseRaw;
        return {
          module: 'workout',
          exercise: finalExercise,
          muscleGroup,
          sets,
          reps,
          repRange,
          weightKg,
          durationMin,
          restSeconds,
          supersetGroup,
          tags: normalizeTags([muscleGroup.toLowerCase()]),
          note: noteParts.join(' · ') || finalExercise,
        };
      }
    }
  }

  // Fallback for single-space lines (including collapsed-tab copy-paste & per-set weights)
  const multiWeightRepPairs = Array.from(
    inputText.matchAll(/\b(\d+(?:\.\d+)?)\s*(kg|kgs|lbs?|pounds?)\s*[x×]\s*(\d+)\b/gi)
  );
  const slashWeightsMatch = inputText.match(
    /\b(\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)+)\s*(kg|kgs|lbs?|pounds?)\b/i
  );
  const setsXRepsMatch = inputText.match(setsXRepsRe);
  const weightMatch = inputText.match(weightRe);
  const matchedWorkoutRule = WORKOUT_KEYWORDS.find((k) => k.pattern.test(inputText));
  const hasWorkoutCue = Boolean(
    matchedWorkoutRule ||
      setsXRepsMatch ||
      weightMatch ||
      multiWeightRepPairs.length > 0 ||
      slashWeightsMatch ||
      /\b(RIR|RPE|superset)\b/i.test(inputText)
  );
  if (!hasWorkoutCue) return null;

  const stripped = stripLeadingOrderAndSuperset(inputText);
  let working = stripped.text;
  const supersetGroup = stripped.supersetGroup;

  let note = '';
  const rirMatch = rirNoteRe.exec(working);
  if (rirMatch) {
    note = rirMatch[1].trim();
    working = working.slice(0, rirMatch.index).trim();
  }

  let sets = setsXRepsMatch
    ? Number(setsXRepsMatch[1])
    : setsOnlyRe.exec(working)
      ? Number(setsOnlyRe.exec(working)![1])
      : null;
  const rMin = setsXRepsMatch ? Number(setsXRepsMatch[2]) : null;
  const rMax = setsXRepsMatch?.[3] ? Number(setsXRepsMatch[3]) : null;
  let reps = rMax ?? rMin ?? null;
  const repRange = rMin !== null && rMax !== null ? `${rMin}-${rMax}` : null;

  let weightKg = weightMatch
    ? /^lbs?|pounds?$/i.test(weightMatch[2])
      ? Math.round((Number(weightMatch[1]) / 2.20462) * 10) / 10
      : Number(weightMatch[1])
    : null;

  let setTargets: SmartWorkoutSetTarget[] | null = null;
  if (multiWeightRepPairs.length >= 2) {
    setTargets = multiWeightRepPairs.map((m) => ({
      weightKg: /^lbs?|pounds?$/i.test(m[2])
        ? Math.round((Number(m[1]) / 2.20462) * 10) / 10
        : Number(m[1]),
      reps: Number(m[3]),
    }));
    sets = setTargets.length;
    weightKg = setTargets[0]?.weightKg ?? weightKg;
    reps = setTargets[0]?.reps ?? reps;
    working = working.replace(
      /\b(\d+(?:\.\d+)?)\s*(kg|kgs|lbs?|pounds?)\s*[x×]\s*(\d+)\b/gi,
      ' '
    );
  } else if (slashWeightsMatch) {
    const unit = slashWeightsMatch[2];
    const parts = slashWeightsMatch[1]
      .split('/')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (parts.length >= 2) {
      setTargets = parts.map((val) => ({
        weightKg: /^lbs?|pounds?$/i.test(unit)
          ? Math.round((val / 2.20462) * 10) / 10
          : val,
        reps,
      }));
      sets = setTargets.length;
      weightKg = setTargets[0]?.weightKg ?? weightKg;
      working = working.replace(slashWeightsMatch[0], ' ');
    }
  }

  const muscleGroup = matchedWorkoutRule?.muscle ?? 'Full Body';
  let restSeconds: number | null = null;
  let durationMin: number | null = null;

  if (muscleGroup === 'Cardio') {
    const durMatch = working.match(durationRe);
    if (durMatch) {
      durationMin =
        durMatch[2].toLowerCase().startsWith('h')
          ? Math.round(Number(durMatch[1]) * 60)
          : Number(durMatch[1]);
      working = working.replace(durMatch[0], ' ');
    }
  } else {
    const restMatch = inlineRestRe.exec(working);
    if (restMatch) {
      const secs = parseDurationValueSeconds(
        restMatch[1],
        restMatch[2],
        restMatch[3]
      );
      if (secs > 0 && secs <= 900) {
        restSeconds = secs;
        working = (
          working.slice(0, restMatch.index) +
          ' ' +
          working.slice(restMatch.index + restMatch[0].length)
        ).trim();
      }
    }
  }

  const exerciseCleaned = working
    .replace(setsXRepsRe, ' ')
    .replace(setsOnlyRe, ' ')
    .replace(weightRe, ' ')
    .replace(/[,;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const finalExercise = exerciseCleaned
    ? exerciseCleaned === exerciseCleaned.toLowerCase()
      ? titleCase(exerciseCleaned)
      : exerciseCleaned
    : 'Workout Exercise';

  return {
    module: 'workout',
    exercise: finalExercise,
    muscleGroup,
    sets,
    reps,
    repRange,
    weightKg,
    setTargets,
    durationMin,
    restSeconds,
    supersetGroup,
    tags: normalizeTags([muscleGroup.toLowerCase()]),
    note: note || inputText,
  };
}

export function parseSmartEntryOffline(input: string): SmartParseResult {
  const text = input.trim();
  if (!text) return { module: 'unknown', error: 'Please enter a sentence or SMS to parse.' };
  if (TABLE_HEADER_RE.test(text)) {
    return { module: 'unknown', error: 'Table header skipped' };
  }

  const notePrefix = /^(?:note|memo|idea|jot)\s*[:\-]\s*(.+)$/i.exec(text);
  if (notePrefix) {
    const rawBody = notePrefix[1].trim();
    const inlineTags = Array.from(rawBody.matchAll(/#([a-z0-9_-]+)/gi)).map((m) =>
      m[1].toLowerCase()
    );
    const cleanedBody = rawBody.replace(/#[a-z0-9_-]+/gi, '').trim();
    const firstSentence = cleanedBody.split(/[\n.]/)[0]?.trim() || 'Quick Note';
    return {
      module: 'note',
      title: firstSentence.slice(0, 60),
      content: cleanedBody || rawBody,
      tags: inlineTags.slice(0, 3),
    };
  }

  const taskPrefix = /^(?:todo|task|remind(?:\s+me)?(?:\s+to)?)\s*[:\-]?\s+(.+)$/i.exec(text);
  if (taskPrefix) {
    const rawTask = taskPrefix[1].trim();
    const inlineTags = Array.from(rawTask.matchAll(/#([a-z0-9_-]+)/gi)).map((m) =>
      m[1].toLowerCase()
    );
    const prioMatch = /\b(p[1-4]|urgent|high)\b/i.exec(rawTask);
    const priority: 'p1' | 'p2' | 'p3' | 'p4' = prioMatch
      ? prioMatch[1].toLowerCase() === 'urgent' || prioMatch[1].toLowerCase() === 'p1'
        ? 'p1'
        : prioMatch[1].toLowerCase() === 'high' || prioMatch[1].toLowerCase() === 'p2'
          ? 'p2'
          : prioMatch[1].toLowerCase() === 'p4'
            ? 'p4'
            : 'p3'
      : 'p3';
    const dueToday = /\b(today|tonight|asap|urgent)\b/i.test(rawTask);
    const cleanedTitle = rawTask
      .replace(/#[a-z0-9_-]+/gi, '')
      .replace(/\b(p[1-4])\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    return {
      module: 'task',
      title: cleanedTitle || rawTask,
      priority,
      dueToday,
      tags: inlineTags.slice(0, 3),
      note: '',
    };
  }

  const looksLikeFinanceSms =
    /\b(debited|credited|a\/c|acct|vpa|upi|avl\s*bal|rs\.?|inr|₹)\b/i.test(text);

  const workoutParsed = parseWorkoutEntryOffline(text);
  if (workoutParsed) {
    return workoutParsed;
  }

  const currencyAmountMatch =
    text.match(/(?:rs\.?|inr|₹|\$|€|£)\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i) ??
    text.match(/([0-9][0-9,]*(?:\.\d{1,2})?)\s*(?:rs\.?|inr|rupees?)/i);
  const matchedCat = EXPENSE_CATEGORY_KEYWORDS.find((c) => c.pattern.test(text));
  const standaloneNumberMatch = text.match(/\b(\d+(?:\.\d{1,2})?)\b/);
  const hasDescriptiveText = /[a-zA-Z]{2,}/.test(
    text.replace(/\b(\d+(?:\.\d{1,2})?)\b/g, '').trim()
  );
  const looksLikeExpense =
    Boolean(currencyAmountMatch) ||
    EXPENSE_HINT_RE.test(text) ||
    Boolean(matchedCat) ||
    (Boolean(standaloneNumberMatch) && hasDescriptiveText);

  const amountStr =
    currencyAmountMatch?.[1] ?? (looksLikeExpense ? standaloneNumberMatch?.[1] : undefined);
  const amount = amountStr ? Number(amountStr.replace(/,/g, '')) : NaN;

  if (Number.isFinite(amount) && amount > 0 && looksLikeExpense) {
    const type: 'debit' | 'credit' = CREDIT_HINT_RE.test(text) ? 'credit' : 'debit';
    let category: SmartExpenseCategory =
      matchedCat?.category ?? (type === 'credit' ? 'Salary' : 'Other');
    if (type === 'credit' && category === 'Other') category = 'Salary';

    const vpaMatch = text.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+)/);
    const merchantPrepMatch = text.match(
      /\b(?:at|to|from|for|merchant)\s+([a-zA-Z0-9][a-zA-Z0-9@._&\-\s]{1,40})/i
    );
    let merchant: string | null = null;
    if (merchantPrepMatch) {
      const cleaned = cleanMerchantCandidate(merchantPrepMatch[1]);
      if (cleaned) merchant = cleaned;
    } else if (vpaMatch) {
      merchant = vpaMatch[1];
    } else if (!looksLikeFinanceSms) {
      const shorthandLabel = text
        .replace(/(?:rs\.?|inr|₹|\$|€|£)\s*[0-9][0-9,]*(?:\.\d{1,2})?/gi, '')
        .replace(/\b\d+(?:\.\d{1,2})?\b/g, '')
        .replace(/\b(spent|paid|bought|for|on|rs|inr|rupees?)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (shorthandLabel) merchant = titleCase(shorthandLabel.slice(0, 48));
    }

    const tags = normalizeTags([
      category.toLowerCase(),
      /\b(upi|vpa)\b/i.test(text) ? 'upi' : '',
      looksLikeFinanceSms ? 'bank-sms' : '',
    ]);

    return {
      module: 'expense',
      type,
      amount: Math.round(amount * 100) / 100,
      category,
      tags,
      merchant,
      note: text,
    };
  }

  return { module: 'unknown', error: 'Could not parse input' };
}

export function parseSmartEntryBatchOffline(input: string): {
  entries: SmartParsedItem[];
  unknownError?: string;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return { entries: [], unknownError: 'Please enter a sentence or SMS to parse.' };
  }

  const looksLikeSingleBankSms =
    /\b(debited|credited|a\/c|acct|vpa|avl\s*bal|ref\s*no|utr)\b/i.test(trimmed) &&
    !trimmed.includes('\n');

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => Boolean(l) && !TABLE_HEADER_RE.test(l));

  if (lines.length > 1) {
    const parsedItems: SmartParsedItem[] = [];
    for (const line of lines) {
      const hasStructuredLine =
        line.includes('\t') ||
        /\s{2,}/.test(line) ||
        /\d+\s*[x×]\s*\d+/i.test(line) ||
        /\d+\s*(?:kg|kgs|lbs?)\s*[x×]/i.test(line) ||
        /\b(?:RIR|RPE|superset)\b/i.test(line) ||
        /^(?:note|memo|idea|jot|todo|task)\b/i.test(line) ||
        /\b(debited|credited|a\/c|acct|vpa|avl\s*bal|ref\s*no|utr)\b/i.test(line);

      if (hasStructuredLine) {
        const res = parseSmartEntryOffline(line);
        if (res.module !== 'unknown') parsedItems.push(res);
      } else {
        const subParts = line
          .split(/;|,(?!\d{3}\b)|\band\b/i)
          .map((p) => p.trim())
          .filter(Boolean);
        for (const sub of subParts) {
          const res = parseSmartEntryOffline(sub);
          if (res.module !== 'unknown') parsedItems.push(res);
        }
      }
    }
    if (parsedItems.length > 0) return { entries: parsedItems };
  }

  if (!looksLikeSingleBankSms) {
    const hasStructuredSingleLine =
      trimmed.includes('\t') ||
      /\d+\s*[x×]\s*\d+/i.test(trimmed) ||
      /\d+\s*(?:kg|kgs|lbs?)\s*[x×]/i.test(trimmed) ||
      /\b(?:RIR|RPE|superset)\b/i.test(trimmed) ||
      /^(?:note|memo|idea|jot|todo|task)\b/i.test(trimmed);

    if (!hasStructuredSingleLine) {
      const parts = trimmed
        .split(/;|,(?!\d{3}\b)|\band\b/i)
        .map((p) => p.trim())
        .filter(Boolean);

      if (parts.length > 1) {
        const parsedItems = parts
          .map((part) => parseSmartEntryOffline(part))
          .filter((r): r is SmartParsedItem => r.module !== 'unknown');
        if (parsedItems.length > 0) return { entries: parsedItems };
      }
    }
  }

  const single = parseSmartEntryOffline(trimmed);
  if (single.module === 'unknown') return { entries: [], unknownError: single.error };
  return { entries: [single] };
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('No valid JSON returned by model');
  }
}

function resolveProvider(cfg: SmartAiConfig): {
  provider: 'gemini' | 'openai' | null;
  apiKey: string;
} {
  const key = cfg.customApiKey.trim();
  if (!key) return { provider: null, apiKey: '' };
  if (cfg.provider === 'gemini') return { provider: 'gemini', apiKey: key };
  if (cfg.provider === 'openai') return { provider: 'openai', apiKey: key };
  return {
    provider: key.startsWith('sk-') ? 'openai' : 'gemini',
    apiKey: key,
  };
}

function resolveModelId(cfg: SmartAiConfig, fallback: string): string {
  const raw =
    cfg.model === CUSTOM_MODEL_SENTINEL ? cfg.customModel : cfg.model;
  const cleaned = raw.trim().replace(/^models\//, '');
  if (!cleaned || !/^[a-zA-Z0-9._:-]{2,80}$/.test(cleaned)) {
    return fallback;
  }
  return cleaned;
}

export async function fetchAvailableSmartModels(
  config: SmartAiConfig
): Promise<{
  live: boolean;
  provider: 'gemini' | 'openai' | null;
  models: SmartModelOption[];
  error?: string;
}> {
  const { provider, apiKey } = resolveProvider(config);
  if (!provider || !apiKey) {
    const fallbackModels =
      config.provider === 'openai'
        ? CURATED_OPENAI_MODELS
        : config.provider === 'gemini'
          ? CURATED_GEMINI_MODELS
          : SMART_AI_MODELS;
    return {
      live: false,
      provider,
      models: fallbackModels,
      error: 'Enter an API key first to fetch live models (showing curated defaults).',
    };
  }

  try {
    if (provider === 'gemini') {
      const res = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',
        { headers: { 'x-goog-api-key': apiKey } }
      );
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        return {
          live: false,
          provider: 'gemini',
          models: CURATED_GEMINI_MODELS,
          error: errJson?.error?.message || `Gemini returned HTTP ${res.status}`,
        };
      }
      const data = (await res.json()) as {
        models?: {
          name?: string;
          displayName?: string;
          supportedGenerationMethods?: string[];
        }[];
      };
      const liveModels: SmartModelOption[] = (data.models ?? [])
        .filter(
          (m) =>
            Boolean(m.name) &&
            (m.name ?? '').includes('gemini') &&
            (m.supportedGenerationMethods ?? []).includes('generateContent')
        )
        .map((m) => {
          const id = (m.name ?? '').replace(/^models\//, '');
          return {
            id,
            label: m.displayName ? `${m.displayName} (${id})` : id,
            provider: 'gemini' as const,
          };
        })
        .sort((a, b) => b.id.localeCompare(a.id));

      return {
        live: liveModels.length > 0,
        provider: 'gemini',
        models: liveModels.length > 0 ? liveModels : CURATED_GEMINI_MODELS,
      };
    }

    const res = await fetch('https://api.openai.com/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return {
        live: false,
        provider: 'openai',
        models: CURATED_OPENAI_MODELS,
        error: errJson?.error?.message || `OpenAI returned HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as { data?: { id?: string }[] };
    const excluded = [
      'embedding',
      'tts',
      'whisper',
      'dall-e',
      'moderation',
      'audio',
      'realtime',
      'transcribe',
      'search',
      'image',
      'codex',
    ];
    const liveModels: SmartModelOption[] = (data.data ?? [])
      .map((m) => m.id ?? '')
      .filter(
        (id) =>
          Boolean(id) &&
          /^(gpt-|o1|o3|o4)/.test(id) &&
          !excluded.some((kw) => id.toLowerCase().includes(kw))
      )
      .sort((a, b) => b.localeCompare(a))
      .map((id) => ({ id, label: id, provider: 'openai' as const }));

    return {
      live: liveModels.length > 0,
      provider: 'openai',
      models: liveModels.length > 0 ? liveModels : CURATED_OPENAI_MODELS,
    };
  } catch {
    return {
      live: false,
      provider,
      models: provider === 'openai' ? CURATED_OPENAI_MODELS : CURATED_GEMINI_MODELS,
      error: 'Network unavailable — showing curated defaults.',
    };
  }
}

export async function analyzeSmartEntry(
  input: string,
  config: SmartAiConfig
): Promise<{
  entries: SmartParsedItem[];
  source: 'ai' | 'offline';
  modelLabel?: string;
  warning?: string;
  error?: string;
}> {
  const trimmed = input.trim();
  if (!trimmed) {
    return { entries: [], source: 'offline', error: 'Please enter a sentence or SMS to parse.' };
  }

  if (config.mode === 'hybrid') {
    const { provider, apiKey } = resolveProvider(config);
    if (provider && apiKey) {
      const prompt = buildSmartAssistantPrompt(trimmed);
      try {
        if (provider === 'gemini') {
          const model = resolveModelId(config, DEFAULT_GEMINI_MODEL);
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey,
              },
              body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: { responseMimeType: 'application/json' },
              }),
            }
          );
          if (res.ok) {
            const payload = (await res.json()) as {
              candidates?: { content?: { parts?: { text?: string }[] } }[];
            };
            const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
            const batch = validateSmartParseBatchResult(extractJsonObject(rawText));
            if (batch.entries.length > 0) {
              return { entries: batch.entries, source: 'ai', modelLabel: model };
            }
          } else {
            const errJson = (await res.json().catch(() => ({}))) as {
              error?: { message?: string };
            };
            const offline = parseSmartEntryBatchOffline(trimmed);
            return {
              entries: offline.entries,
              source: 'offline',
              warning: errJson?.error?.message
                ? `Gemini error (${errJson.error.message}) — used offline parser.`
                : `Gemini returned HTTP ${res.status} — used offline parser.`,
              error: offline.unknownError,
            };
          }
        } else if (provider === 'openai') {
          const model = resolveModelId(config, DEFAULT_OPENAI_MODEL);
          const res = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model,
              temperature: 0.1,
              response_format: { type: 'json_object' },
              messages: [{ role: 'user', content: prompt }],
            }),
          });
          if (res.ok) {
            const payload = (await res.json()) as {
              choices?: { message?: { content?: string } }[];
            };
            const rawText = payload.choices?.[0]?.message?.content ?? '';
            const batch = validateSmartParseBatchResult(extractJsonObject(rawText));
            if (batch.entries.length > 0) {
              return { entries: batch.entries, source: 'ai', modelLabel: model };
            }
          } else {
            const errJson = (await res.json().catch(() => ({}))) as {
              error?: { message?: string };
            };
            const offline = parseSmartEntryBatchOffline(trimmed);
            return {
              entries: offline.entries,
              source: 'offline',
              warning: errJson?.error?.message
                ? `OpenAI error (${errJson.error.message}) — used offline parser.`
                : `OpenAI returned HTTP ${res.status} — used offline parser.`,
              error: offline.unknownError,
            };
          }
        }
      } catch {
        const offline = parseSmartEntryBatchOffline(trimmed);
        return {
          entries: offline.entries,
          source: 'offline',
          warning: 'Network unavailable — used offline parser.',
          error: offline.unknownError,
        };
      }
    }
  }

  const offline = parseSmartEntryBatchOffline(trimmed);
  return {
    entries: offline.entries,
    source: 'offline',
    error: offline.unknownError,
  };
}
