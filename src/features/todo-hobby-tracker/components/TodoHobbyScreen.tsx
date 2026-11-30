import {
  CheckSquare,
  Compass,
  Flame,
  Plus,
  Sun,
  Timer,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import { useTodoHobbyState } from '../storage/store';
import type {
  HobbyProfile,
  LifeGoalItem,
  LifeGoalKind,
  TodoTask,
} from '../types/tracker';
import { FocusTimerSection } from './FocusTimerSection';
import { GoalsBucketSection } from './GoalsBucketSection';
import { HobbiesSection } from './HobbiesSection';
import { HobbyModal } from './HobbyModal';
import { LifeGoalModal } from './LifeGoalModal';
import { LogHobbyModal } from './LogHobbyModal';
import { MyDaySection } from './MyDaySection';
import { TaskSheetModal } from './TaskSheetModal';
import { TasksSection } from './TasksSection';

export type TodoSection = 'myday' | 'tasks' | 'hobbies' | 'goals' | 'focus';

const SECTIONS: {
  id: TodoSection;
  label: string;
  icon: typeof Sun;
}[] = [
  { id: 'myday', label: 'My Day', icon: Sun },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'hobbies', label: 'Hobbies', icon: Flame },
  { id: 'goals', label: 'Goals', icon: Compass },
  { id: 'focus', label: 'Focus', icon: Timer },
];

export function TodoHobbyScreen() {
  const { theme } = useDaystackTheme();
  const { data, isHydrated } = useTodoHobbyState();

  const [section, setSection] = useState<TodoSection>('myday');
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TodoTask | null>(null);
  const [taskDefaults, setTaskDefaults] = useState<{
    projectId?: string;
    myDay?: boolean;
  }>({});

  const [hobbyModalOpen, setHobbyModalOpen] = useState(false);
  const [editingHobby, setEditingHobby] = useState<HobbyProfile | null>(null);
  const [loggingHobby, setLoggingHobby] = useState<HobbyProfile | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<LifeGoalItem | null>(null);
  const [defaultGoalKind, setDefaultGoalKind] =
    useState<LifeGoalKind>('bucket_list');

  const openNewTask = (opts?: { projectId?: string; myDay?: boolean }) => {
    setEditingTask(null);
    setTaskDefaults(opts ?? { myDay: section === 'myday' });
    setTaskModalOpen(true);
  };

  const openEditTask = (task: TodoTask) => {
    setEditingTask(task);
    setTaskDefaults({});
    setTaskModalOpen(true);
  };

  const openNewHobby = () => {
    setEditingHobby(null);
    setHobbyModalOpen(true);
  };

  const openEditHobby = (hobby: HobbyProfile) => {
    setEditingHobby(hobby);
    setHobbyModalOpen(true);
  };

  const openNewGoal = (kind: LifeGoalKind = 'bucket_list') => {
    setEditingGoal(null);
    setDefaultGoalKind(kind);
    setGoalModalOpen(true);
  };

  const openEditGoal = (goal: LifeGoalItem) => {
    setEditingGoal(goal);
    setDefaultGoalKind(goal.kind);
    setGoalModalOpen(true);
  };

  const openCount = data.tasks.filter((t) => t.status !== 'done').length;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgSecondary }]}
    >
      <ScreenHeader
        title="To-Do & Hobbies"
        subtitle={`${openCount} open task(s) · ${data.hobbies.length} hobbies · ${(data.lifeGoals ?? []).length} goals`}
      />

      {/* Section Switcher */}
      <View
        style={[
          styles.navBar,
          {
            backgroundColor: theme.bgPrimary,
            borderBottomColor: theme.borderSecondary,
          },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.navScroll}
        >
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <Pressable
                key={s.id}
                onPress={() => setSection(s.id)}
                style={[
                  styles.sectionTab,
                  {
                    backgroundColor: active
                      ? theme.utility.brand.bg
                      : 'transparent',
                    borderColor: active
                      ? theme.utility.brand.border
                      : 'transparent',
                  },
                ]}
              >
                <Icon
                  size={15}
                  color={
                    active ? theme.utility.brand.text : theme.textQuaternary
                  }
                />
                <Text
                  style={[
                    styles.sectionTabText,
                    {
                      color: active
                        ? theme.utility.brand.text
                        : theme.textSecondary,
                    },
                  ]}
                >
                  {s.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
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
        ) : section === 'myday' ? (
          <MyDaySection
            data={data}
            onAddTask={openNewTask}
            onEditTask={openEditTask}
            onLogHobby={(h) => setLoggingHobby(h)}
            onGoToFocus={() => setSection('focus')}
            onGoToTasks={() => setSection('tasks')}
          />
        ) : section === 'tasks' ? (
          <TasksSection
            data={data}
            onAddTask={openNewTask}
            onEditTask={openEditTask}
          />
        ) : section === 'hobbies' ? (
          <HobbiesSection
            data={data}
            onAddHobby={openNewHobby}
            onEditHobby={openEditHobby}
            onLogHobby={(h) => setLoggingHobby(h)}
          />
        ) : section === 'goals' ? (
          <GoalsBucketSection
            data={data}
            onAddGoal={(kind) => openNewGoal(kind)}
            onEditGoal={openEditGoal}
          />
        ) : (
          <FocusTimerSection data={data} />
        )}
      </ScrollView>

      {/* Floating Quick Add FAB */}
      {section !== 'focus' ? (
        <Pressable
          onPress={() =>
            section === 'hobbies'
              ? openNewHobby()
              : section === 'goals'
                ? openNewGoal()
                : openNewTask()
          }
          accessibilityLabel={
            section === 'hobbies'
              ? 'New Hobby'
              : section === 'goals'
                ? 'New Goal'
                : 'New Task'
          }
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
      ) : null}

      <TaskSheetModal
        visible={taskModalOpen}
        data={data}
        editingTask={editingTask}
        defaultProjectId={taskDefaults.projectId}
        defaultMyDay={taskDefaults.myDay}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
      />

      <HobbyModal
        visible={hobbyModalOpen}
        editingHobby={editingHobby}
        onClose={() => {
          setHobbyModalOpen(false);
          setEditingHobby(null);
        }}
      />

      <LogHobbyModal
        visible={Boolean(loggingHobby)}
        hobby={loggingHobby}
        onClose={() => setLoggingHobby(null)}
      />

      <LifeGoalModal
        visible={goalModalOpen}
        editingGoal={editingGoal}
        defaultKind={defaultGoalKind}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingGoal(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  navBar: {
    borderBottomWidth: 1,
    paddingVertical: Space.md,
  },
  navScroll: {
    alignItems: 'center',
    paddingHorizontal: Space.xl,
    gap: Space.sm,
  },
  sectionTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 7,
  },
  sectionTabText: {
    fontSize: 13,
    fontWeight: '600',
  },
  content: {
    padding: Space.xl,
    paddingBottom: 96,
  },
  skeleton: {
    height: 120,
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
