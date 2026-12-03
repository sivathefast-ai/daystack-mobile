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
import { WorkoutDateTimePicker } from '@/features/fitness-tracker/components/WorkoutDateTimePicker';
import {
  saveSmartWorkoutBatch,
  useFitnessState,
} from '@/features/fitness-tracker/storage/store';
import { createNote } from '@/features/notes-knowledge-base/storage/store';
import {
  addTask,
  getTodoStoreSnapshotData,
} from '@/features/todo-hobby-tracker/storage/store';
import type { TaskPriority } from '@/features/todo-hobby-tracker/types/tracker';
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
  type SmartWorkoutMuscle,
} from '@/lib/smart-entry-parser';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';

const EXAMPLE_PROMPTS = [
  'coffee 30, petrol 300',
  'Bench Press 3x8 80kg',
  'todo: Renew gym membership p2 today',
  'note: Upper day focus - slow 2s eccentric',
];

const WORKOUT_MUSCLE_CHOICES: SmartWorkoutMuscle[] = [
  'Back',
  'Chest',
  'Shoulders',
  'Arms',
  'Wrists',
  'Legs',
  'Core',
  'Cardio',
  'Full Body',
  'Neck',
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
      module: 'workout';
      exercise: string;
      muscleGroup: SmartWorkoutMuscle;
      sets: string;
      reps: string;
      repRange: string;
      weightKg: string;
      setTargets: { weightKg: string; reps: string }[];
      showPerSet: boolean;
      isBodyweight: boolean;
      restSeconds: string;
      durationMin: string;
      supersetGroup: string;
      notes: string;
    }
  | {
      draftId: string;
      module: 'task';
      title: string;
      priority: TaskPriority;
      dueToday: boolean;
      tags: string[];
      notes: string;
    }
  | {
      draftId: string;
      module: 'note';
      title: string;
      content: string;
      tags: string[];
    };

