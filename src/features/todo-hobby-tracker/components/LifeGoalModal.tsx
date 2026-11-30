import { Plus, Trash2, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { COLOR_OPTIONS } from '@/features/expense-tracker/types/finance';
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space, type BadgeColor } from '@/theme/tokens';
import {
  addLifeGoal,
  createTodoId,
  deleteLifeGoal,
  updateLifeGoal,
} from '../storage/store';
import {
  LIFE_GOAL_CATEGORIES,
  LIFE_GOAL_HORIZON_META,
  LIFE_GOAL_STATUS_META,
  type LifeGoalCategory,
  type LifeGoalHorizon,
  type LifeGoalItem,
  type LifeGoalKind,
  type LifeGoalMilestone,
  type LifeGoalStatus,
} from '../types/tracker';

interface LifeGoalModalProps {
  visible: boolean;
  editingGoal: LifeGoalItem | null;
  defaultKind?: LifeGoalKind;
  onClose: () => void;
}

function LifeGoalModalBody({
  editingGoal,
  defaultKind = 'bucket_list',
  onClose,
}: Omit<LifeGoalModalProps, 'visible'>) {
  const { theme } = useDaystackTheme();

  const [title, setTitle] = useState(editingGoal?.title ?? '');
  const [kind, setKind] = useState<LifeGoalKind>(
    editingGoal?.kind ?? defaultKind
  );
  const [category, setCategory] = useState<LifeGoalCategory>(
    editingGoal?.category ?? 'Travel & Adventure'
  );
  const [status, setStatus] = useState<LifeGoalStatus>(
    editingGoal?.status ?? 'dreaming'
  );
  const [horizon, setHorizon] = useState<LifeGoalHorizon>(
    editingGoal?.horizon ?? '5_years'
  );
  const [targetYear, setTargetYear] = useState(
    editingGoal?.targetYear ? String(editingGoal.targetYear) : ''
  );
  const [location, setLocation] = useState(editingGoal?.location ?? '');
  const [why, setWhy] = useState(editingGoal?.why ?? '');
  const [reflection, setReflection] = useState(editingGoal?.reflection ?? '');
  const [currentValue, setCurrentValue] = useState(
    editingGoal?.currentValue !== undefined
      ? String(editingGoal.currentValue)
      : ''
  );
  const [targetValue, setTargetValue] = useState(
    editingGoal?.targetValue !== undefined
      ? String(editingGoal.targetValue)
      : ''
  );
  const [unitLabel, setUnitLabel] = useState(editingGoal?.unitLabel ?? '');
  const [color, setColor] = useState<BadgeColor>(
    editingGoal?.color ?? 'indigo'
  );
  const [milestones, setMilestones] = useState<LifeGoalMilestone[]>(
    editingGoal?.milestones.map((m) => ({ ...m })) ?? []
  );
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleAddMilestone = () => {
    const clean = newMilestoneTitle.trim();
    if (!clean) return;
    setMilestones((prev) => [
      ...prev,
      { id: createTodoId('lgm'), title: clean, completed: false },
    ]);
    setNewMilestoneTitle('');
  };

  const handleSave = () => {
    if (!title.trim()) {
      setError('Please enter a bucket list item or goal title.');
      return;
    }
    const parsedYear = Number(targetYear);
    const parsedCurrent = Number(currentValue);
    const parsedTarget = Number(targetValue);

    const payload = {
      title: title.trim(),
      kind,
      category,
      status,
      horizon,
      color,
      why: why.trim() || undefined,
      reflection: reflection.trim() || undefined,
      location: location.trim() || undefined,
      targetYear:
        Number.isFinite(parsedYear) && parsedYear >= 2000 && parsedYear <= 2150
          ? Math.round(parsedYear)
          : undefined,
      currentValue:
        currentValue.trim() && Number.isFinite(parsedCurrent)
          ? Math.max(0, parsedCurrent)
          : undefined,
      targetValue:
        targetValue.trim() && Number.isFinite(parsedTarget) && parsedTarget > 0
          ? parsedTarget
          : undefined,
      unitLabel: unitLabel.trim() || undefined,
      milestones,
    };

    if (editingGoal) {
      updateLifeGoal(editingGoal.id, payload);
    } else {
      addLifeGoal(payload);
    }
    onClose();
  };

  const handleDelete = () => {
    if (!editingGoal) return;
    confirmAction(
      'Delete Goal',
      `Remove "${editingGoal.title}" from your goals?`,
      'Delete',
      () => {
        deleteLifeGoal(editingGoal.id);
        onClose();
      }
    );
  };

  return (
    <SafeModalFrame
      title={editingGoal ? 'Edit Goal / Dream' : 'New Bucket List & Life Goal'}
      onClose={onClose}
      footer={
        <>
          {editingGoal ? (
            <Button
              label="Delete"
              hierarchy="destructive"
              onPress={handleDelete}
              iconLeading={
                <Trash2 size={15} color={theme.utility.error.text} />
              }
            />
          ) : null}
          <Button
            label={editingGoal ? 'Save Changes' : 'Add Goal'}
            hierarchy="primary"
            onPress={handleSave}
            style={{ flex: 1 }}
          />
        </>
      }
    >
      {/* Kind */}
      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>Type</Text>
        <View style={styles.rowGap}>
          {(
            [
              { id: 'bucket_list', label: 'Bucket List Experience' },
              { id: 'lifetime_goal', label: 'Lifetime Goal' },
            ] as { id: LifeGoalKind; label: string }[]
          ).map((item) => {
            const active = kind === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setKind(item.id)}
                style={[
                  styles.chip,
                  {
                    flex: 1,
                    alignItems: 'center',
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
                      color: active
                        ? theme.utility.brand.text
                        : theme.textSecondary,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Input
        label="Title"
        placeholder={
          kind === 'bucket_list'
            ? 'e.g. See the Northern Lights in Iceland'
            : 'e.g. Achieve Financial Independence'
        }
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          setError(null);
        }}
      />

      {/* Category */}
      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Category
        </Text>
        <View style={styles.wrapRow}>
          {LIFE_GOAL_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active
                      ? theme.utility.indigo.bg
                      : theme.bgSecondary,
                    borderColor: active
                      ? theme.utility.indigo.border
                      : theme.borderSecondary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: active
                        ? theme.utility.indigo.text
                        : theme.textSecondary,
                    },
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Status */}
      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Status
        </Text>
        <View style={styles.rowGap}>
          {(Object.keys(LIFE_GOAL_STATUS_META) as LifeGoalStatus[]).map(
            (st) => {
              const meta = LIFE_GOAL_STATUS_META[st];
              const util = theme.utility[meta.color];
              const active = status === st;
              return (
                <Pressable
                  key={st}
                  onPress={() => setStatus(st)}
                  style={[
                    styles.chip,
                    {
                      flex: 1,
                      alignItems: 'center',
                      backgroundColor: active ? util.bg : theme.bgSecondary,
                      borderColor: active ? util.border : theme.borderSecondary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? util.text : theme.textSecondary },
                    ]}
                  >
                    {meta.label}
                  </Text>
                </Pressable>
              );
            }
          )}
        </View>
      </View>

      {/* Horizon */}
      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Target Horizon
        </Text>
        <View style={styles.wrapRow}>
          {(Object.keys(LIFE_GOAL_HORIZON_META) as LifeGoalHorizon[]).map(
            (hz) => {
              const active = horizon === hz;
              return (
                <Pressable
                  key={hz}
                  onPress={() => setHorizon(hz)}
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
                        color: active
                          ? theme.utility.brand.text
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    {LIFE_GOAL_HORIZON_META[hz].label}
                  </Text>
                </Pressable>
              );
            }
          )}
        </View>
      </View>

      <View style={styles.rowGap}>
        <View style={{ flex: 1 }}>
          <Input
            label="Target Year (opt.)"
            keyboardType="number-pad"
            placeholder="e.g. 2028"
            value={targetYear}
            onChangeText={setTargetYear}
          />
        </View>
        <View style={{ flex: 2 }}>
          <Input
            label="Location / Place (opt.)"
            placeholder="e.g. Kyoto, Japan"
            value={location}
            onChangeText={setLocation}
          />
        </View>
      </View>

      {/* Optional Measurable Counter */}
      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Measurable Progress (optional)
        </Text>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Input
              placeholder="Current (e.g. 3)"
              keyboardType="decimal-pad"
              value={currentValue}
              onChangeText={setCurrentValue}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              placeholder="Target (e.g. 15)"
              keyboardType="decimal-pad"
              value={targetValue}
              onChangeText={setTargetValue}
            />
          </View>
          <View style={{ flex: 1.2 }}>
            <Input
              placeholder="Unit (countries)"
              value={unitLabel}
              onChangeText={setUnitLabel}
            />
          </View>
        </View>
      </View>

      {/* Stepping-stone Milestones */}
      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Stepping Stones / Checklist ({milestones.length})
        </Text>
        {milestones.map((ms) => (
          <View
            key={ms.id}
            style={[
              styles.msRow,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderSecondary,
              },
            ]}
          >
            <Text
              style={[styles.msText, { color: theme.textPrimary }]}
              numberOfLines={1}
            >
              {ms.title}
            </Text>
            <Pressable
              onPress={() =>
                setMilestones((prev) => prev.filter((m) => m.id !== ms.id))
              }
            >
              <Trash2 size={14} color={theme.textQuaternary} />
            </Pressable>
          </View>
        ))}
        <View style={styles.rowGap}>
          <TextInput
            placeholder="Add milestone step (e.g. Save travel fund)"
            placeholderTextColor={theme.textPlaceholder}
            value={newMilestoneTitle}
            onChangeText={setNewMilestoneTitle}
            onSubmitEditing={handleAddMilestone}
            style={[
              styles.msInput,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderSecondary,
                color: theme.textPrimary,
              },
            ]}
          />
          <Button
            label="Add"
            size="sm"
            hierarchy="secondary-color"
            onPress={handleAddMilestone}
            iconLeading={<Plus size={14} color={theme.utility.brand.text} />}
          />
        </View>
      </View>

      <Input
        label="Why This Matters (optional)"
        placeholder="What makes this meaningful to you?"
        value={why}
        onChangeText={setWhy}
        multiline
        style={{ minHeight: 52, textAlignVertical: 'top' }}
      />

      {status === 'achieved' ? (
        <Input
          label="Achievement Reflection (optional)"
          placeholder="Favorite memory or lesson learned..."
          value={reflection}
          onChangeText={setReflection}
          multiline
          style={{ minHeight: 52, textAlignVertical: 'top' }}
        />
      ) : null}

      {/* Accent Color */}
      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          Accent Color
        </Text>
        <View style={styles.wrapRow}>
          {COLOR_OPTIONS.slice(0, 8).map((opt) => {
            const util = theme.utility[opt.color];
            const active = color === opt.color;
            return (
              <Pressable
                key={opt.color}
                onPress={() => setColor(opt.color)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? util.bg : theme.bgSecondary,
                    borderColor: active ? util.border : theme.borderSecondary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? util.text : theme.textSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: theme.textErrorPrimary }]}>
          {error}
        </Text>
      ) : null}
    </SafeModalFrame>
  );
}

