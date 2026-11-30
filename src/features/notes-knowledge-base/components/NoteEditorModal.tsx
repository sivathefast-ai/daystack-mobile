import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  Eye,
  FolderOpen,
  History,
  Link2,
  Pin,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { confirmAction } from '@/lib/confirm';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import {
  addTagToNote,
  createNote,
  deleteNotePermanently,
  duplicateNote,
  moveNoteToTrash,
  removeTagFromNote,
  restoreNoteFromTrash,
  updateNote,
} from '../storage/store';
import {
  NOTE_COLOR_OPTIONS,
  type NoteItem,
  type NotesStoreData,
} from '../types/notes';
import { computeNoteBacklinks, findNoteByWikiTitle } from '../utils/links';
import {
  computeMarkdownStats,
  toggleMarkdownChecklistLine,
} from '../utils/markdown';
import { MarkdownPreview } from './MarkdownPreview';
import { SnapshotsModal } from './SnapshotsModal';

interface NoteEditorModalProps {
  visible: boolean;
  noteId: string | null;
  data: NotesStoreData;
  initialMode?: 'write' | 'preview';
  onSelectNote: (noteId: string) => void;
  onClose: () => void;
}

const TOOLBAR_SNIPPETS: {
  id: string;
  label: string;
  prefix: string;
  suffix?: string;
  lineStart?: boolean;
}[] = [
  { id: 'h1', label: 'H1', prefix: '# ', lineStart: true },
  { id: 'h2', label: 'H2', prefix: '## ', lineStart: true },
  { id: 'bold', label: 'Bold', prefix: '**', suffix: '**' },
  { id: 'task', label: 'Task', prefix: '- [ ] ', lineStart: true },
  { id: 'list', label: 'List', prefix: '- ', lineStart: true },
  { id: 'quote', label: 'Quote', prefix: '> ', lineStart: true },
  { id: 'code', label: 'Code', prefix: '`', suffix: '`' },
  { id: 'wiki', label: '[[Link]]', prefix: '[[', suffix: ']]' },
];

