import type { BadgeColor } from '@/theme/tokens';

export type TaskPriority = 'p1' | 'p2' | 'p3' | 'p4';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskLayoutMode = 'list' | 'board' | 'calendar';

export type RecurrenceKind =
  | 'none'
  | 'daily'
  | 'weekdays'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'custom';

export interface RecurrenceRule {
  kind: RecurrenceKind;
  intervalDays?: number;
  daysOfWeek?: number[];
}

export interface TaskSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskProjectSection {
  id: string;
  title: string;
  order: number;
  collapsed?: boolean;
}

export type TrackerIconName =
  | 'inbox'
  | 'user'
  | 'briefcase'
  | 'folder'
  | 'book'
  | 'music'
  | 'palette'
  | 'camera'
  | 'sprout'
  | 'gamepad'
  | 'code'
  | 'sparkles'
  | 'target'
  | 'compass';

export interface TaskProject {
  id: string;
  name: string;
  color: BadgeColor;
  icon: TrackerIconName;
  isSystem?: boolean;
  sections: TaskProjectSection[];
  createdAt: string;
}

export interface TodoTask {
  id: string;
  title: string;
  notes?: string;
  projectId: string;
  sectionId?: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string;
  dueTime?: string;
  estimatedMinutes?: number;
  timeSpentMinutes: number;
  tags: string[];
  subtasks: TaskSubtask[];
  recurrence: RecurrenceRule;
  isMyDay: boolean;
  isTopPriority: boolean;
  isUrgent?: boolean;
  isImportant?: boolean;
  createdAt: string;
  completedAt?: string;
}

export type HobbyCategory =
  | 'Reading'
  | 'Music'
  | 'Creative'
  | 'Learning'
  | 'Crafts'
  | 'Sports'
  | 'Tech'
  | 'Lifestyle';

export type HobbyTrackingMode = 'time' | 'quantity' | 'habit';

export interface HobbyMilestoneCheckItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface HobbyProjectMilestone {
  id: string;
  title: string;
  currentValue: number;
  targetValue: number;
  unitLabel: string;
  checklist: HobbyMilestoneCheckItem[];
  completed: boolean;
  createdAt: string;
}

export interface HobbyProfile {
  id: string;
  name: string;
  category: HobbyCategory;
  icon: TrackerIconName;
  color: BadgeColor;
  trackingMode: HobbyTrackingMode;
  unitLabel: string;
  targetPerSession: number;
  weeklyFrequencyTarget: number;
  description?: string;
  milestones: HobbyProjectMilestone[];
  streakFreezesRemaining: number;
  skippedDates: string[];
  createdAt: string;
}

export interface HobbySessionLog {
  id: string;
  hobbyId: string;
  milestoneId?: string;
  date: string;
  durationMinutes: number;
  quantity?: number;
  moodRating: 1 | 2 | 3 | 4 | 5;
  reflection?: string;
  photoDataUrl?: string;
  source: 'manual' | 'timer';
  createdAt: string;
}

export interface FocusSessionRecord {
  id: string;
  mode: 'pomodoro' | 'stopwatch';
  targetType: 'task' | 'hobby' | 'none';
  targetId?: string;
  durationMinutes: number;
  completedAt: string;
}

export interface TodoHobbyPreferences {
  defaultTaskLayout: TaskLayoutMode;
  pomodoroFocusMin: number;
  pomodoroShortBreakMin: number;
  pomodoroLongBreakMin: number;
  dailyFocusGoalMin: number;
  weekStartsOn: 0 | 1 | 6;
  soundEffects: boolean;
  showCompletedTasks: boolean;
  privacyMode: boolean;
}

export type LifeGoalKind = 'bucket_list' | 'lifetime_goal';

export type LifeGoalCategory =
  | 'Travel & Adventure'
  | 'Career & Impact'
  | 'Health & Fitness'
  | 'Learning & Mastery'
  | 'Finance & Freedom'
  | 'Relationships'
  | 'Creative'
  | 'Personal';

export type LifeGoalStatus = 'dreaming' | 'in_progress' | 'achieved';

