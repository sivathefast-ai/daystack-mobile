import { X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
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
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { ChartBarColors, Radius, Space, type BadgeColor } from '@/theme/tokens';
import { addCategory, updateCategoryItem } from '../storage/store';
import {
  COLOR_OPTIONS,
  type FinanceCategory,
  type FinanceIconName,
} from '../types/finance';
import { FinanceIcon } from './FinanceIcon';

const ICON_CHOICES: FinanceIconName[] = [
  'tag',
  'utensils',
  'coffee',
  'car',
  'plane',
  'home',
  'shopping-bag',
  'heart-pulse',
  'dumbbell',
  'film',
  'music',
  'repeat',
  'briefcase',
  'graduation-cap',
  'gift',
  'paw-print',
  'sparkles',
  'dollar-sign',
  'piggy-bank',
  'coins',
  'gem',
  'trending-up',
  'landmark',
  'wallet',
];

interface CategoryModalProps {
  visible: boolean;
  editingCategory: FinanceCategory | null;
  defaultKind?: 'expense' | 'income';
  onSaved?: (categoryId?: string) => void;
  onClose: () => void;
}

export function CategoryModal({
  visible,
  editingCategory,
  defaultKind = 'expense',
  onSaved,
  onClose,
}: CategoryModalProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <CategoryModalBody
          key={editingCategory?.id ?? `new-${defaultKind}`}
          editingCategory={editingCategory}
          defaultKind={defaultKind}
          onSaved={onSaved}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

function CategoryModalBody({
  editingCategory,
  defaultKind,
  onSaved,
  onClose,
}: Omit<CategoryModalProps, 'visible'> & { defaultKind: 'expense' | 'income' }) {
  const { theme } = useDaystackTheme();
  const [label, setLabel] = useState(editingCategory?.label ?? '');
  const [kind, setKind] = useState<'expense' | 'income'>(
    editingCategory?.kind ?? defaultKind
  );
  const [badgeColor, setBadgeColor] = useState<BadgeColor>(
    editingCategory?.badgeColor ?? 'brand'
  );
  const [icon, setIcon] = useState<FinanceIconName>(
    editingCategory?.icon ?? 'tag'
  );
  const [error, setError] = useState<string | null>(null);

  const canChangeKind = !editingCategory || Boolean(editingCategory.isCustom);

  const handleSave = () => {
    if (editingCategory) {
      const res = updateCategoryItem(editingCategory.id, {
        label,
        kind: canChangeKind ? kind : undefined,
        badgeColor,
        icon,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSaved?.(editingCategory.id);
      onClose();
      return;
    }

    const res = addCategory({ label, kind, badgeColor, icon });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onSaved?.(res.category.id);
    onClose();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.backdrop}
    >
      <Card style={styles.card} padding="lg">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: Space.lg }}
        >
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              {editingCategory ? 'Edit Category' : 'New Custom Category'}
            </Text>
            <Pressable onPress={onClose}>
              <X size={18} color={theme.textSecondary} />
            </Pressable>
          </View>

          <Input
            label="Category Name"
            placeholder="e.g. Pet Care, Travel, Side Income"
            value={label}
            onChangeText={(v) => {
              setLabel(v);
              if (error) setError(null);
            }}
            error={error ?? undefined}
          />

          <View style={{ gap: 6 }}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Category Type
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['expense', 'income'] as const).map((k) => {
                const active = kind === k;
                return (
                  <Pressable
                    key={k}
                    disabled={!canChangeKind}
                    onPress={() => setKind(k)}
                    style={[
                      styles.kindPill,
                      {
                        backgroundColor: active
                          ? theme.utility.brand.bg
                          : theme.bgSecondary,
                        borderColor: active
                          ? theme.utility.brand.border
                          : theme.borderSecondary,
                        opacity: canChangeKind ? 1 : 0.65,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: active
                          ? theme.utility.brand.text
                          : theme.textSecondary,
                      }}
                    >
                      {k === 'expense' ? 'Expense' : 'Income'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Color
            </Text>
            <View style={styles.wrapRow}>
              {COLOR_OPTIONS.map((opt) => {
                const active = badgeColor === opt.color;
                const util = theme.utility[opt.color] ?? theme.utility.gray;
                const swatch = ChartBarColors[opt.barColorVar] ?? util.text;
                return (
                  <Pressable
                    key={opt.color}
                    onPress={() => setBadgeColor(opt.color)}
                    style={[
                      styles.colorChip,
                      {
                        backgroundColor: active ? util.bg : theme.bgSecondary,
                        borderColor: active ? util.border : theme.borderSecondary,
                      },
                    ]}
                  >
                    <View style={[styles.dot, { backgroundColor: swatch }]} />
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '600',
                        color: active ? util.text : theme.textSecondary,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Icon
            </Text>
            <View style={styles.wrapRow}>
              {ICON_CHOICES.map((ic) => {
                const active = icon === ic;
                const util = theme.utility[badgeColor] ?? theme.utility.brand;
                return (
                  <Pressable
                    key={ic}
                    onPress={() => setIcon(ic)}
                    style={[
                      styles.iconTile,
                      {
                        backgroundColor: active ? util.bg : theme.bgSecondary,
                        borderColor: active ? util.border : theme.borderSecondary,
                      },
                    ]}
                  >
                    <FinanceIcon
                      name={ic}
                      size={16}
                      color={active ? util.text : theme.textTertiary}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Button
            label={editingCategory ? 'Save Changes' : 'Create Category'}
            onPress={handleSave}
          />
        </ScrollView>
      </Card>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'center',
    padding: Space.xl,
  },
  card: {
    maxHeight: '88%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  kindPill: {
    flex: 1,
    alignItems: 'center',
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingVertical: 7,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  colorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
  },
  iconTile: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
