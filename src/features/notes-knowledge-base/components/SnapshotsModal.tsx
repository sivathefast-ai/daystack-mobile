import { History, RotateCcw, Save, X } from 'lucide-react-native';
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import {
  restoreNoteSnapshot,
  saveNoteSnapshot,
} from '../storage/store';
import type { NoteItem } from '../types/notes';

interface SnapshotsModalProps {
  visible: boolean;
  note: NoteItem;
  onClose: () => void;
}

function formatSavedTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function SnapshotsModal({
  visible,
  note,
  onClose,
}: SnapshotsModalProps) {
  const { theme } = useDaystackTheme();
  const snapshots = note.snapshots ?? [];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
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
            style={[
              styles.header,
              { borderBottomColor: theme.borderSecondary },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <History size={18} color={theme.fgBrandPrimary} />
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Version History ({snapshots.length})
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <X size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <Button
              label="Save Snapshot Now"
              hierarchy="secondary-color"
              size="sm"
              onPress={() => {
                saveNoteSnapshot(note.id, true);
              }}
              iconLeading={
                <Save size={14} color={theme.utility.brand.text} />
              }
            />

            {snapshots.length === 0 ? (
              <Text style={[styles.empty, { color: theme.textTertiary }]}>
                No snapshots yet. Save one before making big edits so you can restore anytime.
              </Text>
            ) : (
              <View style={{ gap: Space.sm }}>
                {snapshots.map((snap) => (
                  <View
                    key={snap.id}
                    style={[
                      styles.snapCard,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text
                        style={[styles.snapTitle, { color: theme.textPrimary }]}
                        numberOfLines={1}
                      >
                        {snap.title || 'Untitled Note'}
                      </Text>
                      <Text
                        style={[
                          styles.snapMeta,
                          { color: theme.textTertiary },
                        ]}
                      >
                        {formatSavedTime(snap.savedAt)} · {snap.content.length} chars
                      </Text>
                    </View>
                    <Button
                      label="Restore"
                      size="sm"
                      hierarchy="secondary-gray"
                      onPress={() => {
                        confirmAction(
                          'Restore Snapshot',
                          'Current note contents will be backed up as a snapshot first. Continue?',
                          'Restore',
                          () => {
                            restoreNoteSnapshot(note.id, snap.id);
                            onClose();
                          }
                        );
                      }}
                      iconLeading={
                        <RotateCcw size={13} color={theme.textSecondary} />
                      }
                    />
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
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
    maxHeight: '75%',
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
    fontSize: 16,
    fontWeight: '700',
  },
  body: {
    padding: Space.xl,
    gap: Space.lg,
    paddingBottom: Space['3xl'],
  },
  empty: {
    fontSize: 13,
    lineHeight: 19,
  },
  snapCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  snapTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  snapMeta: {
    fontSize: 12,
  },
});