function SafeModalFrame({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const { theme } = useDaystackTheme();
  return (
    <View
      style={[
        styles.sheet,
        {
          backgroundColor: theme.bgPrimary,
          borderTopColor: theme.borderSecondary,
        },
      ]}
    >
      <View
        style={[styles.header, { borderBottomColor: theme.borderSecondary }]}
      >
        <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
        <Pressable onPress={onClose} hitSlop={10}>
          <X size={20} color={theme.textSecondary} />
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: theme.borderSecondary }]}>
        {footer}
      </View>
    </View>
  );
}

export function LifeGoalModal({
  visible,
  editingGoal,
  defaultKind,
  onClose,
}: LifeGoalModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        {visible ? (
          <LifeGoalModalBody
            key={editingGoal?.id ?? `new-${defaultKind ?? 'bucket'}`}
            editingGoal={editingGoal}
            defaultKind={defaultKind}
            onClose={onClose}
          />
        ) : null}
      </KeyboardAvoidingView>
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
    maxHeight: '92%',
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
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  body: {
    padding: Space.xl,
    gap: Space.lg,
    paddingBottom: Space['3xl'],
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.xs,
  },
  chip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  msRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 8,
  },
  msText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  msInput: {
    flex: 1,
    height: 38,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    fontSize: 13,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    gap: Space.md,
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderTopWidth: 1,
  },
});