export function SmartEntryBar({
  onLoggedClose,
}: {
  onLoggedClose?: () => void;
}) {
  const { theme } = useDaystackTheme();
  const { data: financeData } = useFinanceState();
  const { data: fitnessData } = useFitnessState();
  const todayIso = getTodayIsoDate();

  const [inputText, setInputText] = useState('');
  const [workoutBatchTitle, setWorkoutBatchTitle] = useState('');
  const [workoutPerformedIso, setWorkoutPerformedIso] = useState(() =>
    new Date().toISOString()
  );
  const [workoutDurationMin, setWorkoutDurationMin] = useState('45');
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
        const parsedSetTargets = Array.isArray(item.setTargets)
          ? item.setTargets.map((st) => ({
              weightKg:
                st.weightKg !== null && st.weightKg !== undefined
                  ? String(st.weightKg)
                  : item.weightKg !== null
                    ? String(item.weightKg)
                    : '',
              reps:
                st.reps !== null && st.reps !== undefined
                  ? String(st.reps)
                  : item.reps !== null
                    ? String(item.reps)
                    : '',
            }))
          : [];
        const hasExplicitWeight =
          item.weightKg !== null ||
          parsedSetTargets.some((st) => Boolean(st.weightKg.trim()));
        const matchedLibEx = fitnessData.exercises.find(
          (e) => e.name.toLowerCase() === item.exercise.trim().toLowerCase()
        );
        const isBwDefault =
          !hasExplicitWeight &&
          (matchedLibEx?.equipment === 'Bodyweight' ||
            (/\b(bodyweight|push-?ups?|pull-?ups?|chin-?ups?|dips?|plank|crunch|burpee|glute\s*bridge|wall\s*sit|hollow|handstand)\b/i.test(
              item.exercise
            ) &&
              !/\b(barbell|dumbbell|cable|machine|kettlebell|smith|ez-bar|plate)\b/i.test(
                item.exercise
              )));
        return {
          draftId,
          module: 'workout',
          exercise: item.exercise,
          muscleGroup: item.muscleGroup,
          sets:
            parsedSetTargets.length > 0
              ? String(parsedSetTargets.length)
              : item.sets !== null
                ? String(item.sets)
                : '3',
          reps: item.reps !== null ? String(item.reps) : '',
          repRange: item.repRange ?? '',
          weightKg: item.weightKg !== null ? String(item.weightKg) : '',
          setTargets: parsedSetTargets,
          showPerSet: parsedSetTargets.length > 0,
          isBodyweight: isBwDefault,
          restSeconds:
            item.restSeconds !== null && item.restSeconds !== undefined
              ? String(item.restSeconds)
              : '90',
          durationMin: item.durationMin !== null ? String(item.durationMin) : '',
          supersetGroup: item.supersetGroup ?? '',
          notes: item.note && item.note !== item.exercise ? item.note : '',
        };
      }
      if (item.module === 'task') {
        return {
          draftId,
          module: 'task',
          title: item.title,
          priority: item.priority,
          dueToday: item.dueToday,
          tags: item.tags,
          notes: item.note,
        };
      }
      return {
        draftId,
        module: 'note',
        title: item.title,
        content: item.content,
        tags: item.tags,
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

    const builtDrafts = toDrafts(result.entries);
    const woCount = builtDrafts.filter((d) => d.module === 'workout').length;
    if (woCount > 0) {
      setWorkoutBatchTitle(
        woCount === 1
          ? result.entries.find((e) => e.module === 'workout')?.exercise ?? 'Quick Workout'
          : `Imported Split (${woCount} exercises)`
      );
      setWorkoutPerformedIso(new Date().toISOString());
    }
    setDrafts(builtDrafts);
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
      prev.map((d) =>
        d.draftId === draftId && d.module === 'expense' ? { ...d, ...patch } : d
      )
    );
  };

  const updateWorkoutDraft = (
    draftId: string,
    patch: Partial<Extract<SmartDraftItem, { module: 'workout' }>>
  ) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.draftId === draftId && d.module === 'workout' ? { ...d, ...patch } : d
      )
    );
  };

  const updateTaskDraft = (
    draftId: string,
    patch: Partial<Extract<SmartDraftItem, { module: 'task' }>>
  ) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.draftId === draftId && d.module === 'task' ? { ...d, ...patch } : d
      )
    );
  };

  const updateNoteDraft = (
    draftId: string,
    patch: Partial<Extract<SmartDraftItem, { module: 'note' }>>
  ) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.draftId === draftId && d.module === 'note' ? { ...d, ...patch } : d
      )
    );
  };

  const saveExpenseDraft = (
    draft: Extract<SmartDraftItem, { module: 'expense' }>
  ) => {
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

  const clearSavedModule = (
    mod: SmartDraftItem['module'],
    message: string
  ) => {
    setDrafts((prev) => {
      const remaining = prev.filter((d) => d.module !== mod);
      if (remaining.length === 0) {
        setInputText('');
        onLoggedClose?.();
      }
      return remaining;
    });
    setSavedMsg(message);
  };

  const handleSaveAll = () => {
    const expenseDrafts = drafts.filter(
      (d): d is Extract<SmartDraftItem, { module: 'expense' }> =>
        d.module === 'expense'
    );
    let savedCount = 0;
    for (const d of expenseDrafts) {
      if (saveExpenseDraft(d)) savedCount += 1;
    }
    if (savedCount > 0) {
      clearSavedModule(
        'expense',
        `Logged ${savedCount} transaction(s) to Expense Tracker.`
      );
    }
  };

  const handleSaveWorkouts = (
    mode: 'routine' | 'completed' | 'start_live' | 'append_active'
  ) => {
    const woDrafts = drafts.filter(
      (d): d is Extract<SmartDraftItem, { module: 'workout' }> =>
        d.module === 'workout'
    );
    if (woDrafts.length === 0) return;
    const toPosOrNull = (raw: string) => {
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    const durNum = Number(workoutDurationMin);
    const res = saveSmartWorkoutBatch({
      mode,
      workoutName: workoutBatchTitle,
      performedAtIso: mode === 'completed' ? workoutPerformedIso : undefined,
      durationMinutes:
        mode === 'completed' && Number.isFinite(durNum) && durNum > 0
          ? durNum
          : undefined,
      items: woDrafts.map((d) => ({
        exercise: d.exercise,
        muscleGroup: d.muscleGroup,
        sets:
          d.setTargets.length > 0
            ? d.setTargets.length
            : toPosOrNull(d.sets),
        reps: toPosOrNull(d.reps),
        repRange: d.repRange.trim() || null,
        weightKg: d.isBodyweight ? null : toPosOrNull(d.weightKg),
        setTargets:
          d.setTargets.length > 0
            ? d.setTargets.map((st) => ({
                weightKg: d.isBodyweight ? null : toPosOrNull(st.weightKg),
                reps: toPosOrNull(st.reps),
              }))
            : null,
        durationMin: toPosOrNull(d.durationMin),
        restSeconds: toPosOrNull(d.restSeconds),
        supersetGroup: d.supersetGroup.trim() || null,
        isBodyweight: d.isBodyweight,
        note: d.notes,
      })),
    });
    if (!res) return;
    const msg =
      res.mode === 'routine'
        ? `Saved routine "${res.name}" (${res.exerciseCount} exercises) to Fitness.`
        : res.mode === 'start_live'
          ? `Started live workout "${res.name}" (${res.exerciseCount} exercises).`
          : res.mode === 'append_active'
            ? `Added ${res.exerciseCount} exercise(s) to "${res.name}".`
            : `Logged "${res.name}" (${res.exerciseCount} exercises) to Workout History.`;
    clearSavedModule('workout', msg);
  };

  const handleSaveTasks = () => {
    const taskDrafts = drafts.filter(
      (d): d is Extract<SmartDraftItem, { module: 'task' }> =>
        d.module === 'task'
    );
    const defaultProjectId =
      getTodoStoreSnapshotData().projects[0]?.id ?? 'proj-inbox';
    let savedCount = 0;
    for (const t of taskDrafts) {
      if (!t.title.trim()) continue;
      addTask({
        title: t.title.trim(),
        notes: t.notes.trim() || undefined,
        projectId: defaultProjectId,
        status: 'todo',
        priority: t.priority,
        dueDate: t.dueToday ? todayIso : undefined,
        tags: t.tags,
        subtasks: [],
        recurrence: { kind: 'none' },
        isMyDay: t.dueToday,
        isTopPriority: t.priority === 'p1',
      });
      savedCount += 1;
    }
    if (savedCount > 0) {
      clearSavedModule('task', `Added ${savedCount} task(s) to To-Do.`);
    }
  };

  const handleSaveNotes = () => {
    const noteDrafts = drafts.filter(
      (d): d is Extract<SmartDraftItem, { module: 'note' }> =>
        d.module === 'note'
    );
    let savedCount = 0;
    for (const n of noteDrafts) {
      if (!n.title.trim() && !n.content.trim()) continue;
      createNote({
        title: n.title.trim() || 'Quick Note',
        content: n.content.trim() || n.title.trim(),
        tags: n.tags,
      });
      savedCount += 1;
    }
    if (savedCount > 0) {
      clearSavedModule('note', `Saved ${savedCount} note(s) to Notes.`);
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
            placeholder='Paste workout split, bank SMS, "coffee 30", "todo: ...", "note: ..."'
            value={inputText}
            onChangeText={setInputText}
            multiline
            style={{ minHeight: 54, maxHeight: 130, textAlignVertical: 'top' }}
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
            if (draft.module === 'workout') {
              return (
                <View
                  key={draft.draftId}
                  style={[
                    styles.draftCard,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.utility.indigo.border,
                    },
                  ]}
                >
                  <View style={styles.headerRow}>
                    <View style={styles.rowGap}>
                      <Badge label="WORKOUT" color="indigo" size="sm" />
                      {draft.supersetGroup ? (
                        <Badge
                          label={draft.supersetGroup}
                          color="warning"
                          size="sm"
                        />
                      ) : null}
                      {draft.repRange ? (
                        <Badge
                          label={`${draft.sets || '3'} × ${draft.repRange}`}
                          color="gray"
                          size="sm"
                        />
                      ) : null}
                    </View>
                    <View style={styles.rowGap}>
                      <Pressable
                        onPress={() => {
                          const nextBw = !draft.isBodyweight;
                          updateWorkoutDraft(draft.draftId, {
                            isBodyweight: nextBw,
                            ...(nextBw
                              ? {
                                  weightKg: '',
                                  setTargets: draft.setTargets.map((st) => ({
                                    ...st,
                                    weightKg: '',
                                  })),
                                }
                              : {}),
                          });
                        }}
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: draft.isBodyweight
                              ? theme.utility.brand.bg
                              : theme.bgPrimary,
                            borderColor: draft.isBodyweight
                              ? theme.utility.brand.border
                              : theme.borderSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: draft.isBodyweight
                              ? theme.utility.brand.text
                              : theme.textSecondary,
                          }}
                        >
                          Bodyweight
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          setDrafts((prev) =>
                            prev.filter((d) => d.draftId !== draft.draftId)
                          )
                        }
                      >
                        <Trash2 size={15} color={theme.textQuaternary} />
                      </Pressable>
                    </View>
                  </View>

                  <Input
                    label="Exercise"
                    value={draft.exercise}
                    onChangeText={(v) =>
                      updateWorkoutDraft(draft.draftId, { exercise: v })
                    }
                  />

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    {WORKOUT_MUSCLE_CHOICES.map((m) => {
                      const active = draft.muscleGroup === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() =>
                            updateWorkoutDraft(draft.draftId, { muscleGroup: m })
                          }
                          style={[
                            styles.miniChip,
                            {
                              backgroundColor: active
                                ? theme.utility.indigo.bg
                                : theme.bgPrimary,
                              borderColor: active
                                ? theme.utility.indigo.border
                                : theme.borderSecondary,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '600',
                              color: active
                                ? theme.utility.indigo.text
                                : theme.textSecondary,
                            }}
                          >
                            {m}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.rowGap}>
                    <View style={{ flex: 1 }}>
                      <Input
                        label="Sets"
                        keyboardType="numeric"
                        value={draft.sets}
                        onChangeText={(v) =>
                          updateWorkoutDraft(draft.draftId, { sets: v })
                        }
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Input
                        label="Reps"
                        keyboardType="numeric"
                        placeholder={draft.repRange || '10'}
                        value={draft.reps}
                        onChangeText={(v) =>
                          updateWorkoutDraft(draft.draftId, { reps: v })
                        }
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Input
                        label="Rest (s)"
                        keyboardType="numeric"
                        value={draft.restSeconds}
                        onChangeText={(v) =>
                          updateWorkoutDraft(draft.draftId, { restSeconds: v })
                        }
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      {draft.isBodyweight ? (
                        <View style={{ gap: 6 }}>
                          <Text
                            style={{
                              fontSize: 13,
                              fontWeight: '500',
                              color: theme.textSecondary,
                            }}
                          >
                            Weight
                          </Text>
                          <Pressable
                            onPress={() =>
                              updateWorkoutDraft(draft.draftId, {
                                isBodyweight: false,
                              })
                            }
                            style={[
                              styles.miniChip,
                              {
                                height: 42,
                                justifyContent: 'center',
                                alignItems: 'center',
                                backgroundColor: theme.utility.brand.bg,
                                borderColor: theme.utility.brand.border,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                fontSize: 13,
                                fontWeight: '700',
                                color: theme.utility.brand.text,
                              }}
                            >
                              BW
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <Input
                          label="Wt (kg)"
                          keyboardType="decimal-pad"
                          placeholder="BW"
                          value={draft.weightKg}
                          onChangeText={(v) =>
                            updateWorkoutDraft(draft.draftId, { weightKg: v })
                          }
                        />
                      )}
                    </View>
                  </View>

                  {/* Per-Set Different Weights & Reps */}
                  <View style={{ gap: 6 }}>
                    <View style={styles.headerRow}>
                      <Pressable
                        onPress={() => {
                          if (!draft.showPerSet && draft.setTargets.length === 0) {
                            const count = Math.max(
                              1,
                              Math.min(12, Number(draft.sets) || 3)
                            );
                            const initial = Array.from({ length: count }).map(
                              () => ({
                                weightKg: draft.weightKg,
                                reps: draft.reps,
                              })
                            );
                            updateWorkoutDraft(draft.draftId, {
                              showPerSet: true,
                              setTargets: initial,
                            });
                          } else {
                            updateWorkoutDraft(draft.draftId, {
                              showPerSet: !draft.showPerSet,
                            });
                          }
                        }}
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: draft.showPerSet
                              ? theme.utility.indigo.bg
                              : theme.bgPrimary,
                            borderColor: draft.showPerSet
                              ? theme.utility.indigo.border
                              : theme.borderSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: draft.showPerSet
                              ? theme.utility.indigo.text
                              : theme.textSecondary,
                          }}
                        >
                          {draft.showPerSet
                            ? 'Hide Per-Set Weights'
                            : '+ Different Weight Per Set'}
                        </Text>
                      </Pressable>
                      {draft.showPerSet ? (
                        <Pressable
                          onPress={() => {
                            const last =
                              draft.setTargets[draft.setTargets.length - 1];
                            const nextTargets = [
                              ...draft.setTargets,
                              {
                                weightKg: last?.weightKg ?? draft.weightKg,
                                reps: last?.reps ?? draft.reps,
                              },
                            ];
                            updateWorkoutDraft(draft.draftId, {
                              setTargets: nextTargets,
                              sets: String(nextTargets.length),
                            });
                          }}
                          style={[
                            styles.miniChip,
                            {
                              backgroundColor: theme.bgPrimary,
                              borderColor: theme.borderSecondary,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '700',
                              color: theme.textPrimary,
                            }}
                          >
                            + Add Set
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>

                    {draft.showPerSet
                      ? draft.setTargets.map((st, stIdx) => (
                          <View
                            key={`${draft.draftId}-st-${stIdx}`}
                            style={styles.rowGap}
                          >
                            <Text
                              style={[
                                styles.tinyText,
                                {
                                  color: theme.textTertiary,
                                  width: 38,
                                  fontWeight: '700',
                                },
                              ]}
                            >
                              Set {stIdx + 1}
                            </Text>
                            <View style={{ flex: 1 }}>
                              {draft.isBodyweight ? (
                                <Pressable
                                  onPress={() =>
                                    updateWorkoutDraft(draft.draftId, {
                                      isBodyweight: false,
                                    })
                                  }
                                  style={[
                                    styles.miniChip,
                                    {
                                      height: 40,
                                      justifyContent: 'center',
                                      alignItems: 'center',
                                      backgroundColor: theme.utility.brand.bg,
                                      borderColor: theme.utility.brand.border,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={{
                                      fontSize: 12,
                                      fontWeight: '700',
                                      color: theme.utility.brand.text,
                                    }}
                                  >
                                    BW
                                  </Text>
                                </Pressable>
                              ) : (
                                <Input
                                  placeholder="kg"
                                  keyboardType="decimal-pad"
                                  value={st.weightKg}
                                  onChangeText={(v) => {
                                    const next = draft.setTargets.map(
                                      (row, idx) =>
                                        idx === stIdx
                                          ? { ...row, weightKg: v }
                                          : row
                                    );
                                    updateWorkoutDraft(draft.draftId, {
                                      setTargets: next,
                                    });
                                  }}
                                />
                              )}
                            </View>
                            <Text
                              style={[
                                styles.tinyText,
                                { color: theme.textTertiary },
                              ]}
                            >
                              ×
                            </Text>
                            <View style={{ flex: 1 }}>
                              <Input
                                placeholder="reps"
                                keyboardType="number-pad"
                                value={st.reps}
                                onChangeText={(v) => {
                                  const next = draft.setTargets.map((row, idx) =>
                                    idx === stIdx ? { ...row, reps: v } : row
                                  );
                                  updateWorkoutDraft(draft.draftId, {
                                    setTargets: next,
                                  });
                                }}
                              />
                            </View>
                            {draft.setTargets.length > 1 ? (
                              <Pressable
                                onPress={() => {
                                  const next = draft.setTargets.filter(
                                    (_, idx) => idx !== stIdx
                                  );
                                  updateWorkoutDraft(draft.draftId, {
                                    setTargets: next,
                                    sets: String(next.length),
                                  });
                                }}
                              >
                                <Trash2 size={14} color={theme.textQuaternary} />
                              </Pressable>
                            ) : null}
                          </View>
                        ))
                      : null}
                  </View>

                  <Input
                    label="Notes / RIR"
                    value={draft.notes}
                    onChangeText={(v) =>
                      updateWorkoutDraft(draft.draftId, { notes: v })
                    }
                    placeholder="Optional tempo, RIR, or form cues"
                  />
                </View>
              );
            }

            if (draft.module === 'task') {
              return (
                <View
                  key={draft.draftId}
                  style={[
                    styles.draftCard,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.utility.warning.border,
                    },
                  ]}
                >
                  <View style={styles.headerRow}>
                    <Badge label="TASK" color="warning" size="sm" />
                    <Pressable
                      onPress={() =>
                        setDrafts((prev) =>
                          prev.filter((d) => d.draftId !== draft.draftId)
                        )
                      }
                    >
                      <Trash2 size={15} color={theme.textQuaternary} />
                    </Pressable>
                  </View>
                  <Input
                    label="Task Title"
                    value={draft.title}
                    onChangeText={(v) =>
                      updateTaskDraft(draft.draftId, { title: v })
                    }
                  />
                  <View style={styles.rowGap}>
                    {(['p1', 'p2', 'p3', 'p4'] as TaskPriority[]).map((p) => {
                      const active = draft.priority === p;
                      return (
                        <Pressable
                          key={p}
                          onPress={() =>
                            updateTaskDraft(draft.draftId, { priority: p })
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
                              color: active
                                ? theme.utility.brand.text
                                : theme.textSecondary,
                            }}
                          >
                            {p.toUpperCase()}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <Pressable
                      onPress={() =>
                        updateTaskDraft(draft.draftId, {
                          dueToday: !draft.dueToday,
                        })
                      }
                      style={[
                        styles.miniChip,
                        {
                          backgroundColor: draft.dueToday
                            ? theme.utility.warning.bg
                            : theme.bgPrimary,
                          borderColor: draft.dueToday
                            ? theme.utility.warning.border
                            : theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '600',
                          color: draft.dueToday
                            ? theme.utility.warning.text
                            : theme.textSecondary,
                        }}
                      >
                        Due Today
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            }

            if (draft.module === 'note') {
              return (
                <View
                  key={draft.draftId}
                  style={[
                    styles.draftCard,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.utility.success.border,
                    },
                  ]}
                >
                  <View style={styles.headerRow}>
                    <Badge label="NOTE" color="success" size="sm" />
                    <Pressable
                      onPress={() =>
                        setDrafts((prev) =>
                          prev.filter((d) => d.draftId !== draft.draftId)
                        )
                      }
                    >
                      <Trash2 size={15} color={theme.textQuaternary} />
                    </Pressable>
                  </View>
                  <Input
                    label="Title"
                    value={draft.title}
                    onChangeText={(v) =>
                      updateNoteDraft(draft.draftId, { title: v })
                    }
                  />
                  <Input
                    label="Content"
                    value={draft.content}
                    onChangeText={(v) =>
                      updateNoteDraft(draft.draftId, { content: v })
                    }
                    multiline
                    style={{ minHeight: 56, textAlignVertical: 'top' }}
                  />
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

          {drafts.some((d) => d.module === 'workout') ? (
            <View
              style={[
                styles.draftCard,
                {
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.utility.indigo.border,
                },
              ]}
            >
              <Input
                label="Routine / Session Name"
                placeholder="e.g. Upper Hybrid Day"
                value={workoutBatchTitle}
                onChangeText={setWorkoutBatchTitle}
              />
              <WorkoutDateTimePicker
                label="When Performed (for Log Completed & Recovery)"
                valueIso={workoutPerformedIso}
                onChangeIso={setWorkoutPerformedIso}
                durationMinutes={workoutDurationMin}
                onChangeDurationMinutes={setWorkoutDurationMin}
              />
              <View style={styles.rowGap}>
                <Button
                  label="Save as Routine"
                  hierarchy="primary"
                  size="sm"
                  onPress={() => handleSaveWorkouts('routine')}
                  style={{ flex: 1 }}
                />
                <Button
                  label="Start Live"
                  hierarchy="secondary-color"
                  size="sm"
                  onPress={() => handleSaveWorkouts('start_live')}
                  style={{ flex: 1 }}
                />
              </View>
              <View style={styles.rowGap}>
                <Button
                  label="Log Completed Workout"
                  hierarchy="secondary-gray"
                  size="sm"
                  onPress={() => handleSaveWorkouts('completed')}
                  style={{ flex: 1 }}
                />
                {fitnessData.activeWorkout ? (
                  <Button
                    label="+ Add to Active"
                    hierarchy="secondary-gray"
                    size="sm"
                    onPress={() => handleSaveWorkouts('append_active')}
                    style={{ flex: 1 }}
                  />
                ) : null}
              </View>
            </View>
          ) : null}

          {drafts.some((d) => d.module === 'expense') ? (
            <Button label="Save All to Expense Ledger" onPress={handleSaveAll} />
          ) : null}
          {drafts.some((d) => d.module === 'task') ? (
            <Button
              label="Save to To-Do Tracker"
              hierarchy="secondary-color"
              onPress={handleSaveTasks}
            />
          ) : null}
          {drafts.some((d) => d.module === 'note') ? (
            <Button
              label="Save to Notes"
              hierarchy="secondary-color"
              onPress={handleSaveNotes}
            />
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
    alignItems: 'flex-end',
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
