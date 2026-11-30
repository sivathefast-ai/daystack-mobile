import {
  Calendar,
  Check,
  Copy,
  Flame,
  Plus,
  Square,
  Sun,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { CalendarDateModal } from '@/components/ui/CalendarDateModal';
import { Input } from '@/components/ui/Input';
import { confirmAction } from '@/lib/confirm';
import { formatLocalDate, getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  addTask,
  createTodoId,
  deleteTask,
  duplicateTask,
  updateTask,
} from '../storage/store';
import {
  PRIORITY_META,
  type RecurrenceKind,
  type TaskPriority,
  type TaskSubtask,
  type TodoHobbyStoreData,
  type TodoTask,
} from '../types/tracker';

interface TaskSheetModalProps {
  visible: boolean;
  data: TodoHobbyStoreData;
  editingTask: TodoTask | null;
  defaultProjectId?: string;
  defaultMyDay?: boolean;
  onClose: () => void;
}

const RECURRENCE_OPTIONS: { kind: RecurrenceKind; label: string }[] = [
  { kind: 'none', label: 'No Repeat' },
  { kind: 'daily', label: 'Daily' },
  { kind: 'weekdays', label: 'Weekdays' },
  { kind: 'weekly', label: 'Weekly' },
  { kind: 'monthly', label: 'Monthly' },
];

function TaskSheetBody({
  data,
  editingTask,
  defaultProjectId,
  defaultMyDay,
  onClose,
}: Omit<TaskSheetModalProps, 'visible'>) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();

  const [title, setTitle] = useState(editingTask?.title ?? '');
  const [notes, setNotes] = useState(editingTask?.notes ?? '');
  const [projectId, setProjectId] = useState(
    editingTask?.projectId ?? defaultProjectId ?? 'proj-inbox'
  );
  const [priority, setPriority] = useState<TaskPriority>(
    editingTask?.priority ?? 'p3'
  );
  const [dueDate, setDueDate] = useState<string>(editingTask?.dueDate ?? '');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [estMinRaw, setEstMinRaw] = useState(
    editingTask?.estimatedMinutes ? String(editingTask.estimatedMinutes) : ''
  );
  const [recurKind, setRecurKind] = useState<RecurrenceKind>(
    editingTask?.recurrence.kind ?? 'none'
  );
  const [isMyDay, setIsMyDay] = useState(
    editingTask?.isMyDay ?? Boolean(defaultMyDay)
  );
  const [isTopPriority, setIsTopPriority] = useState(
    editingTask?.isTopPriority ?? false
  );
  const [subtasks, setSubtasks] = useState<TaskSubtask[]>(
    editingTask?.subtasks.map((s) => ({ ...s })) ?? []
  );
  const [subDraft, setSubDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const addSubtaskDraft = () => {
    const t = subDraft.trim();
    if (!t) return;
    setSubtasks((prev) => [
      ...prev,
      { id: createTodoId('sub'), title: t, completed: false },
    ]);
    setSubDraft('');
  };

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Enter a task title.');
      return;
    }
    const estParsed = Number(estMinRaw);
    const estimatedMinutes =
      Number.isFinite(estParsed) && estParsed > 0
        ? Math.round(estParsed)
        : undefined;

    if (editingTask) {
      updateTask(editingTask.id, {
        title: cleanTitle,
        notes: notes.trim() || undefined,
        projectId,
        priority,
        dueDate: dueDate || undefined,
        estimatedMinutes,
        recurrence: { kind: recurKind },
        isMyDay,
        isTopPriority,
        subtasks,
      });
    } else {
      addTask({
        title: cleanTitle,
        notes: notes.trim() || undefined,
        projectId,
        priority,
        status: 'todo',
        dueDate: dueDate || undefined,
        estimatedMinutes,
        tags: [],
        subtasks,
        recurrence: { kind: recurKind },
        isMyDay,
        isTopPriority,
      });
    }
    onClose();
  };

  const handleDelete = () => {
    if (!editingTask) return;
    confirmAction(
      'Delete Task',
      `Delete "${editingTask.title}"?`,
      'Delete',
      () => {
        deleteTask(editingTask.id);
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
            {editingTask ? 'Edit Task' : 'New Task'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {editingTask ? (
              <Pressable
                onPress={() => {
                  duplicateTask(editingTask.id);
                  onClose();
                }}
                hitSlop={8}
              >
                <Copy size={18} color={theme.textTertiary} />
              </Pressable>
            ) : null}
            <Pressable onPress={onClose} hitSlop={10}>
              <X size={20} color={theme.textSecondary} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Input
            label="Task Title"
            placeholder="e.g. Finish quarterly report"
            value={title}
            onChangeText={(t) => {
              setTitle(t);
              if (error) setError(null);
            }}
            autoFocus={!editingTask}
          />

          {/* Priority */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Priority
            </Text>
            <View style={styles.rowGap}>
              {(['p1', 'p2', 'p3', 'p4'] as TaskPriority[]).map((p) => {
                const meta = PRIORITY_META[p];
                const util = theme.utility[meta.badgeColor];
                const active = priority === p;
                return (
                  <Pressable
                    key={p}
                    onPress={() => setPriority(p)}
                    style={[
                      styles.chip,
                      {
                        flex: 1,
                        justifyContent: 'center',
                        backgroundColor: active ? util.bg : theme.bgSecondary,
                        borderColor: active
                          ? util.border
                          : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? util.text : theme.textSecondary },
                      ]}
                    >
                      {meta.shortLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Project */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Project
            </Text>
            <View style={styles.wrapRow}>
              {data.projects.map((proj) => {
                const active = projectId === proj.id;
                const util = theme.utility[proj.color] ?? theme.utility.brand;
                return (
                  <Pressable
                    key={proj.id}
                    onPress={() => setProjectId(proj.id)}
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
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? util.text : theme.textSecondary },
                      ]}
                    >
                      {proj.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Due Date & Estimate */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Due Date
            </Text>
            <View style={styles.rowGap}>
              <Pressable
                onPress={() => setCalendarOpen(true)}
                style={[
                  styles.dateBtn,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                    flex: 1,
                  },
                ]}
              >
                <Calendar size={15} color={theme.fgBrandPrimary} />
                <Text
                  style={[
                    styles.dateBtnText,
                    { color: dueDate ? theme.textPrimary : theme.textTertiary },
                  ]}
                >
                  {dueDate ? formatLocalDate(dueDate) : 'No due date'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setDueDate(today)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      dueDate === today
                        ? theme.utility.brand.bg
                        : theme.bgSecondary,
                    borderColor:
                      dueDate === today
                        ? theme.utility.brand.border
                        : theme.borderSecondary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color:
                        dueDate === today
                          ? theme.utility.brand.text
                          : theme.textSecondary,
                    },
                  ]}
                >
                  Today
                </Text>
              </Pressable>
              {dueDate ? (
                <Pressable
                  onPress={() => setDueDate('')}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <X size={14} color={theme.textTertiary} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* My Day & Top Priority */}
          <View
            style={[
              styles.toggleCard,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderSecondary,
              },
            ]}
          >
            <View style={styles.switchRow}>
              <View style={styles.switchLabelWrap}>
                <Sun size={16} color={theme.utility.warning.text} />
                <Text style={[styles.switchTitle, { color: theme.textPrimary }]}>
                  Add to My Day
                </Text>
              </View>
              <Switch
                value={isMyDay}
                onValueChange={setIsMyDay}
                trackColor={{
                  false: theme.borderPrimary,
                  true: Palette.brand[600],
                }}
                thumbColor={Palette.white}
              />
            </View>
            <View
              style={[styles.divider, { backgroundColor: theme.borderSecondary }]}
            />
            <View style={styles.switchRow}>
              <View style={styles.switchLabelWrap}>
                <Flame size={16} color={theme.utility.error.text} />
                <Text style={[styles.switchTitle, { color: theme.textPrimary }]}>
                  Top Priority (MIT)
                </Text>
              </View>
              <Switch
                value={isTopPriority}
                onValueChange={setIsTopPriority}
                trackColor={{
                  false: theme.borderPrimary,
                  true: Palette.brand[600],
                }}
                thumbColor={Palette.white}
              />
            </View>
          </View>

          {/* Recurrence */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Repeat
            </Text>
            <View style={styles.wrapRow}>
              {RECURRENCE_OPTIONS.map((opt) => {
                const active = recurKind === opt.kind;
                return (
                  <Pressable
                    key={opt.kind}
                    onPress={() => setRecurKind(opt.kind)}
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
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Estimate Minutes */}
          <Input
            label="Estimated Minutes (optional)"
            keyboardType="number-pad"
            placeholder="e.g. 25"
            value={estMinRaw}
            onChangeText={setEstMinRaw}
          />

          {/* Subtasks */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Subtasks ({subtasks.length})
            </Text>
            {subtasks.map((sub) => (
              <View
                key={sub.id}
                style={[
                  styles.subRow,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Pressable
                  onPress={() =>
                    setSubtasks((prev) =>
                      prev.map((s) =>
                        s.id === sub.id
                          ? { ...s, completed: !s.completed }
                          : s
                      )
                    )
                  }
                  style={styles.subLeft}
                >
                  {sub.completed ? (
                    <View
                      style={[
                        styles.checkBox,
                        { backgroundColor: theme.bgBrandSolid },
                      ]}
                    >
                      <Check size={11} color="#FFFFFF" strokeWidth={3} />
                    </View>
                  ) : (
                    <Square size={16} color={theme.textQuaternary} />
                  )}
                  <Text
                    style={[
                      styles.subTitle,
                      {
                        color: sub.completed
                          ? theme.textQuaternary
                          : theme.textPrimary,
                        textDecorationLine: sub.completed
                          ? 'line-through'
                          : 'none',
                      },
                    ]}
                  >
                    {sub.title}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    setSubtasks((prev) => prev.filter((s) => s.id !== sub.id))
                  }
                  hitSlop={8}
                >
                  <X size={14} color={theme.textQuaternary} />
                </Pressable>
              </View>
            ))}
            <View style={styles.rowGap}>
              <TextInput
                placeholder="Add a step..."
                placeholderTextColor={theme.textPlaceholder}
                value={subDraft}
                onChangeText={setSubDraft}
                onSubmitEditing={addSubtaskDraft}
                returnKeyType="done"
                style={[
                  styles.subInput,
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
                hierarchy="secondary-gray"
                onPress={addSubtaskDraft}
                iconLeading={<Plus size={14} color={theme.textSecondary} />}
              />
            </View>
          </View>

          <Input
            label="Notes (optional)"
            placeholder="Details or context..."
            value={notes}
            onChangeText={setNotes}
            multiline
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
          {editingTask ? (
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
            label={editingTask ? 'Save Task' : 'Create Task'}
            hierarchy="primary"
            onPress={handleSave}
            style={{ flex: 1 }}
          />
        </View>
      </View>

      <CalendarDateModal
        visible={calendarOpen}
        selectedDate={dueDate || today}
        onSelect={setDueDate}
        onClose={() => setCalendarOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

export function TaskSheetModal({
  visible,
  data,
  editingTask,
  defaultProjectId,
  defaultMyDay,
  onClose,
}: TaskSheetModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {visible ? (
        <TaskSheetBody
          key={editingTask?.id ?? 'new-task'}
          data={data}
          editingTask={editingTask}
          defaultProjectId={defaultProjectId}
          defaultMyDay={defaultMyDay}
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
    alignItems: 'center',
    gap: Space.sm,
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
    paddingVertical: 7,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 10,
  },
  dateBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },
  toggleCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: 4,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  switchLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  divider: {
    height: 1,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 8,
  },
  subLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  checkBox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTitle: {
    fontSize: 13,
    flex: 1,
  },
  subInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Space.md,
    paddingVertical: 8,
    fontSize: 14,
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