function NoteEditorBody({
  note,
  data,
  initialMode,
  onSelectNote,
  onClose,
}: {
  note: NoteItem;
  data: NotesStoreData;
  initialMode: 'write' | 'preview';
  onSelectNote: (noteId: string) => void;
  onClose: () => void;
}) {
  const { theme } = useDaystackTheme();
  const [mode, setMode] = useState<'write' | 'preview'>(
    !note.title && !note.content ? 'write' : initialMode
  );
  const [selection, setSelection] = useState<{ start: number; end: number }>({
    start: note.content.length,
    end: note.content.length,
  });
  const [tagDraft, setTagDraft] = useState('');
  const [showMeta, setShowMeta] = useState(false);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);

  const stats = useMemo(
    () => computeMarkdownStats(note.content),
    [note.content]
  );

  const backlinks = useMemo(
    () => computeNoteBacklinks(note, data.notes),
    [note, data.notes]
  );

  const folder = useMemo(
    () =>
      data.folders.find((f) => f.id === note.folderId) ??
      data.folders[0],
    [data.folders, note.folderId]
  );

  const insertSnippet = (
    prefix: string,
    suffix = '',
    lineStart = false
  ) => {
    const start = Math.max(0, Math.min(selection.start, note.content.length));
    const end = Math.max(start, Math.min(selection.end, note.content.length));
    const before = note.content.slice(0, start);
    const selected = note.content.slice(start, end);
    const after = note.content.slice(end);

    const needsNewline =
      lineStart && before.length > 0 && !before.endsWith('\n');
    const actualPrefix = needsNewline ? `\n${prefix}` : prefix;
    const inserted = `${actualPrefix}${selected}${suffix}`;
    const nextContent = `${before}${inserted}${after}`;

    updateNote(note.id, { content: nextContent });
    const cursorPos = before.length + actualPrefix.length + selected.length;
    setSelection({ start: cursorPos, end: cursorPos });
  };

  const handleAddTag = () => {
    if (!tagDraft.trim()) return;
    addTagToNote(note.id, tagDraft);
    setTagDraft('');
  };

  const handleWikiLink = (targetTitle: string) => {
    const match = findNoteByWikiTitle(data.notes, targetTitle);
    if (match) {
      onSelectNote(match.id);
      return;
    }
    confirmAction(
      'Create Linked Note',
      `No note named "${targetTitle}" exists yet. Create it now?`,
      'Create',
      () => {
        const created = createNote({
          title: targetTitle,
          folderId: note.folderId,
          content: `# ${targetTitle}\n\nLinked from [[${note.title || 'Untitled Note'}]].\n`,
        });
        onSelectNote(created.id);
      }
    );
  };

  const handleDuplicate = () => {
    const copy = duplicateNote(note.id);
    if (copy) onSelectNote(copy.id);
  };

  const handleTrashOrDelete = () => {
    if (!note.trashed) {
      confirmAction(
        'Move to Trash',
        `Move "${note.title || 'Untitled Note'}" to Trash?`,
        'Move to Trash',
        () => {
          moveNoteToTrash(note.id);
          onClose();
        }
      );
    } else {
      confirmAction(
        'Delete Permanently',
        `Permanently delete "${note.title || 'Untitled Note'}"? This cannot be undone.`,
        'Delete',
        () => {
          deleteNotePermanently(note.id);
          onClose();
        }
      );
    }
  };

  const accentMeta =
    NOTE_COLOR_OPTIONS.find((c) => c.id === note.color) ?? NOTE_COLOR_OPTIONS[0];
  const headerTint =
    accentMeta.badgeColor ? theme.utility[accentMeta.badgeColor].bg : theme.bgPrimary;

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: theme.bgPrimary }]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Top Toolbar */}
        <View
          style={[
            styles.topBar,
            {
              backgroundColor: headerTint,
              borderBottomColor: theme.borderSecondary,
            },
          ]}
        >
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={styles.iconBtn}
            accessibilityLabel="Back to notes list"
          >
            <ArrowLeft size={20} color={theme.textPrimary} />
          </Pressable>

          {/* Write / Preview Switcher */}
          <View
            style={[
              styles.modeTabs,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderSecondary,
              },
            ]}
          >
            <Pressable
              onPress={() => setMode('write')}
              style={[
                styles.modeTab,
                mode === 'write' && { backgroundColor: theme.bgPrimary },
              ]}
            >
              <Edit3
                size={13}
                color={
                  mode === 'write' ? theme.fgBrandPrimary : theme.textTertiary
                }
              />
              <Text
                style={[
                  styles.modeTabText,
                  {
                    color:
                      mode === 'write' ? theme.textPrimary : theme.textTertiary,
                  },
                ]}
              >
                Write
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMode('preview')}
              style={[
                styles.modeTab,
                mode === 'preview' && { backgroundColor: theme.bgPrimary },
              ]}
            >
              <Eye
                size={13}
                color={
                  mode === 'preview'
                    ? theme.fgBrandPrimary
                    : theme.textTertiary
                }
              />
              <Text
                style={[
                  styles.modeTabText,
                  {
                    color:
                      mode === 'preview'
                        ? theme.textPrimary
                        : theme.textTertiary,
                  },
                ]}
              >
                Preview
              </Text>
            </Pressable>
          </View>

          {/* Actions */}
          <View style={styles.topActions}>
            {!note.trashed ? (
              <Pressable
                onPress={() => updateNote(note.id, { pinned: !note.pinned })}
                hitSlop={8}
                style={styles.iconBtn}
                accessibilityLabel={note.pinned ? 'Unpin note' : 'Pin note'}
              >
                <Pin
                  size={18}
                  color={note.pinned ? theme.fgBrandPrimary : theme.textTertiary}
                />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setSnapshotsOpen(true)}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel="Version history"
            >
              <History size={18} color={theme.textTertiary} />
            </Pressable>
            <Pressable
              onPress={handleDuplicate}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel="Duplicate note"
            >
              <Copy size={17} color={theme.textTertiary} />
            </Pressable>
            <Pressable
              onPress={handleTrashOrDelete}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel="Delete note"
            >
              <Trash2 size={18} color={theme.textErrorPrimary} />
            </Pressable>
          </View>
        </View>

        {/* Trashed Banner */}
        {note.trashed ? (
          <View
            style={[
              styles.trashBanner,
              {
                backgroundColor: theme.utility.warning.bg,
                borderBottomColor: theme.utility.warning.border,
              },
            ]}
          >
            <Text
              style={[
                styles.trashBannerText,
                { color: theme.utility.warning.text },
              ]}
            >
              This note is in Trash.
            </Text>
            <Button
              label="Restore"
              size="sm"
              hierarchy="secondary-gray"
              onPress={() => restoreNoteFromTrash(note.id)}
              iconLeading={
                <RotateCcw size={13} color={theme.textSecondary} />
              }
            />
          </View>
        ) : null}

        {/* Metadata Bar Toggle & Chips */}
        <View
          style={[
            styles.metaSummaryBar,
            {
              backgroundColor: theme.bgSecondary,
              borderBottomColor: theme.borderSecondary,
            },
          ]}
        >
          <Pressable
            onPress={() => setShowMeta((v) => !v)}
            style={styles.metaToggleRow}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <FolderOpen size={14} color={theme.textTertiary} />
              <Badge
                label={folder?.name ?? 'General'}
                color={folder?.color ?? 'brand'}
                size="sm"
              />
              {note.tags.slice(0, 3).map((tag) => (
                <Badge key={tag} label={`#${tag}`} color="gray" size="sm" />
              ))}
              {note.tags.length > 3 ? (
                <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
                  +{note.tags.length - 3}
                </Text>
              ) : null}
            </View>
            <Text style={[styles.metaEditText, { color: theme.fgBrandPrimary }]}>
              {showMeta ? 'Hide' : 'Folder / Tags / Color'}
            </Text>
          </Pressable>

          {showMeta ? (
            <View style={styles.metaExpanded}>
              {/* Folders */}
              <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>
                Folder
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6 }}
              >
                {data.folders.map((f) => {
                  const active = f.id === note.folderId;
                  const util = theme.utility[f.color] ?? theme.utility.brand;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => updateNote(note.id, { folderId: f.id })}
                      style={[
                        styles.metaChip,
                        {
                          backgroundColor: active ? util.bg : theme.bgPrimary,
                          borderColor: active
                            ? util.border
                            : theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.metaChipText,
                          {
                            color: active ? util.text : theme.textSecondary,
                          },
                        ]}
                      >
                        {f.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Card Color */}
              <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>
                Card Color
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {NOTE_COLOR_OPTIONS.map((c) => {
                  const active = note.color === c.id;
                  const swatchBg = c.badgeColor
                    ? theme.utility[c.badgeColor].bg
                    : theme.bgPrimary;
                  const swatchBorder = active
                    ? theme.fgBrandPrimary
                    : c.badgeColor
                      ? theme.utility[c.badgeColor].border
                      : theme.borderPrimary;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => updateNote(note.id, { color: c.id })}
                      style={[
                        styles.colorCircle,
                        {
                          backgroundColor: swatchBg,
                          borderColor: swatchBorder,
                          borderWidth: active ? 2 : 1,
                        },
                      ]}
                    >
                      {active ? (
                        <Check size={12} color={theme.fgBrandPrimary} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Tags */}
              <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>
                Tags
              </Text>
              <View style={styles.tagWrap}>
                {note.tags.map((tag) => (
                  <Pressable
                    key={tag}
                    onPress={() => removeTagFromNote(note.id, tag)}
                    style={[
                      styles.tagPill,
                      {
                        backgroundColor: theme.utility.brand.bg,
                        borderColor: theme.utility.brand.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tagPillText,
                        { color: theme.utility.brand.text },
                      ]}
                    >
                      #{tag}
                    </Text>
                    <X size={11} color={theme.utility.brand.text} />
                  </Pressable>
                ))}
                <View style={styles.addTagBox}>
                  <TextInput
                    placeholder="Add tag..."
                    placeholderTextColor={theme.textPlaceholder}
                    value={tagDraft}
                    onChangeText={setTagDraft}
                    onSubmitEditing={handleAddTag}
                    returnKeyType="done"
                    style={[
                      styles.addTagInput,
                      {
                        backgroundColor: theme.bgPrimary,
                        borderColor: theme.borderSecondary,
                        color: theme.textPrimary,
                      },
                    ]}
                  />
                  <Pressable
                    onPress={handleAddTag}
                    style={[
                      styles.addTagBtn,
                      { backgroundColor: theme.bgBrandSolid },
                    ]}
                  >
                    <Plus size={14} color="#FFFFFF" />
                  </Pressable>
                </View>
              </View>
            </View>
          ) : null}
        </View>

        {/* Body */}
        {mode === 'write' ? (
          <View style={{ flex: 1 }}>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={styles.editorContent}
              keyboardShouldPersistTaps="handled"
            >
              <TextInput
                placeholder="Note title..."
                placeholderTextColor={theme.textPlaceholder}
                value={note.title}
                onChangeText={(t) => updateNote(note.id, { title: t })}
                style={[styles.titleInput, { color: theme.textPrimary }]}
                multiline
              />
              <TextInput
                placeholder="Write in Markdown... Use - [ ] for checklists or [[Note Title]] to link notes."
                placeholderTextColor={theme.textPlaceholder}
                value={note.content}
                onChangeText={(c) => updateNote(note.id, { content: c })}
                onSelectionChange={(e) =>
                  setSelection(e.nativeEvent.selection)
                }
                multiline
                scrollEnabled={false}
                textAlignVertical="top"
                style={[styles.bodyInput, { color: theme.textSecondary }]}
              />
            </ScrollView>

            {/* Quick Markdown Toolbar */}
            <View
              style={[
                styles.fmtBar,
                {
                  backgroundColor: theme.bgSecondary,
                  borderTopColor: theme.borderSecondary,
                },
              ]}
            >
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="always"
                contentContainerStyle={{ gap: 6, paddingHorizontal: Space.md }}
              >
                {TOOLBAR_SNIPPETS.map((tool) => (
                  <Pressable
                    key={tool.id}
                    onPress={() =>
                      insertSnippet(tool.prefix, tool.suffix, tool.lineStart)
                    }
                    style={[
                      styles.fmtChip,
                      {
                        backgroundColor: theme.bgPrimary,
                        borderColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.fmtText, { color: theme.textPrimary }]}
                    >
                      {tool.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.previewContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.previewTitle, { color: theme.textPrimary }]}>
              {note.title || 'Untitled Note'}
            </Text>

            <MarkdownPreview
              content={note.content}
              onToggleChecklist={(lineIdx) => {
                const updated = toggleMarkdownChecklistLine(
                  note.content,
                  lineIdx
                );
                updateNote(note.id, { content: updated });
              }}
              onPressWikiLink={handleWikiLink}
            />

            {/* Backlinks */}
            {backlinks.length > 0 ? (
              <View
                style={[
                  styles.backlinksBox,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <View style={styles.backlinksHeader}>
                  <Link2 size={15} color={theme.fgBrandPrimary} />
                  <Text
                    style={[
                      styles.backlinksTitle,
                      { color: theme.textPrimary },
                    ]}
                  >
                    Linked References ({backlinks.length})
                  </Text>
                </View>
                <View style={{ gap: Space.sm }}>
                  {backlinks.map((bl) => (
                    <Pressable
                      key={bl.sourceNote.id}
                      onPress={() => onSelectNote(bl.sourceNote.id)}
                      style={[
                        styles.backlinkCard,
                        {
                          backgroundColor: theme.bgPrimary,
                          borderColor: theme.borderSecondary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.backlinkSource,
                          { color: theme.fgBrandPrimary },
                        ]}
                      >
                        {bl.sourceNote.title || 'Untitled Note'}
                      </Text>
                      <Text
                        style={[
                          styles.backlinkSnippet,
                          { color: theme.textTertiary },
                        ]}
                        numberOfLines={2}
                      >
                        {bl.snippet}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
        )}

        {/* Footer Word Count */}
        {data.preferences.showWordCount ? (
          <View
            style={[
              styles.footerBar,
              {
                backgroundColor: theme.bgSecondary,
                borderTopColor: theme.borderSecondary,
              },
            ]}
          >
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              {stats.words} words · {stats.characters} chars ·{' '}
              {stats.readingMinutes} min read
            </Text>
            <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
              Auto-saved
            </Text>
          </View>
        ) : null}

        <SnapshotsModal
          visible={snapshotsOpen}
          note={note}
          onClose={() => setSnapshotsOpen(false)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function NoteEditorModal({
  visible,
  noteId,
  data,
  initialMode = 'preview',
  onSelectNote,
  onClose,
}: NoteEditorModalProps) {
  const activeNote = noteId
    ? data.notes.find((n) => n.id === noteId) ?? null
    : null;

  return (
    <Modal
      visible={visible && Boolean(activeNote)}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      {visible && activeNote ? (
        <NoteEditorBody
          key={activeNote.id}
          note={activeNote}
          data={data}
          initialMode={initialMode}
          onSelectNote={onSelectNote}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
    borderBottomWidth: 1,
    gap: Space.sm,
  },
  iconBtn: {
    padding: 6,
  },
  modeTabs: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 2,
    gap: 2,
  },
  modeTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Space.md,
    paddingVertical: 5,
    borderRadius: Radius.sm,
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  trashBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xl,
    paddingVertical: Space.sm,
    borderBottomWidth: 1,
  },
  trashBannerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  metaSummaryBar: {
    borderBottomWidth: 1,
    paddingHorizontal: Space.xl,
    paddingVertical: Space.sm,
  },
  metaToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  metaEditText: {
    fontSize: 12,
    fontWeight: '600',
  },
  metaExpanded: {
    marginTop: Space.md,
    gap: Space.sm,
    paddingBottom: Space.xs,
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  metaChip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 5,
  },
  metaChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  colorCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  addTagBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addTagInput: {
    width: 110,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 12,
  },
  addTagBtn: {
    width: 26,
    height: 26,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorContent: {
    padding: Space.xl,
    gap: Space.md,
    paddingBottom: 60,
  },
  titleInput: {
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 28,
    paddingVertical: 4,
  },
  bodyInput: {
    fontSize: 15,
    lineHeight: 23,
    minHeight: 320,
    paddingVertical: 4,
  },
  fmtBar: {
    borderTopWidth: 1,
    paddingVertical: 8,
  },
  fmtChip: {
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  fmtText: {
    fontSize: 12,
    fontWeight: '700',
  },
  previewContent: {
    padding: Space.xl,
    gap: Space.lg,
    paddingBottom: 48,
  },
  previewTitle: {
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 30,
  },
  backlinksBox: {
    marginTop: Space.lg,
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Space.lg,
    gap: Space.md,
  },
  backlinksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backlinksTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  backlinkCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 3,
  },
  backlinkSource: {
    fontSize: 13,
    fontWeight: '700',
  },
  backlinkSnippet: {
    fontSize: 12,
    lineHeight: 17,
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xl,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  tinyText: {
    fontSize: 11,
    fontWeight: '500',
  },
});
