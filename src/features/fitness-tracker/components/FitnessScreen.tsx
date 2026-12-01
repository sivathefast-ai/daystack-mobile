import {
  Activity,
  Award,
  BarChart3,
  Dumbbell,
  Flame,
  ListChecks,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Trophy,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Modal,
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
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';
import { startEmptyWorkout, useFitnessState } from '../storage/store';
import type {
  WorkoutPRRecord,
  WorkoutRoutine,
  WorkoutSession,
} from '../types/fitness';
import {
  formatDurationVerbose,
  formatPrValueWithUnit,
  formatVolume,
  PR_KIND_LABELS,
} from '../utils/fitness';
import { ActiveWorkoutModal } from './ActiveWorkoutModal';
import { AnalyticsPRsSection } from './AnalyticsPRsSection';
import { BodyToolsSection } from './BodyToolsSection';
import { CardioHiitSection } from './CardioHiitSection';
import { ExercisesSection } from './ExercisesSection';
import { MuscleRecoverySection } from './MuscleRecoverySection';
import { RoutineModal } from './RoutineModal';
import { RoutinesSection } from './RoutinesSection';
import { TrainSection } from './TrainSection';
import { WorkoutDetailModal } from './WorkoutDetailModal';

export type FitnessSectionTab =
  | 'train'
  | 'routines'
  | 'recovery'
  | 'analytics'
  | 'exercises'
  | 'cardio'
  | 'tools';

const TABS: {
  id: FitnessSectionTab;
  label: string;
  icon: typeof Dumbbell;
}[] = [
  { id: 'train', label: 'Train', icon: Dumbbell },
  { id: 'routines', label: 'Routines', icon: ListChecks },
  { id: 'recovery', label: 'Recovery', icon: ShieldCheck },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'exercises', label: 'Exercises', icon: Search },
  { id: 'cardio', label: 'HIIT & Cardio', icon: Flame },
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
  const [savedSummary, setSavedSummary] = useState<{
    savedSession: WorkoutSession;
    prs: WorkoutPRRecord[];
  } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [scrollLocked, setScrollLocked] = useState(false);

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
                onPress={() => {
                  setTab(t.id);
                  if (t.id !== 'recovery') setScrollLocked(false);
                }}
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
        scrollEnabled={!scrollLocked}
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
        ) : tab === 'recovery' ? (
          <MuscleRecoverySection
            data={data}
            onScanLockChange={(locked) => setScrollLocked(locked)}
          />
        ) : tab === 'analytics' ? (
          <AnalyticsPRsSection data={data} />
        ) : tab === 'exercises' ? (
          <ExercisesSection data={data} />
        ) : tab === 'cardio' ? (
          <CardioHiitSection data={data} />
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
        onFinishedResult={(res) => setSavedSummary(res)}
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

      {(() => {
        const liveSelectedWorkout = selectedWorkout
          ? data.workouts.find((w) => w.id === selectedWorkout.id) ?? selectedWorkout
          : null;
        return (
          <WorkoutDetailModal
            visible={Boolean(liveSelectedWorkout)}
            workout={liveSelectedWorkout}
            exercises={data.exercises}
            weightUnit={data.preferences.weightUnit}
            distanceUnit={data.preferences.distanceUnit}
            onRepeatStarted={() => setActiveModalOpen(true)}
            onSavedAsRoutine={(rName) =>
              setToastMsg(`Saved "${rName}" to Routines.`)
            }
            onClose={() => setSelectedWorkout(null)}
          />
        );
      })()}

      {/* Post-Workout Summary & PR Celebration Modal */}
      <Modal
        visible={Boolean(savedSummary)}
        transparent
        animationType="slide"
        onRequestClose={() => setSavedSummary(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSavedSummary(null)}
          />
          {savedSummary ? (
            <Card style={styles.summaryCard} padding="lg">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Award size={24} color={theme.fgBrandPrimary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.summaryTitle, { color: theme.textPrimary }]}>
                    Workout Saved!
                  </Text>
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    {savedSummary.savedSession.name}
                  </Text>
                </View>
              </View>

              <View style={styles.summaryMetrics}>
                <View
                  style={[
                    styles.summaryBox,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    Duration
                  </Text>
                  <Text style={[styles.summaryVal, { color: theme.textPrimary }]}>
                    {formatDurationVerbose(
                      savedSummary.savedSession.durationSec
                    )}
                  </Text>
                </View>
                <View
                  style={[
                    styles.summaryBox,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    Volume
                  </Text>
                  <Text style={[styles.summaryVal, { color: theme.textPrimary }]}>
                    {formatVolume(
                      savedSummary.savedSession.totalVolume,
                      data.preferences.weightUnit
                    )}
                  </Text>
                </View>
                <View
                  style={[
                    styles.summaryBox,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                    },
                  ]}
                >
                  <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                    Sets
                  </Text>
                  <Text style={[styles.summaryVal, { color: theme.textPrimary }]}>
                    {savedSummary.savedSession.completedSetsCount}
                  </Text>
                </View>
              </View>

              {savedSummary.prs.length > 0 ? (
                <View
                  style={[
                    styles.prBanner,
                    {
                      backgroundColor: theme.utility.warning.bg,
                      borderColor: theme.utility.warning.border,
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Trophy size={15} color={theme.utility.warning.text} />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: theme.utility.warning.text,
                      }}
                    >
                      {savedSummary.prs.length} New Personal Record(s)!
                    </Text>
                  </View>
                  {savedSummary.prs.map((pr) => (
                    <Text
                      key={pr.id}
                      style={[
                        styles.tinyText,
                        { color: theme.utility.warning.text },
                      ]}
                    >
                      {pr.exerciseName} · {PR_KIND_LABELS[pr.kind]}:{' '}
                      {formatPrValueWithUnit(pr.value, pr.kind, pr.unitLabel)}
                      {pr.previousBest
                        ? ` (prev ${formatPrValueWithUnit(
                            pr.previousBest,
                            pr.kind,
                            pr.unitLabel
                          )})`
                        : ''}
                    </Text>
                  ))}
                </View>
              ) : (
                <Badge label="Great session! Keep building consistency." color="success" size="sm" />
              )}

              <Button
                label="Done"
                hierarchy="primary"
                onPress={() => setSavedSummary(null)}
              />
            </Card>
          ) : null}
        </View>
      </Modal>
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'center',
    padding: Space.xl,
  },
  summaryCard: {
    gap: Space.lg,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  summaryMetrics: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  summaryBox: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 2,
  },
  summaryVal: {
    fontSize: 15,
    fontWeight: '700',
  },
  prBanner: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 4,
  },
  tinyText: {
    fontSize: 12,
  },
});
