import type { BadgeColor } from '@/theme/tokens';

export type NoteColorAccent =
  | 'default'
  | 'brand'
  | 'blue'
  | 'indigo'
  | 'success'
  | 'warning'
  | 'pink';

export type NotesLayoutMode = 'three-pane' | 'grid' | 'graph';
export type EditorViewMode = 'write' | 'split' | 'preview';
export type NotesFilterView = 'all' | 'pinned' | 'trash' | 'folder' | 'tag';
export type NotesSortMode = 'updated' | 'created' | 'title';

export interface NoteFolder {
  id: string;
  name: string;
  color: BadgeColor;
  parentId?: string | null;
  isSystem?: boolean;
  createdAt: string;
}

export interface NoteAttachment {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: string;
}

export interface NoteSnapshot {
  id: string;
  title: string;
  content: string;
  savedAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  folderId: string;
  tags: string[];
  color: NoteColorAccent;
  pinned: boolean;
  trashed: boolean;
  trashedAt?: string;
  attachments: NoteAttachment[];
  snapshots?: NoteSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export interface NotesPreferences {
  defaultLayout: NotesLayoutMode;
  defaultEditorMode: EditorViewMode;
  sortBy: NotesSortMode;
  showWordCount: boolean;
}

export interface NotesStoreData {
  version: number;
  folders: NoteFolder[];
  notes: NoteItem[];
  preferences: NotesPreferences;
}

export const DEFAULT_NOTES_PREFERENCES: NotesPreferences = {
  defaultLayout: 'three-pane',
  defaultEditorMode: 'preview',
  sortBy: 'updated',
  showWordCount: true,
};

export const NOTE_COLOR_OPTIONS: {
  id: NoteColorAccent;
  label: string;
  badgeColor: BadgeColor | null;
}[] = [
  { id: 'default', label: 'Default', badgeColor: null },
  { id: 'brand', label: 'Lavender', badgeColor: 'brand' },
  { id: 'blue', label: 'Sky', badgeColor: 'blue' },
  { id: 'indigo', label: 'Indigo', badgeColor: 'indigo' },
  { id: 'success', label: 'Sage', badgeColor: 'success' },
  { id: 'warning', label: 'Amber', badgeColor: 'warning' },
  { id: 'pink', label: 'Rose', badgeColor: 'pink' },
];
