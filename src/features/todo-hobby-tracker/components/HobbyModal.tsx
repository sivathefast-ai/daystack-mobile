import { Trash2, X } from 'lucide-react-native';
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
import { Input } from '@/components/ui/Input';
import { COLOR_OPTIONS } from '@/features/expense-tracker/types/finance';
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space, type BadgeColor } from '@/theme/tokens';
import {
  addHobbyProfile,
  deleteHobbyProfile,
  updateHobbyProfile,
} from '../storage/store';
import {
  HOBBY_CATEGORIES,
  TRACKER_ICONS,
  TRACKING_MODE_META,
  type HobbyCategory,
  type HobbyProfile,
  type HobbyTrackingMode,
  type TrackerIconName,
} from '../types/tracker';
import { TrackerIcon } from './TrackerIcon';

interface HobbyModalProps {
  visible: boolean;
  editingHobby: HobbyProfile | null;
  onClose: () => void;
}

function HobbyModalBody({
  editingHobby,
  onClose,
}: Omit<HobbyModalProps, 'visible'>) {
  const { theme } = useDaystackTheme();
  const [name, setName] = useState(editingHobby?.name ?? '');
  const [category, setCategory] = useState<HobbyCategory>(
    editingHobby?.category ?? 'Creative'
  );
  const [trackingMode, setTrackingMode] = useState<HobbyTrackingMode>(
    editingHobby?.trackingMode ?? 'time'
  );
  const [unitLabel, setUnitLabel] = useState(
    editingHobby?.unitLabel ?? 'mins'
  );
  const [targetRaw, setTargetRaw] = useState(
    String(editingHobby?.targetPerSession ?? 30)
  );
  const [weeklyRaw, setWeeklyRaw] = useState(
    String(editingHobby?.weeklyFrequencyTarget ?? 3)
  );
  const [color, setColor] = useState<BadgeColor>(
    editingHobby?.color ?? 'brand'
  );
  const [icon, setIcon] = useState<TrackerIconName>(
    editingHobby?.icon ?? 'sparkles'
  );
  const [description, setDescription] = useState(
    editingHobby?.description ?? ''
  );
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Enter a hobby name.');
      return;
    }
    const targetPerSession = Math.max(1, Number(targetRaw) || 1);
    const weeklyFrequencyTarget = Math.min(
      7,
      Math.max(1, Math.round(Number(weeklyRaw) || 3))
    );

    if (editingHobby) {
      updateHobbyProfile(editingHobby.id, {
        name: cleanName,
        category,
        trackingMode,
        unitLabel: unitLabel.trim() || 'mins',
        targetPerSession,
        weeklyFrequencyTarget,
        color,
        icon,
        description: description.trim() || undefined,
      });
    } else {
      addHobbyProfile({
        name: cleanName,
        category,
        trackingMode,
        unitLabel: unitLabel.trim() || 'mins',
        targetPerSession,
        weeklyFrequencyTarget,
        color,
        icon,
        description: description.trim() || undefined,
      });
    }
    onClose();
  };

  const handleDelete = () => {
    if (!editingHobby) return;
    confirmAction(
      'Delete Hobby',
      `Delete "${editingHobby.name}" and its logged sessions?`,
      'Delete',
      () => {
        deleteHobbyProfile(editingHobby.id);
        onClose();
      }
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.backdrop}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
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
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            {editingHobby ? 'Edit Hobby' : 'New Hobby'}
          </Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <X size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Input
            label="Hobby Name"
            placeholder="e.g. Piano Practice, Running, Japanese"
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (error) setError(null);
            }}
            autoFocus={!editingHobby}
          />

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Category
            </Text>
            <View style={styles.wrapRow}>
              {HOBBY_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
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
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Tracking Mode
            </Text>
            <View style={{ gap: 6 }}>
              {(['time', 'quantity', 'habit'] as HobbyTrackingMode[]).map(
                (m) => {
                  const active = trackingMode === m;
                  const meta = TRACKING_MODE_META[m];
                  return (
                    <Pressable
                      key={m}
                      onPress={() => {
                        setTrackingMode(m);
                        if (!editingHobby) {
                          setUnitLabel(
                            m === 'time'
                              ? 'mins'
                              : m === 'quantity'
                                ? 'pages'
                                : 'check-in'
                          );
                          setTargetRaw(m === 'time' ? '30' : m === 'quantity' ? '20' : '1');
                        }
                      }}
                      style={[
                        styles.modeBox,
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
                          styles.modeTitle,
                          {
                            color: active
                              ? theme.utility.brand.text
                              : theme.textPrimary,
                          },
                        ]}
                      >
                        {meta.label}
                      </Text>
                      <Text
                        style={[
                          styles.modeDesc,
                          { color: theme.textTertiary },
                        ]}
                      >
                        {meta.description}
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
                label="Target / Session"
                keyboardType="number-pad"
                value={targetRaw}
                onChangeText={setTargetRaw}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label="Unit Label"
                placeholder="mins / pages"
                value={unitLabel}
                onChangeText={setUnitLabel}
              />
            </View>
          </View>

          <Input
            label="Weekly Frequency Goal (sessions/week)"
            keyboardType="number-pad"
            value={weeklyRaw}
            onChangeText={setWeeklyRaw}
          />

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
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
                        borderColor: active
                          ? util.border
                          : theme.borderSecondary,
                      },
                    ]}
                  >
                    <View
                      style={[styles.dot, { backgroundColor: util.text }]}
                    />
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

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Icon
            </Text>
            <View style={styles.wrapRow}>
              {TRACKER_ICONS.map((ic) => {
                const active = icon === ic;
                const util = theme.utility[color];
                return (
                  <Pressable
                    key={ic}
                    onPress={() => setIcon(ic)}
                    style={[
                      styles.iconTile,
                      {
                        backgroundColor: active ? util.bg : theme.bgSecondary,
                        borderColor: active
                          ? util.border
                          : theme.borderSecondary,
                      },
                    ]}
                  >
                    <TrackerIcon
                      name={ic}
                      size={18}
                      color={active ? util.text : theme.textSecondary}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Input
            label="Description (optional)"
            placeholder="What are you focusing on?"
            value={description}
            onChangeText={setDescription}
          />

          {error ? (
            <Text style={[styles.errorText, { color: theme.textErrorPrimary }]}>
              {error}
            </Text>
          ) : null}
        </ScrollView>

        <View
          style={[styles.footer, { borderTopColor: theme.borderSecondary }]}
        >
          {editingHobby ? (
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
            label={editingHobby ? 'Save Hobby' : 'Create Hobby'}
            hierarchy="primary"
            onPress={handleSave}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

export function HobbyModal({
  visible,
  editingHobby,
  onClose,
}: HobbyModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {visible ? (
        <HobbyModalBody
          key={editingHobby?.id ?? 'new-hobby'}
          editingHobby={editingHobby}
          onClose={onClose}
        />
      ) : null}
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
    maxHeight: '90%',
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
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  rowGap: {
    flexDirection: 'row',
    gap: Space.md,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modeBox: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    gap: 2,
  },
  modeTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  modeDesc: {
    fontSize: 12,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
