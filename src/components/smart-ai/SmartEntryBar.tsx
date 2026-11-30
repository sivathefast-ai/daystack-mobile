import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Settings2,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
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
import {
  addLabelTag,
  addTransaction,
  useFinanceState,
} from '@/features/expense-tracker/storage/store';
import type { TransactionType } from '@/features/expense-tracker/types/finance';
import { getTodayIsoDate } from '@/lib/format';
import {
  analyzeSmartEntry,
  CURATED_GEMINI_MODELS,
  CURATED_OPENAI_MODELS,
  CUSTOM_MODEL_SENTINEL,
  DEFAULT_AI_CONFIG,
  fetchAvailableSmartModels,
  loadSmartAiConfig,
  saveSmartAiConfig,
  SMART_AI_MODELS,
  type SmartAiConfig,
  type SmartAiProvider,
  type SmartExpenseCategory,
  type SmartModelOption,
  type SmartParsedItem,
} from '@/lib/smart-entry-parser';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';

const EXAMPLE_PROMPTS = [
  'coffee 30, petrol 300',
  'Spent Rs.450 at Swiggy via UPI',
  'Salary credited 4200',
  'ATM withdrawal 150 transfer',
];

const EXPENSE_CAT_MAP: Record<SmartExpenseCategory, string[]> = {
  Food: ['food', 'dining', 'groceries'],
  Transport: ['transport', 'travel', 'cab'],
  Shopping: ['shopping'],
  Bills: ['housing', 'bills', 'utilities', 'subscriptions'],
  Health: ['health', 'medical', 'fitness'],
  Salary: ['salary', 'freelance', 'other-income'],
  Transfer: ['other'],
  Other: ['other'],
};

type SmartDraftItem =
  | {
      draftId: string;
      module: 'expense';
      txType: TransactionType;
      amount: string;
      title: string;
      categoryId: string;
      accountId: string;
      toAccountId: string;
      date: string;
      tags: string[];
      notes: string;
    }
  | {
      draftId: string;
      module: 'workout' | 'task' | 'note';
      summary: string;
      detail: string;
    };

