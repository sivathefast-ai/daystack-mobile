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
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space, type BadgeColor } from '@/theme/tokens';
import { COLOR_OPTIONS } from '@/features/expense-tracker/types/finance';
import {
  addNoteFolder,
  deleteNoteFolder,
  updateNoteFolder,
} from '../storage/store';
import type { NoteFolder } from '../types/notes';

interface FolderModalProps {
  visible: boolean;
  editingFolder: NoteFolder | null;
  onSaved?: (folderId: string) => void;
  onDeleted?: (folderId: string) => void;
  onClose: () => void;
}

function FolderModalBody({
  editingFolder,
  onSaved,
  onDeleted,
  onClose,
}: Omit<FolderModalProps, 'visible'>) {
  const { theme } = useDaystackTheme();
  const [name, setName] = useState(editingFolder?.name ?? '');
  const [color, setColor] = useState<BadgeColor>(
    editingFolder?.color ?? 'brand'
  );
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a folder name.');
      return;
    }
    if (editingFolder) {
      updateNoteFolder(editingFolder.id, { name: trimmed, color });
      onSaved?.(editingFolder.id);
    } else {
      const created = addNoteFolder({ name: trimmed, color });
      onSaved?.(created.id);
    }
    onClose();
  };

  const handleDelete = () => {
    if (!editingFolder || editingFolder.isSystem) return;
    confirmAction(
      'Delete Folder',
      `Delete "${editingFolder.name}"? Notes inside it will move to General.`,
      'Delete',
      () => {
        deleteNoteFolder(editingFolder.id);
        onDeleted?.(editingFolder.id);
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
            {editingFolder ? 'Edit Folder' : 'New Folder'}
          </Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <X size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          <Input
            label="Folder Name"
            placeholder="e.g. Reading Notes, Projects"
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (error) setError(null);
            }}
            autoFocus={!editingFolder}
          />

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Accent Color
            </Text>
            <View style={styles.wrapRow}>
              {COLOR_OPTIONS.map((opt) => {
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

          {error ? (
            <Text style={[styles.errorText, { color: theme.textErrorPrimary }]}>
              {error}
            </Text>
          ) : null}
        </ScrollView>

        <View
          style={[styles.footer, { borderTopColor: theme.borderSecondary }]}
        >
          {editingFolder && !editingFolder.isSystem ? (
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
            label={editingFolder ? 'Save Folder' : 'Create Folder'}
            hierarchy="primary"
            onPress={handleSave}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

export function FolderModal({
  visible,
  editingFolder,
  onSaved,
  onDeleted,
  onClose,
}: FolderModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {visible ? (
        <FolderModalBody
          key={editingFolder?.id ?? 'new-folder'}
          editingFolder={editingFolder}
          onSaved={onSaved}
          onDeleted={onDeleted}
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
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 7,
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
