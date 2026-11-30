import {
  Activity,
  Dumbbell,
  ListChecks,
  Play,
  Plus,
  Search,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import {
  startEmptyWorkout,
  useFitnessState,
} from '../storage/store';
import type { WorkoutRoutine, WorkoutSession } from '../types/fitness';
import { ActiveWorkoutModal } from './ActiveWorkoutModal';
import { BodyToolsSection } from './BodyToolsSection';
import { ExercisesSection } from './ExercisesSection';
import { RoutineModal } from './RoutineModal';
import { RoutinesSection } from './RoutinesSection';
import { TrainSection } from './TrainSection';
import { WorkoutDetailModal } from './WorkoutDetailModal';

export type FitnessSectionTab = 'train' | 'routines' | 'exercises' | 'tools';

const TABS: {
  id: FitnessSectionTab;
  label: string;
  icon: typeof Dumbbell;
}[] = [
  { id: 'train', label: 'Train', icon: Dumbbell },
  { id: 'routines', label: 'Routines', icon: ListChecks },
  { id: 'exercises', label: 'Exercises', icon: Search },
  { id: 'tools', label: 'Body & Tools', icon: Activity },
];

export function FitnessScreen() {
  const { theme } = useDaystackTheme();
  const { data, isHydrated } = useFitnessState();

  const [tab, setTab] = useState<FitnessSectionTab>('train');
  const [activeModalOpen, setActiveModalOpen] = useState(false);
  const [routineModalOpen, setRoutineModalOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<WorkoutRoutine | null>(
    null
  );
  const [selectedWorkout, setSelectedWorkout] =
    useState<WorkoutSession | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgSecondary }]}
    >
      <ScreenHeader
        title="Fitness & Workouts"
        subtitle={`${data.workouts.length} workout(s) · ${data.routines.length} routines`}
      />

      {/* Section Bar */}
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
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setTab(t.id)}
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
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {toastMsg ? (
        <Pressable
          onPress={() => setToastMsg(null)}
          style={[
            styles.toastBar,
            {
              backgroundColor: theme.utility.success.bg,
              borderBottomColor: theme.utility.success.border,
            },
          ]}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: '600',
              color: theme.utility.success.text,
            }}
          >
            {toastMsg}
          </Text>
        </Pressable>
      ) : null}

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
        ) : tab === 'train' ? (
          <TrainSection
            data={data}
            onOpenActiveWorkout={() => setActiveModalOpen(true)}
            onSelectWorkout={(wo) => setSelectedWorkout(wo)}
          />
        ) : tab === 'routines' ? (
          <RoutinesSection
            data={data}
            onAddRoutine={() => {
              setEditingRoutine(null);
              setRoutineModalOpen(true);
            }}
            onEditRoutine={(r) => {
              setEditingRoutine(r);
              setRoutineModalOpen(true);
            }}
            onWorkoutStarted={() => setActiveModalOpen(true)}
          />
        ) : tab === 'exercises' ? (
          <ExercisesSection data={data} />
        ) : (
          <BodyToolsSection data={data} />
        )}
      </ScrollView>

      {/* Floating Start / Resume Workout FAB */}
      <Pressable
        onPress={() => {
          if (!data.activeWorkout) startEmptyWorkout();
          setActiveModalOpen(true);
        }}
        accessibilityLabel={
          data.activeWorkout ? 'Resume Workout' : 'Start Quick Workout'
        }
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: data.activeWorkout
              ? theme.bgSuccessSolid
              : Palette.brand[600],
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        {data.activeWorkout ? (
          <Play size={22} color={Palette.white} />
        ) : (
          <Plus size={24} color={Palette.white} />
        )}
      </Pressable>

      <ActiveWorkoutModal
        visible={activeModalOpen}
        data={data}
        onFinishedSummary={(msg) => setToastMsg(msg)}
        onClose={() => setActiveModalOpen(false)}
      />

      <RoutineModal
        visible={routineModalOpen}
        editingRoutine={editingRoutine}
        exercises={data.exercises}
        onClose={() => {
          setRoutineModalOpen(false);
          setEditingRoutine(null);
        }}
      />

      <WorkoutDetailModal
        visible={Boolean(selectedWorkout)}
        workout={selectedWorkout}
        exercises={data.exercises}
        weightUnit={data.preferences.weightUnit}
        distanceUnit={data.preferences.distanceUnit}
        onRepeatStarted={() => setActiveModalOpen(true)}
        onClose={() => setSelectedWorkout(null)}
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
  toastBar: {
    paddingHorizontal: Space.xl,
    paddingVertical: Space.sm,
    borderBottomWidth: 1,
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
