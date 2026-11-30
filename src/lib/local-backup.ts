import {
  exportFinanceBackupJson,
  getFinanceRootStateSnapshot,
  importFinanceBackupPayload,
} from '@/features/expense-tracker/storage/store';
import type { FinanceRootState } from '@/features/expense-tracker/types/finance';
import {
  exportNotesBackupJson,
  getNotesStoreSnapshotData,
  importNotesBackupPayload,
} from '@/features/notes-knowledge-base/storage/store';
import type { NotesStoreData } from '@/features/notes-knowledge-base/types/notes';
import {
  exportTodoBackupJson,
  getTodoStoreSnapshotData,
  importTodoBackupPayload,
} from '@/features/todo-hobby-tracker/storage/store';
import type { TodoHobbyStoreData } from '@/features/todo-hobby-tracker/types/tracker';
import {
  exportFitnessBackupJson,
  getFitnessStoreSnapshotData,
  importFitnessBackupPayload,
} from '@/features/fitness-tracker/storage/store';
import type { FitnessStoreData } from '@/features/fitness-tracker/types/fitness';
import { getTodayIsoDate } from './format';

export type BackupScope = 'all' | 'finance' | 'notes' | 'todo' | 'fitness';

function summarizeFinance(root: FinanceRootState): string {
  const txCount = root.profiles.reduce(
    (sum, p) => sum + (root.dataByProfile[p.id]?.transactions.length ?? 0),
    0
  );
  const accCount = root.profiles.reduce(
    (sum, p) => sum + (root.dataByProfile[p.id]?.accounts.length ?? 0),
    0
  );
  return `${root.profiles.length} profile(s), ${accCount} account(s), ${txCount} tx(s)`;
}

function summarizeNotes(notes: NotesStoreData): string {
  return `${notes.notes.length} note(s), ${notes.folders.length} folder(s)`;
}

function summarizeTodo(todo: TodoHobbyStoreData): string {
  return `${todo.tasks.length} task(s), ${todo.hobbies.length} hobby(ies)`;
}

function summarizeFitness(fit: FitnessStoreData): string {
  return `${fit.workouts.length} workout(s), ${fit.routines.length} routine(s)`;
}

export function buildLocalBackupExport(scope: BackupScope): {
  fileName: string;
  json: string;
  summary: string;
  kbSize: string;
} {
  const date = getTodayIsoDate();
  let json = '';
  let fileName = `daystack-backup-${date}.json`;
  let summary = '';

  if (scope === 'finance') {
    const fin = getFinanceRootStateSnapshot();
    json = exportFinanceBackupJson();
    fileName = `daystack-finance-${date}.json`;
    summary = `Expense Tracker: ${summarizeFinance(fin)}`;
  } else if (scope === 'notes') {
    const notes = getNotesStoreSnapshotData();
    json = exportNotesBackupJson();
    fileName = `daystack-notes-${date}.json`;
    summary = `Notes: ${summarizeNotes(notes)}`;
  } else if (scope === 'todo') {
    const todo = getTodoStoreSnapshotData();
    json = exportTodoBackupJson();
    fileName = `daystack-todo-${date}.json`;
    summary = `To-Do & Hobbies: ${summarizeTodo(todo)}`;
  } else if (scope === 'fitness') {
    const fit = getFitnessStoreSnapshotData();
    json = exportFitnessBackupJson();
    fileName = `daystack-fitness-${date}.json`;
    summary = `Fitness: ${summarizeFitness(fit)}`;
  } else {
    const fin = getFinanceRootStateSnapshot();
    const notes = getNotesStoreSnapshotData();
    const todo = getTodoStoreSnapshotData();
    const fit = getFitnessStoreSnapshotData();
    json = JSON.stringify(
      {
        app: 'utility-hub/daystack-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        modules: {
          finance: fin,
          notes,
          todo,
          fitness: fit,
        },
      },
      null,
      2
    );
    fileName = `daystack-full-backup-${date}.json`;
    summary = `All Modules (${fin.profiles.length} finance, ${notes.notes.length} notes, ${todo.tasks.length} tasks, ${fit.workouts.length} workouts)`;
  }

  const kb = Math.max(0.1, Math.round((json.length / 1024) * 10) / 10);
  return {
    fileName,
    json,
    summary,
    kbSize: `${kb} KB`,
  };
}

export type BackupInspectResult =
  | {
      ok: true;
      detectedLabel: string;
      details: string;
      targets: BackupScope[];
    }
  | {
      ok: false;
      error: string;
    };

function isFinanceCandidate(obj: Record<string, unknown>): boolean {
  const stateCandidate =
    obj.state && typeof obj.state === 'object'
      ? (obj.state as Record<string, unknown>)
      : obj;
  return (
    Array.isArray(stateCandidate.profiles) &&
    Boolean(stateCandidate.dataByProfile) &&
    typeof stateCandidate.dataByProfile === 'object'
  );
}

function isNotesCandidate(obj: Record<string, unknown>): boolean {
  return Array.isArray(obj.notes) && Array.isArray(obj.folders);
}

function isTodoCandidate(obj: Record<string, unknown>): boolean {
  return (
    Array.isArray(obj.tasks) &&
    (Array.isArray(obj.hobbies) || Array.isArray(obj.projects))
  );
}

function isFitnessCandidate(obj: Record<string, unknown>): boolean {
  return (
    Array.isArray(obj.workouts) &&
    (Array.isArray(obj.routines) || Array.isArray(obj.exercises))
  );
}