export function SmartEntryBar({
  onLoggedClose,
}: {
  onLoggedClose?: () => void;
}) {
  const { theme } = useDaystackTheme();
  const { data: financeData } = useFinanceState();
  const todayIso = getTodayIsoDate();

  const [inputText, setInputText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseSource, setParseSource] = useState<'offline' | 'ai' | null>(null);
  const [modelLabel, setModelLabel] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<SmartDraftItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [aiConfig, setAiConfig] = useState<SmartAiConfig>(DEFAULT_AI_CONFIG);
  const [liveModels, setLiveModels] = useState<SmartModelOption[] | null>(null);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [aiDiagnostic, setAiDiagnostic] = useState<{
    tone: 'success' | 'warning';
    text: string;
  } | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    let active = true;
    void loadSmartAiConfig().then((cfg) => {
      if (active) setAiConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  const updateConfig = (patch: Partial<SmartAiConfig>) => {
    setAiConfig((prev) => {
      const next = { ...prev, ...patch };
      void saveSmartAiConfig(next);
      return next;
    });
  };

  const resolveExpenseCategoryId = (
    catLabel: SmartExpenseCategory,
    kind: 'expense' | 'income'
  ): string => {
    const candidates = financeData.categories.filter((c) => c.kind === kind);
    const preferred = EXPENSE_CAT_MAP[catLabel] ?? [];
    for (const id of preferred) {
      const found = candidates.find((c) => c.id === id);
      if (found) return found.id;
    }
    return candidates[0]?.id ?? 'other';
  };

  const toDrafts = (items: SmartParsedItem[]): SmartDraftItem[] => {
    const defAcc =
      financeData.preferences.defaultAccountId ||
      financeData.accounts[0]?.id ||
      '';
    const altAcc =
      financeData.accounts.find((a) => a.id !== defAcc)?.id ?? defAcc;

    return items.map((item, idx) => {
      const draftId = `draft-${Date.now()}-${idx}`;
      if (item.module === 'expense') {
        const txType: TransactionType =
          item.category === 'Transfer'
            ? 'transfer'
            : item.type === 'credit'
              ? 'income'
              : 'expense';
        return {
          draftId,
          module: 'expense',
          txType,
          amount: String(item.amount),
          title: item.merchant ?? item.note.slice(0, 48),
          categoryId: resolveExpenseCategoryId(
            item.category,
            txType === 'income' ? 'income' : 'expense'
          ),
          accountId: defAcc,
          toAccountId: altAcc,
          date: todayIso,
          tags: item.tags,
          notes: item.note,
        };
      }
      if (item.module === 'workout') {
        return {
          draftId,
          module: 'workout',
          summary: `${item.exercise} (${item.muscleGroup})`,
          detail: 'Workout module is coming in the next mobile release.',
        };
      }
      if (item.module === 'task') {
        return {
          draftId,
          module: 'task',
          summary: `${item.title} [${item.priority.toUpperCase()}]`,
          detail: 'To-Do & Focus module is coming in the next mobile release.',
        };
      }
      return {
        draftId,
        module: 'note',
        summary: item.title,
        detail: 'Notes module is coming in the next mobile release.',
      };
    });
  };

  const handleAnalyze = async (overrideText?: string) => {
    const text = (overrideText ?? inputText).trim();
    if (!text) return;
    if (overrideText !== undefined) setInputText(overrideText);

    setIsParsing(true);
    setErrorMsg(null);
    setWarningMsg(null);
    setSavedMsg(null);

    const result = await analyzeSmartEntry(text, aiConfig);
    setIsParsing(false);
    setParseSource(result.source);
    setModelLabel(result.modelLabel ?? null);
    if (result.warning) setWarningMsg(result.warning);

    if (result.entries.length === 0) {
      setDrafts([]);
      setErrorMsg(result.error ?? 'Could not understand input. Try e.g. "coffee 30".');
      return;
    }

    setDrafts(toDrafts(result.entries));
  };

  const modelChoices = useMemo<SmartModelOption[]>(() => {
    if (liveModels && liveModels.length > 0) {
      if (aiConfig.provider === 'gemini' || aiConfig.provider === 'openai') {
        const filtered = liveModels.filter((m) => m.provider === aiConfig.provider);
        if (filtered.length > 0) return filtered;
      }
      return liveModels;
    }

    const key = aiConfig.customApiKey.trim();
    if (aiConfig.provider === 'openai' || (aiConfig.provider === 'auto' && key.startsWith('sk-'))) {
      return CURATED_OPENAI_MODELS;
    }
    if (aiConfig.provider === 'gemini' || (aiConfig.provider === 'auto' && key && !key.startsWith('sk-'))) {
      return CURATED_GEMINI_MODELS;
    }
    return SMART_AI_MODELS;
  }, [liveModels, aiConfig.provider, aiConfig.customApiKey]);

  const handleFetchModels = async () => {
    setFetchingModels(true);
    setAiDiagnostic(null);
    const res = await fetchAvailableSmartModels(aiConfig);
    setFetchingModels(false);
    if (res.models.length > 0) {
      setLiveModels(res.models);
    }
    if (res.live) {
      setAiDiagnostic({
        tone: 'success',
        text: `Loaded ${res.models.length} available ${res.provider ?? ''} model(s) for your key.`,
      });
    } else {
      setAiDiagnostic({
        tone: 'warning',
        text: res.error ?? 'Showing curated default models.',
      });
    }
  };

  const handleTestKey = async () => {
    if (!aiConfig.customApiKey.trim()) {
      setAiDiagnostic({
        tone: 'warning',
        text: 'Paste a Gemini or OpenAI key above first, or keep Offline mode.',
      });
      return;
    }
    setTesting(true);
    setAiDiagnostic(null);
    const res = await analyzeSmartEntry('coffee 30, petrol 300', {
      ...aiConfig,
      mode: 'hybrid',
    });
    setTesting(false);
    if (res.source === 'ai' && res.entries.length > 0) {
      setAiDiagnostic({
        tone: 'success',
        text: `Connected! ${res.modelLabel ?? 'AI'} parsed ${res.entries.length} entries cleanly.`,
      });
    } else {
      setAiDiagnostic({
        tone: 'warning',
        text: res.warning ?? 'Could not connect to AI provider.',
      });
    }
  };

  const updateExpenseDraft = (
    draftId: string,
    patch: Partial<Extract<SmartDraftItem, { module: 'expense' }>>
  ) => {
    setDrafts((prev) =>
      prev.map((d) => (d.draftId === draftId && d.module === 'expense' ? { ...d, ...patch } : d))
    );
  };

  const saveExpenseDraft = (draft: Extract<SmartDraftItem, { module: 'expense' }>) => {
    const amt = Number(draft.amount);
    if (!Number.isFinite(amt) || amt <= 0) return false;
    const labelIds: string[] = [];
    for (const tag of draft.tags) {
      const existing = financeData.labels.find(
        (l) => l.name.toLowerCase() === tag.toLowerCase()
      );
      if (existing) {
        labelIds.push(existing.id);
      } else {
        const created = addLabelTag(tag, 'brand');
        if (created) labelIds.push(created.id);
      }
    }
    addTransaction({
      type: draft.txType,
      title: draft.title.trim() || 'Smart Entry',
      amount: Math.round(amt * 100) / 100,
      date: draft.date,
      accountId: draft.accountId,
      toAccountId: draft.txType === 'transfer' ? draft.toAccountId : undefined,
      categoryId: draft.txType === 'transfer' ? 'other' : draft.categoryId,
      labelIds,
      notes: draft.notes,
    });
    return true;
  };

  const handleSaveAll = () => {
    const expenseDrafts = drafts.filter(
      (d): d is Extract<SmartDraftItem, { module: 'expense' }> => d.module === 'expense'
    );
    let savedCount = 0;
    for (const d of expenseDrafts) {
      if (saveExpenseDraft(d)) savedCount += 1;
    }
    if (savedCount > 0) {
      setDrafts([]);
      setInputText('');
      setSavedMsg(`Logged ${savedCount} transaction(s) to Expense Tracker.`);
      onLoggedClose?.();
    }
  };

  const hasAiKey = Boolean(aiConfig.customApiKey.trim());
  const modeBadge =
    aiConfig.mode === 'hybrid' && hasAiKey ? 'Hybrid AI + Offline' : 'Offline Smart Parser';

  return (
    <Card style={styles.card}>
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <View
            style={[
              styles.sparkIcon,
              {
                backgroundColor: theme.utility.brand.bg,
                borderColor: theme.utility.brand.border,
              },
            ]}
          >
            <Sparkles size={16} color={theme.utility.brand.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Smart AI Quick Log
            </Text>
            <Text style={[styles.subtitle, { color: theme.textTertiary }]}>
              Type natural text, amounts, or paste bank/UPI SMS
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Badge
            label={modeBadge}
            color={hasAiKey && aiConfig.mode === 'hybrid' ? 'brand' : 'gray'}
            size="sm"
          />
          <Pressable
            onPress={() => setShowConfig((v) => !v)}
            accessibilityLabel="Configure Smart AI"
            style={[
              styles.gearBtn,
              {
                backgroundColor: showConfig ? theme.utility.brand.bg : theme.bgSecondary,
                borderColor: showConfig ? theme.utility.brand.border : theme.borderSecondary,
              },
            ]}
          >
            <Settings2
              size={15}
              color={showConfig ? theme.utility.brand.text : theme.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      {/* AI Settings Drawer */}
      {showConfig ? (
        <View
          style={[
            styles.configBox,
            { backgroundColor: theme.bgSecondary, borderColor: theme.borderSecondary },
          ]}
        >
          <Text style={[styles.configTitle, { color: theme.textPrimary }]}>
            Parser Mode & Optional BYOK AI Key
          </Text>
          <View style={styles.rowGap}>
            {(['hybrid', 'offline'] as const).map((m) => {
              const active = aiConfig.mode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => updateConfig({ mode: m })}
                  style={[
                    styles.pill,
                    {
                      flex: 1,
                      alignItems: 'center',
                      backgroundColor: active ? theme.utility.brand.bg : theme.bgPrimary,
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
                    {m === 'hybrid' ? 'Hybrid (AI + Offline)' : '100% Offline'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {aiConfig.mode === 'hybrid' ? (
            <>
              <View style={styles.rowGap}>
                {(['auto', 'gemini', 'openai'] as SmartAiProvider[]).map((p) => {
                  const active = aiConfig.provider === p;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => {
                        setLiveModels(null);
                        updateConfig({ provider: p, model: '' });
                      }}
                      style={[
                        styles.pill,
                        {
                          flex: 1,
                          alignItems: 'center',
                          backgroundColor: active ? theme.utility.brand.bg : theme.bgPrimary,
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
                        {p === 'auto' ? 'Auto' : p === 'gemini' ? 'Gemini' : 'OpenAI'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Input
                label="Gemini or OpenAI API Key (Optional BYOK)"
                placeholder="AIza... or sk-..."
                secureTextEntry
                autoCapitalize="none"
                value={aiConfig.customApiKey}
                onChangeText={(customApiKey) => {
                  setLiveModels(null);
                  updateConfig({ customApiKey });
                }}
                hint="Stored locally on this device. Leave empty to use built-in offline parsing."
              />

              <View style={{ gap: 6 }}>
                <Text style={[styles.tinyText, { color: theme.textSecondary, fontWeight: '600' }]}>
                  Model ({liveModels ? `${modelChoices.length} fetched` : 'Recommended'})
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  <Pressable
                    onPress={() => updateConfig({ model: '' })}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: !aiConfig.model
                          ? theme.utility.brand.bg
                          : theme.bgPrimary,
                        borderColor: !aiConfig.model
                          ? theme.utility.brand.border
                          : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '600',
                        color: !aiConfig.model
                          ? theme.utility.brand.text
                          : theme.textSecondary,
                      }}
                    >
                      Provider Default
                    </Text>
                  </Pressable>

                  {modelChoices.map((m) => {
                    const active = aiConfig.model === m.id;
                    return (
                      <Pressable
                        key={`${m.provider}-${m.id}`}
                        onPress={() => updateConfig({ model: active ? '' : m.id })}
                        style={[
                          styles.pill,
                          {
                            backgroundColor: active ? theme.utility.brand.bg : theme.bgPrimary,
                            borderColor: active
                              ? theme.utility.brand.border
                              : theme.borderSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '600',
                            color: active ? theme.utility.brand.text : theme.textSecondary,
                          }}
                        >
                          {m.label}
                        </Text>
                      </Pressable>
                    );
                  })}

                  <Pressable
                    onPress={() => updateConfig({ model: CUSTOM_MODEL_SENTINEL })}
                    style={[
                      styles.pill,
                      {
                        backgroundColor:
                          aiConfig.model === CUSTOM_MODEL_SENTINEL
                            ? theme.utility.brand.bg
                            : theme.bgPrimary,
                        borderColor:
                          aiConfig.model === CUSTOM_MODEL_SENTINEL
                            ? theme.utility.brand.border
                            : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '600',
                        color:
                          aiConfig.model === CUSTOM_MODEL_SENTINEL
                            ? theme.utility.brand.text
                            : theme.textSecondary,
                      }}
                    >
                      Custom ID...
                    </Text>
                  </Pressable>
                </ScrollView>
              </View>

              {aiConfig.model === CUSTOM_MODEL_SENTINEL ? (
                <Input
                  label="Custom Model ID"
                  placeholder="e.g. gemini-2.5-flash or gpt-4.1-mini"
                  autoCapitalize="none"
                  value={aiConfig.customModel}
                  onChangeText={(customModel) => updateConfig({ customModel })}
                />
              ) : null}

              <View style={styles.rowGap}>
                <Button
                  label={fetchingModels ? 'Fetching...' : 'Fetch Models'}
                  size="sm"
                  hierarchy="secondary-gray"
                  loading={fetchingModels}
                  onPress={() => void handleFetchModels()}
                  iconLeading={<RefreshCw size={13} color={theme.textSecondary} />}
                  style={{ flex: 1 }}
                />
                <Button
                  label={testing ? 'Testing...' : 'Test AI Key'}
                  size="sm"
                  hierarchy="secondary-color"
                  loading={testing}
                  onPress={() => void handleTestKey()}
                  style={{ flex: 1 }}
                />
              </View>

              {aiDiagnostic ? (
                <Text
                  style={[
                    styles.tinyText,
                    {
                      color:
                        aiDiagnostic.tone === 'success'
                          ? theme.textSuccessPrimary
                          : theme.textWarningPrimary,
                    },
                  ]}
                >
                  {aiDiagnostic.text}
                </Text>
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}

      {/* Input & Analyze */}
      <View style={styles.inputRow}>
        <View style={{ flex: 1 }}>
          <Input
            placeholder='e.g. "coffee 30, petrol 300" or paste bank SMS'
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={() => void handleAnalyze()}
            returnKeyType="go"
          />
        </View>
        <Button
          label="Parse"
          loading={isParsing}
          onPress={() => void handleAnalyze()}
          iconLeading={<Sparkles size={14} color={Palette.white} />}
        />
      </View>

      {/* Example Prompt Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6 }}
      >
        {EXAMPLE_PROMPTS.map((ex) => (
          <Pressable
            key={ex}
            onPress={() => void handleAnalyze(ex)}
            style={[
              styles.exampleChip,
              { backgroundColor: theme.bgSecondary, borderColor: theme.borderSecondary },
            ]}
          >
            <Text style={[styles.exampleText, { color: theme.textSecondary }]}>
              {ex}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Banners */}
      {warningMsg ? (
        <View style={styles.bannerRow}>
          <AlertCircle size={15} color={theme.fgWarningPrimary} />
          <Text style={[styles.tinyText, { color: theme.textWarningPrimary, flex: 1 }]}>
            {warningMsg}
          </Text>
        </View>
      ) : null}

      {errorMsg ? (
        <View style={styles.bannerRow}>
          <AlertCircle size={15} color={theme.fgErrorPrimary} />
          <Text style={[styles.tinyText, { color: theme.textErrorPrimary, flex: 1 }]}>
            {errorMsg}
          </Text>
        </View>
      ) : null}

      {savedMsg ? (
        <View style={styles.bannerRow}>
          <CheckCircle2 size={15} color={theme.fgSuccessPrimary} />
          <Text style={[styles.tinyText, { color: theme.textSuccessPrimary, flex: 1 }]}>
            {savedMsg}
          </Text>
        </View>
      ) : null}

      {/* Parsed Draft Review Cards */}
      {drafts.length > 0 ? (
        <View style={{ gap: Space.md }}>
          <View style={styles.headerRow}>
            <Text style={[styles.sectionLabel, { color: theme.textPrimary }]}>
              Review Parsed Entries ({drafts.length})
            </Text>
            <Badge
              label={
                parseSource === 'ai'
                  ? `AI${modelLabel ? ` · ${modelLabel}` : ''}`
                  : 'Offline Parser'
              }
              color={parseSource === 'ai' ? 'brand' : 'gray'}
              size="sm"
            />
          </View>

          {drafts.map((draft) => {
            if (draft.module !== 'expense') {
              return (
                <View
                  key={draft.draftId}
                  style={[
                    styles.draftCard,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <View style={styles.headerRow}>
                    <Badge label={draft.module.toUpperCase()} color="gray" size="sm" />
                    <Pressable
                      onPress={() =>
                        setDrafts((prev) => prev.filter((d) => d.draftId !== draft.draftId))
                      }
                    >
                      <Trash2 size={15} color={theme.textQuaternary} />
                    </Pressable>
                  </View>
                  <Text style={[styles.draftTitle, { color: theme.textPrimary }]}>
                    {draft.summary}
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {draft.detail}
                  </Text>
                </View>
              );
            }

            const categories = financeData.categories.filter((c) =>
              draft.txType === 'income' ? c.kind === 'income' : c.kind === 'expense'
            );

            return (
              <View
                key={draft.draftId}
                style={[
                  styles.draftCard,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.utility.brand.border,
                  },
                ]}
              >
                <View style={styles.headerRow}>
                  <View style={styles.rowGap}>
                    {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => {
                      const active = draft.txType === t;
                      return (
                        <Pressable
                          key={t}
                          onPress={() => updateExpenseDraft(draft.draftId, { txType: t })}
                          style={[
                            styles.miniChip,
                            {
                              backgroundColor: active
                                ? theme.utility.brand.bg
                                : theme.bgPrimary,
                              borderColor: active
                                ? theme.utility.brand.border
                                : theme.borderSecondary,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '600',
                              color: active ? theme.utility.brand.text : theme.textSecondary,
                            }}
                          >
                            {t}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Pressable
                    onPress={() =>
                      setDrafts((prev) => prev.filter((d) => d.draftId !== draft.draftId))
                    }
                  >
                    <Trash2 size={15} color={theme.textQuaternary} />
                  </Pressable>
                </View>

                <View style={styles.rowGap}>
                  <View style={{ flex: 2 }}>
                    <Input
                      label="Title"
                      value={draft.title}
                      onChangeText={(v) => updateExpenseDraft(draft.draftId, { title: v })}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input
                      label="Amount"
                      keyboardType="numeric"
                      value={draft.amount}
                      onChangeText={(v) => updateExpenseDraft(draft.draftId, { amount: v })}
                    />
                  </View>
                </View>

                {draft.txType !== 'transfer' ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    {categories.map((cat) => {
                      const active = draft.categoryId === cat.id;
                      return (
                        <Pressable
                          key={cat.id}
                          onPress={() =>
                            updateExpenseDraft(draft.draftId, { categoryId: cat.id })
                          }
                          style={[
                            styles.miniChip,
                            {
                              backgroundColor: active
                                ? theme.utility.brand.bg
                                : theme.bgPrimary,
                              borderColor: active
                                ? theme.utility.brand.border
                                : theme.borderSecondary,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '600',
                              color: active ? theme.utility.brand.text : theme.textSecondary,
                            }}
                          >
                            {cat.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : null}

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {financeData.accounts.map((acc) => {
                    const active = draft.accountId === acc.id;
                    return (
                      <Pressable
                        key={acc.id}
                        onPress={() =>
                          updateExpenseDraft(draft.draftId, { accountId: acc.id })
                        }
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: active
                              ? theme.utility.brand.bg
                              : theme.bgPrimary,
                            borderColor: active
                              ? theme.utility.brand.border
                              : theme.borderSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '600',
                            color: active ? theme.utility.brand.text : theme.textSecondary,
                          }}
                        >
                          {acc.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            );
          })}

          {drafts.some((d) => d.module === 'expense') ? (
            <Button label="Save All to Expense Ledger" onPress={handleSaveAll} />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Space.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    flex: 1,
  },
  sparkIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  gearBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  configBox: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.lg,
    gap: Space.md,
  },
  configTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  rowGap: {
    flexDirection: 'row',
    gap: Space.sm,
    alignItems: 'center',
  },
  pill: {
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 7,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  exampleChip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 5,
  },
  exampleText: {
    fontSize: 11,
    fontWeight: '500',
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  tinyText: {
    fontSize: 12,
    lineHeight: 16,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  draftCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.lg,
    gap: Space.md,
  },
  draftTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  miniChip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
});
