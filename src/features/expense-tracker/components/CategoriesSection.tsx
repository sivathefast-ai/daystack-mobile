import { Pencil, Plus, Trash2 } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import {
  addLabelTag,
  deleteCategoryItem,
  deleteLabelTag,
} from '../storage/store';
import type { FinanceCategory, FinanceProfileData } from '../types/finance';
import { CategoryModal } from './CategoryModal';
import { FinanceIcon } from './FinanceIcon';

export function CategoriesSection({ data }: { data: FinanceProfileData }) {
  const { theme } = useDaystackTheme();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<FinanceCategory | null>(null);
  const [defaultKind, setDefaultKind] = useState<'expense' | 'income'>('expense');
  const [newTag, setNewTag] = useState('');

  const txCountByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tx of data.transactions) {
      counts[tx.categoryId] = (counts[tx.categoryId] ?? 0) + 1;
    }
    return counts;
  }, [data.transactions]);

  const expenseCats = useMemo(
    () => data.categories.filter((c) => c.kind === 'expense'),
    [data.categories]
  );
  const incomeCats = useMemo(
    () => data.categories.filter((c) => c.kind === 'income'),
    [data.categories]
  );

  const openCreate = (kind: 'expense' | 'income') => {
    setEditingCat(null);
    setDefaultKind(kind);
    setModalOpen(true);
  };

  const openEdit = (cat: FinanceCategory) => {
    setEditingCat(cat);
    setDefaultKind(cat.kind);
    setModalOpen(true);
  };

  const renderCategoryList = (
    title: string,
    kind: 'expense' | 'income',
    items: FinanceCategory[]
  ) => (
    <Card style={styles.sectionCard}>
      <View style={styles.headerRow}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          {title} ({items.length})
        </Text>
        <Button
          label="New"
          size="sm"
          hierarchy="secondary-color"
          onPress={() => openCreate(kind)}
          iconLeading={<Plus size={14} color={theme.utility.brand.text} />}
        />
      </View>

      <View style={{ gap: Space.sm }}>
        {items.map((cat) => {
          const util = theme.utility[cat.badgeColor] ?? theme.utility.gray;
          const count = txCountByCategory[cat.id] ?? 0;
          return (
            <View
              key={cat.id}
              style={[
                styles.catRow,
                {
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.borderSecondary,
                },
              ]}
            >
              <Pressable onPress={() => openEdit(cat)} style={styles.rowTap}>
                <View
                  style={[
                    styles.catIcon,
                    { backgroundColor: util.bg, borderColor: util.border },
                  ]}
                >
                  <FinanceIcon name={cat.icon} size={15} color={util.text} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.titleBadgeRow}>
                    <Text style={[styles.catName, { color: theme.textPrimary }]}>
                      {cat.label}
                    </Text>
                    {cat.isCustom ? (
                      <Badge label="Custom" color={cat.badgeColor} size="sm" />
                    ) : null}
                  </View>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {count} transaction(s)
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => openEdit(cat)}
                accessibilityLabel={`Edit ${cat.label}`}
              >
                <Pencil size={15} color={theme.textTertiary} />
              </Pressable>

              {cat.isCustom ? (
                <Pressable
                  onPress={() =>
                    confirmAction(
                      'Delete Category',
                      `Delete custom category "${cat.label}"? Any transactions using it will move to Other.`,
                      'Delete',
                      () => deleteCategoryItem(cat.id)
                    )
                  }
                  accessibilityLabel={`Delete ${cat.label}`}
                >
                  <Trash2 size={15} color={theme.textQuaternary} />
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>
    </Card>
  );

  return (
    <View style={styles.root}>
      {renderCategoryList('Expense Categories', 'expense', expenseCats)}
      {renderCategoryList('Income Categories', 'income', incomeCats)}

      {/* Tags / Labels */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          Labels & Tags ({data.labels.length})
        </Text>
        <View style={styles.tagWrap}>
          {data.labels.map((lbl) => (
            <Pressable
              key={lbl.id}
              onPress={() =>
                confirmAction('Remove Label', `Remove #${lbl.name}?`, 'Remove', () =>
                  deleteLabelTag(lbl.id)
                )
              }
            >
              <Badge label={`#${lbl.name} ×`} color={lbl.color} size="sm" />
            </Pressable>
          ))}
        </View>
        <View style={styles.inlineRow}>
          <View style={{ flex: 1 }}>
            <Input
              placeholder="New tag (e.g. vacation)"
              value={newTag}
              onChangeText={setNewTag}
            />
          </View>
          <Button
            label="Add Tag"
            size="sm"
            hierarchy="secondary-gray"
            onPress={() => {
              if (!newTag.trim()) return;
              addLabelTag(newTag, 'brand');
              setNewTag('');
            }}
          />
        </View>
      </Card>

      <CategoryModal
        visible={modalOpen}
        editingCategory={editingCat}
        defaultKind={defaultKind}
        onClose={() => {
          setModalOpen(false);
          setEditingCat(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.xl,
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
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  rowTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  catIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    flexWrap: 'wrap',
  },
  catName: {
    fontSize: 14,
    fontWeight: '600',
  },
  tinyText: {
    fontSize: 12,
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
});