export function inspectLocalBackupJson(rawText: string): BackupInspectResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a JSON backup first.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup must be a JSON object.' };
  }

  const rec = parsed as Record<string, unknown>;

  // 1. Unified Daystack multi-module bundle
  if (rec.modules && typeof rec.modules === 'object') {
    const mods = rec.modules as Record<string, unknown>;
    const targets: BackupScope[] = [];
    const parts: string[] = [];

    if (
      mods.finance &&
      typeof mods.finance === 'object' &&
      isFinanceCandidate(mods.finance as Record<string, unknown>)
    ) {
      targets.push('finance');
      parts.push(
        `Finance: ${summarizeFinance(mods.finance as FinanceRootState)}`
      );
    }
    if (
      mods.notes &&
      typeof mods.notes === 'object' &&
      isNotesCandidate(mods.notes as Record<string, unknown>)
    ) {
      targets.push('notes');
      parts.push(`Notes: ${summarizeNotes(mods.notes as NotesStoreData)}`);
    }
    if (
      mods.todo &&
      typeof mods.todo === 'object' &&
      isTodoCandidate(mods.todo as Record<string, unknown>)
    ) {
      targets.push('todo');
      parts.push(`To-Do: ${summarizeTodo(mods.todo as TodoHobbyStoreData)}`);
    }
    if (
      mods.fitness &&
      typeof mods.fitness === 'object' &&
      isFitnessCandidate(mods.fitness as Record<string, unknown>)
    ) {
      targets.push('fitness');
      parts.push(
        `Fitness: ${summarizeFitness(mods.fitness as FitnessStoreData)}`
      );
    }

    if (targets.length > 0) {
      return {
        ok: true,
        detectedLabel: 'Full Daystack Backup',
        details: parts.join(' · '),
        targets,
      };
    }
  }

  // 2. Single-module Desktop/Mobile backups
  if (isFinanceCandidate(rec)) {
    const stateObj = (
      rec.state && typeof rec.state === 'object' ? rec.state : rec
    ) as FinanceRootState;
    return {
      ok: true,
      detectedLabel: 'Expense Tracker Backup',
      details: summarizeFinance(stateObj),
      targets: ['finance'],
    };
  }

  if (isNotesCandidate(rec)) {
    return {
      ok: true,
      detectedLabel: 'Notes & KB Backup',
      details: summarizeNotes(rec as unknown as NotesStoreData),
      targets: ['notes'],
    };
  }

  if (isTodoCandidate(rec)) {
    return {
      ok: true,
      detectedLabel: 'To-Do & Hobbies Backup',
      details: summarizeTodo(rec as unknown as TodoHobbyStoreData),
      targets: ['todo'],
    };
  }

  if (isFitnessCandidate(rec)) {
    return {
      ok: true,
      detectedLabel: 'Fitness & Workouts Backup',
      details: summarizeFitness(rec as unknown as FitnessStoreData),
      targets: ['fitness'],
    };
  }

  return {
    ok: false,
    error:
      'Unrecognized backup format. Expected a Daystack Full, Finance, Notes, To-Do, or Fitness JSON export.',
  };
}

export function applyLocalBackupJson(
  rawText: string
): { ok: true; message: string } | { ok: false; error: string } {
  const inspection = inspectLocalBackupJson(rawText);
  if (!inspection.ok) return inspection;

  const parsed = JSON.parse(rawText.trim()) as Record<string, unknown>;
  const importedLabels: string[] = [];

  if (parsed.modules && typeof parsed.modules === 'object') {
    const mods = parsed.modules as Record<string, unknown>;
    if (mods.finance) {
      const res = importFinanceBackupPayload(mods.finance);
      if (res.ok) importedLabels.push(`Finance (${res.profileCount} profiles)`);
    }
    if (mods.notes) {
      const res = importNotesBackupPayload(mods.notes);
      if (res.ok) importedLabels.push(`Notes (${res.noteCount} notes)`);
    }
    if (mods.todo) {
      const res = importTodoBackupPayload(mods.todo);
      if (res.ok) importedLabels.push(`To-Do (${res.taskCount} tasks)`);
    }
    if (mods.fitness) {
      const res = importFitnessBackupPayload(mods.fitness);
      if (res.ok) importedLabels.push(`Fitness (${res.workoutCount} workouts)`);
    }
  } else if (isFinanceCandidate(parsed)) {
    const res = importFinanceBackupPayload(parsed);
    if (!res.ok) return res;
    importedLabels.push(`Expense Tracker (${res.profileCount} profiles)`);
  } else if (isNotesCandidate(parsed)) {
    const res = importNotesBackupPayload(parsed);
    if (!res.ok) return res;
    importedLabels.push(`Notes (${res.noteCount} notes)`);
  } else if (isTodoCandidate(parsed)) {
    const res = importTodoBackupPayload(parsed);
    if (!res.ok) return res;
    importedLabels.push(`To-Do & Hobbies (${res.taskCount} tasks)`);
  } else if (isFitnessCandidate(parsed)) {
    const res = importFitnessBackupPayload(parsed);
    if (!res.ok) return res;
    importedLabels.push(`Fitness (${res.workoutCount} workouts)`);
  }

  if (importedLabels.length === 0) {
    return { ok: false, error: 'Nothing could be imported from this JSON.' };
  }

  return {
    ok: true,
    message: `Imported ${importedLabels.join(', ')}.`,
  };
}
