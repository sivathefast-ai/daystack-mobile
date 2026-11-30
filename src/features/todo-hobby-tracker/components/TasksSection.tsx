import { FolderPlus, Plus, Search, Trash2, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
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
import { COLOR_OPTIONS } from '@/features/expense-tracker/types/finance';
import { confirmAction } from '@/lib/confirm';
import { getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space, type BadgeColor } from '@/theme/tokens';
import {
  addTaskProject,
  deleteTaskProject,
  toggleTaskCompleted,
} from '../storage/store';
import {
  PRIORITY_META,
  type TodoHobbyStoreData,
  type TodoTask,
} from '../types/tracker';
import { TaskRow } from './TaskRow';

type TaskFilter =
  | { kind: 'open' }
  | { kind: 'myday' }
  | { kind: 'mit' }
  | { kind: 'done' }
  | { kind: 'project'; projectId: string };

interface TasksSectionProps {
  data: TodoHobbyStoreData;
  onAddTask: (opts?: { projectId?: string; myDay?: boolean }) => void;
  onEditTask: (task: TodoTask) => void;
}

export function TasksSection({
  data,
  onAddTask,
  onEditTask,
}: TasksSectionProps) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();
  const [filter, setFilter] = useState<TaskFilter>({ kind: 'open' });
  const [search, setSearch] = useState('');
  const [projectModal, setProjectModal] = useState(false);
  const [projName, setProjName] = useState('');
  const [projColor, setProjColor] = useState<BadgeColor>('brand');

  const projectMap = useMemo(
    () => Object.fromEntries(data.projects.map((p) => [p.id, p])),
    [data.projects]
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.tasks
      .filter((t) => {
        if (filter.kind === 'open' && t.status === 'done') return false;
        if (filter.kind === 'myday' && (!t.isMyDay || t.status === 'done'))
          return false;
        if (filter.kind === 'mit' && (!t.isTopPriority || t.status === 'done'))
          return false;
        if (filter.kind === 'done' && t.status !== 'done') return false;
        if (filter.kind === 'project') {
          if (t.projectId !== filter.projectId) return false;
          if (!data.preferences.showCompletedTasks && t.status === 'done')
            return false;
        }
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          (t.notes ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.status !== b.status) {
          if (a.status === 'done') return 1;
          if (b.status === 'done') return -1;
        }
        return (
          PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order ||
          (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')
        );
      });
  }, [data.tasks, data.preferences.showCompletedTasks, filter, search]);

  const createProject = () => {
    const clean = projName.trim();
    if (!clean) return;
    const created = addTaskProject({
      name: clean,
      color: projColor,
      icon: 'folder',
    });
    setProjName('');
    setProjectModal(false);
    setFilter({ kind: 'project', projectId: created.id });
  };

  return (
    <View style={styles.root}>
      {/* Search + Add */}
      <Card style={styles.filterCard}>
        <Input
          placeholder="Search tasks..."
          value={search}
          onChangeText={setSearch}
          leadingIcon={<Search size={16} color={theme.textQuaternary} />}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {(
            [
              { id: 'open', label: 'Open' },
              { id: 'myday', label: 'My Day' },
              { id: 'mit', label: 'Top Priority' },
              { id: 'done', label: 'Completed' },
            ] as const
          ).map((f) => {
            const active = filter.kind === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setFilter({ kind: f.id })}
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
                  {f.label}
                </Text>
              </Pressable>
            );
          })}

          {data.projects.map((proj) => {
            const active =
              filter.kind === 'project' && filter.projectId === proj.id;
            const util = theme.utility[proj.color] ?? theme.utility.brand;
            return (
              <Pressable
                key={proj.id}
                onPress={() =>
                  setFilter({ kind: 'project', projectId: proj.id })
                }
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? util.bg : theme.bgSecondary,
                    borderColor: active ? util.border : theme.borderSecondary,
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
                {active && !proj.isSystem ? (
                  <Pressable
                    onPress={() =>
                      confirmAction(
                        'Delete Project',
                        `Delete "${proj.name}"? Its tasks move to Inbox.`,
                        'Delete',
                        () => {
                          deleteTaskProject(proj.id);
                          setFilter({ kind: 'open' });
                        }
                      )
                    }
                    hitSlop={6}
                  >
                    <Trash2 size={12} color={util.text} />
                  </Pressable>
                ) : null}
              </Pressable>
            );
          })}

          <Pressable
            onPress={() => setProjectModal(true)}
            style={[
              styles.chip,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderSecondary,
              },
            ]}
          >
            <FolderPlus size={13} color={theme.fgBrandPrimary} />
            <Text style={[styles.chipText, { color: theme.fgBrandPrimary }]}>
              Project
            </Text>
          </Pressable>
        </ScrollView>

        <View style={styles.summaryRow}>
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            {filteredTasks.length} task(s)
          </Text>
          <Button
            label="New Task"
            size="sm"
            hierarchy="primary"
            onPress={() =>
              onAddTask({
                projectId:
                  filter.kind === 'project' ? filter.projectId : undefined,
                myDay: filter.kind === 'myday',
              })
            }
            iconLeading={<Plus size={14} color={Palette.white} />}
          />
        </View>
      </Card>

      {filteredTasks.length === 0 ? (
        <Card style={styles.emptyCard} padding="lg">
          <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
            No tasks here
          </Text>
          <Text style={[styles.emptyDesc, { color: theme.textTertiary }]}>
            Tap New Task to capture an action item, set priorities, and track subtasks.
          </Text>
        </Card>
      ) : (
        <View style={{ gap: Space.sm }}>
          {filteredTasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              project={projectMap[task.projectId]}
              todayIso={today}
              onToggleComplete={() => toggleTaskCompleted(task.id, today)}
              onPress={() => onEditTask(task)}
            />
          ))}
        </View>
      )}

      {/* New Project Modal */}
      <Modal
        visible={projectModal}
        transparent
        animationType="slide"
        onRequestClose={() => setProjectModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setProjectModal(false)}
          />
          <Card style={styles.modalBox} padding="lg">
            <View style={styles.summaryRow}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                New Project
              </Text>
              <Pressable onPress={() => setProjectModal(false)}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Input
              label="Project Name"
              placeholder="e.g. Side Hustle, Home"
              value={projName}
              onChangeText={setProjName}
              autoFocus
            />
            <View style={styles.wrapRow}>
              {COLOR_OPTIONS.slice(0, 8).map((opt) => {
                const util = theme.utility[opt.color];
                const active = projColor === opt.color;
                return (
                  <Pressable
                    key={opt.color}
                    onPress={() => setProjColor(opt.color)}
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
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Button label="Create Project" onPress={createProject} />
          </Card>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.lg,
  },
  filterCard: {
    gap: Space.md,
  },
  chipRow: {
    gap: Space.xs,
    alignItems: 'center',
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
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tinyText: {
    fontSize: 12,
  },
  emptyCard: {
    gap: Space.sm,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'center',
    padding: Space.xl,
  },
  modalBox: {
    gap: Space.lg,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
});
