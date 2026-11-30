import {
  Calendar,
  CheckSquare,
  FolderPlus,
  LayoutGrid,
  List,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { confirmAction } from '@/lib/confirm';
import { getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  createNote,
  deleteNotePermanently,
  emptyTrashNotes,
  openOrCreateDailyNote,
  restoreNoteFromTrash,
  updateNote,
  updateNotesPreferences,
  useNotesState,
} from '../storage/store';
import {
  NOTE_COLOR_OPTIONS,
  type NoteFolder,
  type NoteItem,
  type NotesSortMode,
} from '../types/notes';
import {
  countChecklistItems,
  extractMarkdownExcerpt,
} from '../utils/markdown';
import { FolderModal } from './FolderModal';
import { NoteEditorModal } from './NoteEditorModal';

type FilterScope =
  | { kind: 'all' }
  | { kind: 'pinned' }
  | { kind: 'trash' }
  | { kind: 'folder'; folderId: string }
  | { kind: 'tag'; tag: string };

function formatUpdatedShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function NotesScreen() {
  const { theme } = useDaystackTheme();
  const { data, isHydrated } = useNotesState();

  const [filter, setFilter] = useState<FilterScope>({ kind: 'all' });
  const [search, setSearch] = useState('');
  const gridLayout = data.preferences.defaultLayout === 'grid';
  const [editorNoteId, setEditorNoteId] = useState<string | null>(null);
  const [editorInitialMode, setEditorInitialMode] = useState<'write' | 'preview'>(
    'preview'
  );
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<NoteFolder | null>(null);

  const activeNotes = useMemo(
    () => data.notes.filter((n) => !n.trashed),
    [data.notes]
  );
  const trashedNotes = useMemo(
    () => data.notes.filter((n) => n.trashed),
    [data.notes]
  );
  const pinnedCount = useMemo(
    () => activeNotes.filter((n) => n.pinned).length,
    [activeNotes]
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of activeNotes) {
      for (const t of n.tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag, count]) => ({ tag, count }));
  }, [activeNotes]);

  const folderMap = useMemo(
    () => Object.fromEntries(data.folders.map((f) => [f.id, f])),
    [data.folders]
  );

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base =
      filter.kind === 'trash'
        ? trashedNotes
        : activeNotes.filter((n) => {
            if (filter.kind === 'pinned') return n.pinned;
            if (filter.kind === 'folder') return n.folderId === filter.folderId;
            if (filter.kind === 'tag') return n.tags.includes(filter.tag);
            return true;
          });

    const searched = !q
      ? base
      : base.filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            n.tags.some((t) => t.toLowerCase().includes(q))
        );

    const sortBy = data.preferences.sortBy;
    return [...searched].sort((a, b) => {
      if (filter.kind !== 'trash' && a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }
      if (sortBy === 'title') {
        return (a.title || 'Untitled').localeCompare(b.title || 'Untitled');
      }
      if (sortBy === 'created') {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [activeNotes, trashedNotes, filter, search, data.preferences.sortBy]);

  const handleNewNote = () => {
    const targetFolderId =
      filter.kind === 'folder' ? filter.folderId : 'folder-general';
    const targetTags = filter.kind === 'tag' ? [filter.tag] : [];
    const created = createNote({
      title: '',
      content: '',
      folderId: targetFolderId,
      tags: targetTags,
      pinned: filter.kind === 'pinned',
    });
    setEditorInitialMode('write');
    setEditorNoteId(created.id);
  };

  const handleOpenDaily = () => {
    const daily = openOrCreateDailyNote(getTodayIsoDate());
    setEditorInitialMode('preview');
    setEditorNoteId(daily.id);
  };

  const cycleSort = () => {
    const order: NotesSortMode[] = ['updated', 'created', 'title'];
    const idx = order.indexOf(data.preferences.sortBy);
    const next = order[(idx + 1) % order.length];
    updateNotesPreferences({ sortBy: next });
  };

  const renderNoteCard = (note: NoteItem, compactGrid: boolean) => {
    const folder = folderMap[note.folderId];
    const colorMeta =
      NOTE_COLOR_OPTIONS.find((c) => c.id === note.color) ??
      NOTE_COLOR_OPTIONS[0];
    const util = colorMeta.badgeColor
      ? theme.utility[colorMeta.badgeColor]
      : null;
    const excerpt = extractMarkdownExcerpt(note.content, compactGrid ? 85 : 130);
    const checklist = countChecklistItems(note.content);

    return (
      <Pressable
        key={note.id}
        onPress={() => {
          setEditorInitialMode(
            data.preferences.defaultEditorMode === 'write' ? 'write' : 'preview'
          );
          setEditorNoteId(note.id);
        }}
        style={({ pressed }) => [
          compactGrid ? styles.gridCardWrap : styles.listCardWrap,
          { opacity: pressed ? 0.78 : 1 },
        ]}
      >
        <Card
          style={[
            styles.noteCard,
            util
              ? {
                  backgroundColor: util.bg,
                  borderColor: util.border,
                }
              : undefined,
          ]}
          padding="md"
        >
          <View style={styles.noteTopRow}>
            <Text
              style={[styles.noteTitle, { color: theme.textPrimary }]}
              numberOfLines={compactGrid ? 2 : 1}
            >
              {note.title || 'Untitled Note'}
            </Text>
            {!note.trashed ? (
              <Pressable
                onPress={() => updateNote(note.id, { pinned: !note.pinned })}
                hitSlop={8}
              >
                <Pin
                  size={14}
                  color={note.pinned ? theme.fgBrandPrimary : theme.textQuaternary}
                />
              </Pressable>
            ) : null}
          </View>

          <Text
            style={[styles.noteExcerpt, { color: theme.textTertiary }]}
            numberOfLines={compactGrid ? 3 : 2}
          >
            {excerpt}
          </Text>

          <View style={styles.noteMetaRow}>
            {folder ? (
              <Badge label={folder.name} color={folder.color} size="sm" />
            ) : null}
            {checklist.total > 0 ? (
              <View style={styles.checkPill}>
                <CheckSquare size={11} color={theme.textTertiary} />
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  {checklist.done}/{checklist.total}
                </Text>
              </View>
            ) : null}
            {!compactGrid &&
              note.tags.slice(0, 2).map((tag) => (
                <Text
                  key={tag}
                  style={[styles.tagInline, { color: theme.textQuaternary }]}
                >
                  #{tag}
                </Text>
              ))}
            <Text
              style={[
                styles.dateText,
                { color: theme.textQuaternary },
              ]}
            >
              {formatUpdatedShort(note.updatedAt)}
            </Text>
          </View>

          {note.trashed ? (
            <View style={styles.trashActions}>
              <Button
                label="Restore"
                size="sm"
                hierarchy="secondary-gray"
                onPress={() => restoreNoteFromTrash(note.id)}
                iconLeading={
                  <RotateCcw size={12} color={theme.textSecondary} />
                }
                style={{ flex: 1 }}
              />
              <Button
                label="Delete"
                size="sm"
                hierarchy="destructive"
                onPress={() =>
                  confirmAction(
                    'Delete Forever',
                    `Permanently delete "${note.title || 'Untitled Note'}"?`,
                    'Delete',
                    () => deleteNotePermanently(note.id)
                  )
                }
                iconLeading={
                  <Trash2 size={12} color={theme.utility.error.text} />
                }
              />
            </View>
          ) : null}
        </Card>
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgSecondary }]}
    >
      <ScreenHeader
        title="Notes"
        subtitle={`${activeNotes.length} note(s) · ${data.folders.length} folders`}
        rightSlot={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Button
              label="Daily"
              size="sm"
              hierarchy="secondary-color"
              onPress={handleOpenDaily}
              iconLeading={
                <Calendar size={13} color={theme.utility.brand.text} />
              }
            />
            <Button
              label="New"
              size="sm"
              hierarchy="primary"
              onPress={handleNewNote}
              iconLeading={<Plus size={14} color={Palette.white} />}
            />
          </View>
        }
      />

      {/* Filter Strip */}
      <View
        style={[
          styles.filterBar,
          {
            backgroundColor: theme.bgPrimary,
            borderBottomColor: theme.borderSecondary,
          },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          <Pressable
            onPress={() => setFilter({ kind: 'all' })}
            style={[
              styles.filterPill,
              {
                backgroundColor:
                  filter.kind === 'all'
                    ? theme.utility.brand.bg
                    : theme.bgSecondary,
                borderColor:
                  filter.kind === 'all'
                    ? theme.utility.brand.border
                    : theme.borderSecondary,
              },
            ]}
          >
            <Text
              style={[
                styles.filterText,
                {
                  color:
                    filter.kind === 'all'
                      ? theme.utility.brand.text
                      : theme.textSecondary,
                },
              ]}
            >
              All ({activeNotes.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setFilter({ kind: 'pinned' })}
            style={[
              styles.filterPill,
              {
                backgroundColor:
                  filter.kind === 'pinned'
                    ? theme.utility.brand.bg
                    : theme.bgSecondary,
                borderColor:
                  filter.kind === 'pinned'
                    ? theme.utility.brand.border
                    : theme.borderSecondary,
              },
            ]}
          >
            <Pin
              size={12}
              color={
                filter.kind === 'pinned'
                  ? theme.utility.brand.text
                  : theme.textTertiary
              }
            />
            <Text
              style={[
                styles.filterText,
                {
                  color:
                    filter.kind === 'pinned'
                      ? theme.utility.brand.text
                      : theme.textSecondary,
                },
              ]}
            >
              Pinned ({pinnedCount})
            </Text>
          </Pressable>

          {data.folders.map((folder) => {
            const active =
              filter.kind === 'folder' && filter.folderId === folder.id;
            const util = theme.utility[folder.color] ?? theme.utility.brand;
            const count = activeNotes.filter(
              (n) => n.folderId === folder.id
            ).length;
            return (
              <Pressable
                key={folder.id}
                onPress={() => setFilter({ kind: 'folder', folderId: folder.id })}
                onLongPress={() => {
                  setEditingFolder(folder);
                  setFolderModalOpen(true);
                }}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? util.bg : theme.bgSecondary,
                    borderColor: active ? util.border : theme.borderSecondary,
                  },
                ]}
              >
                <View style={[styles.dot, { backgroundColor: util.text }]} />
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? util.text : theme.textSecondary },
                  ]}
                >
                  {folder.name} ({count})
                </Text>
                {active ? (
                  <Pressable
                    onPress={() => {
                      setEditingFolder(folder);
                      setFolderModalOpen(true);
                    }}
                    hitSlop={6}
                  >
                    <Pencil size={11} color={util.text} />
                  </Pressable>
                ) : null}
              </Pressable>
            );
          })}

          <Pressable
            onPress={() => {
              setEditingFolder(null);
              setFolderModalOpen(true);
            }}
            style={[
              styles.filterPill,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderSecondary,
              },
            ]}
          >
            <FolderPlus size={13} color={theme.fgBrandPrimary} />
            <Text style={[styles.filterText, { color: theme.fgBrandPrimary }]}>
              Folder
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setFilter({ kind: 'trash' })}
            style={[
              styles.filterPill,
              {
                backgroundColor:
                  filter.kind === 'trash'
                    ? theme.utility.error.bg
                    : theme.bgSecondary,
                borderColor:
                  filter.kind === 'trash'
                    ? theme.utility.error.border
                    : theme.borderSecondary,
              },
            ]}
          >
            <Trash2
              size={12}
              color={
                filter.kind === 'trash'
                  ? theme.utility.error.text
                  : theme.textTertiary
              }
            />
            <Text
              style={[
                styles.filterText,
                {
                  color:
                    filter.kind === 'trash'
                      ? theme.utility.error.text
                      : theme.textSecondary,
                },
              ]}
            >
              Trash ({trashedNotes.length})
            </Text>
          </Pressable>
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Search & Layout Controls */}
        <View style={styles.controlsRow}>
          <View style={{ flex: 1 }}>
            <Input
              placeholder="Search notes or #tags..."
              value={search}
              onChangeText={setSearch}
              leadingIcon={<Search size={16} color={theme.textQuaternary} />}
            />
          </View>
          <Pressable
            onPress={cycleSort}
            style={[
              styles.toolBtn,
              {
                backgroundColor: theme.bgPrimary,
                borderColor: theme.borderSecondary,
              },
            ]}
          >
            <Text style={[styles.toolBtnText, { color: theme.textSecondary }]}>
              {data.preferences.sortBy === 'updated'
                ? 'Recent'
                : data.preferences.sortBy === 'created'
                  ? 'Created'
                  : 'A-Z'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              updateNotesPreferences({
                defaultLayout: gridLayout ? 'three-pane' : 'grid',
              });
            }}
            style={[
              styles.iconToolBtn,
              {
                backgroundColor: theme.bgPrimary,
                borderColor: theme.borderSecondary,
              },
            ]}
            accessibilityLabel="Toggle grid layout"
          >
            {gridLayout ? (
              <List size={17} color={theme.fgBrandPrimary} />
            ) : (
              <LayoutGrid size={17} color={theme.textSecondary} />
            )}
          </Pressable>
        </View>

        {/* Tag Pills Row */}
        {allTags.length > 0 && filter.kind !== 'trash' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            {allTags.map(({ tag, count }) => {
              const active = filter.kind === 'tag' && filter.tag === tag;
              return (
                <Pressable
                  key={tag}
                  onPress={() =>
                    setFilter(
                      active ? { kind: 'all' } : { kind: 'tag', tag }
                    )
                  }
                  style={[
                    styles.tagChip,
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
                    style={[
                      styles.tagChipText,
                      {
                        color: active
                          ? theme.utility.brand.text
                          : theme.textTertiary,
                      },
                    ]}
                  >
                    #{tag} ({count})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Empty Trash Bar */}
        {filter.kind === 'trash' && trashedNotes.length > 0 ? (
          <View style={styles.trashHeaderRow}>
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              {trashedNotes.length} trashed note(s)
            </Text>
            <Button
              label="Empty Trash"
              size="sm"
              hierarchy="destructive"
              onPress={() =>
                confirmAction(
                  'Empty Trash',
                  `Permanently delete all ${trashedNotes.length} trashed note(s)?`,
                  'Empty Trash',
                  emptyTrashNotes
                )
              }
            />
          </View>
        ) : null}

        {/* Notes List / Grid */}
        {!isHydrated ? (
          <View style={{ gap: Space.md }}>
            <View
              style={[
                styles.skeleton,
                {
                  backgroundColor: theme.bgPrimary,
                  borderColor: theme.borderSecondary,
                },
              ]}
            />
            <View
              style={[
                styles.skeleton,
                {
                  backgroundColor: theme.bgPrimary,
                  borderColor: theme.borderSecondary,
                },
              ]}
            />
          </View>
        ) : filteredNotes.length === 0 ? (
          <Card style={styles.emptyCard} padding="lg">
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              {filter.kind === 'trash' ? 'Trash is empty' : 'No matching notes'}
            </Text>
            <Text style={[styles.emptyDesc, { color: theme.textTertiary }]}>
              {filter.kind === 'trash'
                ? 'Deleted notes appear here so you can restore them anytime.'
                : 'Create a quick note, daily journal, or checklist with Markdown & [[wiki-links]].'}
            </Text>
            {filter.kind !== 'trash' ? (
              <Button
                label="Create Note"
                hierarchy="primary"
                size="sm"
                onPress={handleNewNote}
                iconLeading={<Plus size={14} color={Palette.white} />}
              />
            ) : null}
          </Card>
        ) : (
          <View style={gridLayout ? styles.gridWrap : styles.listWrap}>
            {filteredNotes.map((note) => renderNoteCard(note, gridLayout))}
          </View>
        )}
      </ScrollView>

      {/* Floating Quick Add FAB */}
      <Pressable
        onPress={handleNewNote}
        accessibilityLabel="New Note"
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: Palette.brand[600],
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Plus size={24} color={Palette.white} />
      </Pressable>

      <NoteEditorModal
        visible={Boolean(editorNoteId)}
        noteId={editorNoteId}
        data={data}
        initialMode={editorInitialMode}
        onSelectNote={(id) => {
          setEditorInitialMode('preview');
          setEditorNoteId(id);
        }}
        onClose={() => setEditorNoteId(null)}
      />

      <FolderModal
        visible={folderModalOpen}
        editingFolder={editingFolder}
        onSaved={(fid) => setFilter({ kind: 'folder', folderId: fid })}
        onDeleted={() => setFilter({ kind: 'all' })}
        onClose={() => {
          setFolderModalOpen(false);
          setEditingFolder(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  filterBar: {
    borderBottomWidth: 1,
    paddingVertical: Space.sm,
  },
  filterScroll: {
    alignItems: 'center',
    paddingHorizontal: Space.xl,
    gap: Space.xs,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    padding: Space.xl,
    gap: Space.md,
    paddingBottom: 96,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  toolBtn: {
    height: 42,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  iconToolBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagChip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 5,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  trashHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listWrap: {
    gap: Space.md,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.md,
  },
  listCardWrap: {
    width: '100%',
  },
  gridCardWrap: {
    width: '48%',
  },
  noteCard: {
    gap: 8,
  },
  noteTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  noteTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  noteExcerpt: {
    fontSize: 13,
    lineHeight: 18,
  },
  noteMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  checkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  tagInline: {
    fontSize: 11,
    fontWeight: '500',
  },
  dateText: {
    fontSize: 11,
    marginLeft: 'auto',
  },
  tinyText: {
    fontSize: 11,
    fontWeight: '500',
  },
  trashActions: {
    flexDirection: 'row',
    gap: Space.sm,
    marginTop: 4,
  },
  emptyCard: {
    alignItems: 'flex-start',
    gap: Space.md,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  skeleton: {
    height: 110,
    borderRadius: Radius.xl,
    borderWidth: 1,
  },
  fab: {
    position: 'absolute',
    right: Space.xl,
    bottom: Space.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