export type LifeGoalHorizon =
  | 'this_year'
  | '5_years'
  | '10_years'
  | 'someday';

export interface LifeGoalMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface LifeGoalItem {
  id: string;
  title: string;
  kind: LifeGoalKind;
  category: LifeGoalCategory;
  status: LifeGoalStatus;
  horizon: LifeGoalHorizon;
  color: BadgeColor;
  why?: string;
  targetYear?: number;
  location?: string;
  currentValue?: number;
  targetValue?: number;
  unitLabel?: string;
  milestones: LifeGoalMilestone[];
  achievedAt?: string;
  reflection?: string;
  createdAt: string;
}

export interface TodoHobbyStoreData {
  version: number;
  projects: TaskProject[];
  tasks: TodoTask[];
  hobbies: HobbyProfile[];
  hobbySessions: HobbySessionLog[];
  focusHistory: FocusSessionRecord[];
  lifeGoals?: LifeGoalItem[];
  preferences: TodoHobbyPreferences;
}

export const LIFE_GOAL_CATEGORIES: LifeGoalCategory[] = [
  'Travel & Adventure',
  'Health & Fitness',
  'Career & Impact',
  'Learning & Mastery',
  'Finance & Freedom',
  'Relationships',
  'Creative',
  'Personal',
];

export const LIFE_GOAL_HORIZON_META: Record<
  LifeGoalHorizon,
  { label: string }
> = {
  this_year: { label: 'This Year' },
  '5_years': { label: 'Within 5 Years' },
  '10_years': { label: 'Within 10 Years' },
  someday: { label: 'Someday' },
};

export const LIFE_GOAL_STATUS_META: Record<
  LifeGoalStatus,
  { label: string; color: BadgeColor }
> = {
  dreaming: { label: 'Dreaming', color: 'indigo' },
  in_progress: { label: 'In Progress', color: 'warning' },
  achieved: { label: 'Achieved', color: 'success' },
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; shortLabel: string; badgeColor: BadgeColor; order: number }
> = {
  p1: { label: 'P1 Urgent', shortLabel: 'P1', badgeColor: 'error', order: 1 },
  p2: { label: 'P2 High', shortLabel: 'P2', badgeColor: 'warning', order: 2 },
  p3: { label: 'P3 Medium', shortLabel: 'P3', badgeColor: 'blue', order: 3 },
  p4: { label: 'P4 Low', shortLabel: 'P4', badgeColor: 'gray', order: 4 },
};

export const HOBBY_CATEGORIES: HobbyCategory[] = [
  'Reading',
  'Music',
  'Creative',
  'Learning',
  'Crafts',
  'Sports',
  'Tech',
  'Lifestyle',
];

export const TRACKING_MODE_META: Record<
  HobbyTrackingMode,
  { label: string; description: string }
> = {
  time: {
    label: 'Time-Based',
    description: 'Track minutes/hours practiced (e.g., 30 mins/session).',
  },
  quantity: {
    label: 'Quantity / Count',
    description: 'Track units completed (e.g., 20 pages, 2 sketches).',
  },
  habit: {
    label: 'Habit Check-In',
    description: 'Simple daily or weekly completion check-in.',
  },
};

export const TRACKER_ICONS: TrackerIconName[] = [
  'book',
  'music',
  'palette',
  'camera',
  'sprout',
  'gamepad',
  'code',
  'sparkles',
  'target',
  'compass',
  'briefcase',
  'user',
  'folder',
  'inbox',
];

export const DEFAULT_TODO_HOBBY_PREFERENCES: TodoHobbyPreferences = {
  defaultTaskLayout: 'list',
  pomodoroFocusMin: 25,
  pomodoroShortBreakMin: 5,
  pomodoroLongBreakMin: 15,
  dailyFocusGoalMin: 60,
  weekStartsOn: 1,
  soundEffects: true,
  showCompletedTasks: false,
  privacyMode: false,
};

export interface MasteryLevelInfo {
  level: number;
  title: 'Beginner' | 'Novice' | 'Intermediate' | 'Skilled' | 'Master';
  xp: number;
  nextLevelXp: number;
  progressPct: number;
}
