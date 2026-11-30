import {
  CheckCircle2,
  Cloud,
  Download,
  FileJson,
  LogOut,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LocalBackupModal } from '@/components/ui/LocalBackupModal';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import {
  createProfile,
  deleteProfile,
  loadSampleProfileData,
  resetActiveProfileData,
  switchProfile,
  syncNowWithCloud,
  togglePrivacyMode,
  updateProfilePreferences,
  useFinanceState,
} from '@/features/expense-tracker/storage/store';
import {
  resetNotesWorkspace,
  syncNotesNowWithCloud,
  updateNotesPreferences,
  useNotesState,
} from '@/features/notes-knowledge-base/storage/store';
import {
  resetTodoHobbyData,
  syncTodoNowWithCloud,
  updateTodoHobbyPreferences,
  useTodoHobbyState,
} from '@/features/todo-hobby-tracker/storage/store';
import {
  resetAllFitnessData,
  syncFitnessNowWithCloud,
  updateFitnessPreferences,
  useFitnessState,
} from '@/features/fitness-tracker/storage/store';
import { confirmAction } from '@/lib/confirm';
import { getTodayIsoDate, SUPPORTED_CURRENCIES } from '@/lib/format';
import {
  signInMobile,
  signOutMobile,
  signUpMobile,
  useFinanceSyncStatus,
  useMobileAuth,
} from '@/lib/supabase';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space, type ThemeMode } from '@/theme/tokens';

export default function SettingsScreen() {
  const { theme, themeMode, setThemeMode } = useDaystackTheme();
  const { state, activeProfile, data } = useFinanceState();
  const { data: notesData } = useNotesState();
  const { data: todoData } = useTodoHobbyState();
  const { data: fitData } = useFitnessState();
  const auth = useMobileAuth();
  const sync = useFinanceSyncStatus();

  const [newProfileName, setNewProfileName] = useState('');
  const [budgetEdit, setBudgetEdit] = useState<{
    profileId: string;
    value: string;
  } | null>(null);
  const budgetDraft =
    budgetEdit && budgetEdit.profileId === activeProfile.id
      ? budgetEdit.value
      : String(data.preferences.monthlyBudget);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [backupModal, setBackupModal] = useState<'export' | 'import' | null>(
    null
  );

  const handleAuth = async () => {
    if (!email.trim() || !password) {
      setAuthMsg('Enter email and password.');
      return;
    }
    setAuthBusy(true);
    setAuthMsg(null);
    const res =
      authMode === 'signin'
        ? await signInMobile(email, password)
        : await signUpMobile(email, password);
    setAuthBusy(false);
    if (!res.ok) {
      setAuthMsg(res.error ?? 'Authentication failed.');
    } else if ('needsConfirmation' in res && res.needsConfirmation) {
      setAuthMsg('Check your email to confirm your account, then sign in.');
    } else {
      setEmail('');
      setPassword('');
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bgSecondary }]}
    >
      <ScreenHeader
        title="Settings"
        subtitle="Theme, profiles & cloud sync"
        privacyMode={data.preferences.privacyMode}
        onTogglePrivacy={togglePrivacyMode}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {statusMsg ? (
          <View
            style={[
              styles.statusBanner,
              {
                backgroundColor: theme.utility.success.bg,
                borderColor: theme.utility.success.border,
              },
            ]}
          >
            <CheckCircle2 size={15} color={theme.utility.success.text} />
            <Text style={[styles.tinyText, { color: theme.utility.success.text, flex: 1 }]}>
              {statusMsg}
            </Text>
          </View>
        ) : null}

        {/* Appearance */}
        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Appearance
          </Text>
          <View style={styles.pillRow}>
            {(['system', 'light', 'dark'] as ThemeMode[]).map((mode) => {
              const active = themeMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setThemeMode(mode)}
                  style={[
                    styles.pill,
                    {
                      flex: 1,
                      alignItems: 'center',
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
                      styles.pillText,
                      {
                        color: active ? theme.utility.brand.text : theme.textSecondary,
                      },
                    ]}
                  >
                    {mode === 'system' ? 'System' : mode === 'light' ? 'Light' : 'Dark'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {/* Finance Profiles */}
        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Finance Profiles
          </Text>
          <View style={{ gap: Space.sm }}>
            {state.profiles.map((prof) => {
              const active = prof.id === activeProfile.id;
              return (
                <View
                  key={prof.id}
                  style={[
                    styles.profileRow,
                    {
                      backgroundColor: active ? theme.utility.brand.bg : theme.bgSecondary,
                      borderColor: active
                        ? theme.utility.brand.border
                        : theme.borderSecondary,
                    },
                  ]}
                >
                  <Pressable
                    onPress={() => {
                      switchProfile(prof.id);
                      setStatusMsg(`Switched to ${prof.name} profile.`);
                    }}
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                  >
                    <Badge label={prof.name} color={prof.color} size="sm" dot={active} />
                    <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                      {active ? 'Active' : prof.kind}
                    </Text>
                  </Pressable>
                  {state.profiles.length > 1 ? (
                    <Pressable
                      onPress={() =>
                        confirmAction(
                          'Delete Profile',
                          `Delete "${prof.name}" profile and its local data?`,
                          'Delete',
                          () => {
                            deleteProfile(prof.id);
                            setStatusMsg(`Deleted ${prof.name} profile.`);
                          }
                        )
                      }
                    >
                      <Trash2 size={15} color={theme.textQuaternary} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>

          <View style={styles.inlineRow}>
            <View style={{ flex: 1 }}>
              <Input
                placeholder="New profile (e.g. Side Hustle)"
                value={newProfileName}
                onChangeText={setNewProfileName}
              />
            </View>
            <Button
              label="Add"
              hierarchy="secondary-color"
              onPress={() => {
                const res = createProfile(newProfileName);
                if (res.ok) setNewProfileName('');
              }}
              iconLeading={<Plus size={14} color={theme.utility.brand.text} />}
            />
          </View>
        </Card>

        {/* Currency, Monthly Budget & Privacy */}
        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Currency & Preferences ({activeProfile.name})
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {SUPPORTED_CURRENCIES.map((c) => {
              const active = data.preferences.currency === c.code;
              return (
                <Pressable
                  key={c.code}
                  onPress={() => updateProfilePreferences({ currency: c.code })}
                  style={[
                    styles.pill,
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
                      styles.pillText,
                      {
                        color: active ? theme.utility.brand.text : theme.textSecondary,
                      },
                    ]}
                  >
                    {c.symbol} {c.code}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.inlineRow}>
            <View style={{ flex: 1 }}>
              <Input
                label="Monthly Spending Target"
                keyboardType="numeric"
                value={budgetDraft}
                onChangeText={(value) =>
                  setBudgetEdit({ profileId: activeProfile.id, value })
                }
              />
            </View>
            <Button
              label="Save"
              hierarchy="secondary-gray"
              onPress={() => {
                const num = Number(budgetDraft);
                if (Number.isFinite(num) && num > 0) {
                  updateProfilePreferences({ monthlyBudget: num });
                  setBudgetEdit(null);
                  setStatusMsg(`Saved monthly target (${num}).`);
                }
              }}
              style={{ marginTop: 22 }}
            />
          </View>

          <View style={styles.switchRow}>
            <Pressable
              onPress={() => {
                const next = !data.preferences.privacyMode;
                updateProfilePreferences({ privacyMode: next });
                setStatusMsg(next ? 'Privacy mode enabled.' : 'Privacy mode disabled.');
              }}
              style={{ flex: 1 }}
            >
              <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                Privacy Mode
              </Text>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                Mask balances and transaction amounts
              </Text>
            </Pressable>
            <Switch
              value={data.preferences.privacyMode}
              trackColor={{ false: theme.borderPrimary, true: Palette.brand[600] }}
              thumbColor={Palette.white}
              onValueChange={(nextVal) => {
                updateProfilePreferences({ privacyMode: nextVal });
                setStatusMsg(nextVal ? 'Privacy mode enabled.' : 'Privacy mode disabled.');
              }}
            />
          </View>
        </Card>

        {/* Local Data Backup (Import & Export) */}
        <Card style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <FileJson size={18} color={theme.fgBrandPrimary} />
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Local Backup (Import & Export)
              </Text>
            </View>
            <Badge label="Offline JSON" color="brand" size="sm" />
          </View>
          <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
            Export or import local JSON backups for Expense Tracker, Notes, To-Do & Hobbies — works offline without Cloud Sync.
          </Text>
          <View style={styles.pillRow}>
            <Button
              label="Export JSON"
              hierarchy="secondary-color"
              onPress={() => setBackupModal('export')}
              iconLeading={<Download size={14} color={theme.utility.brand.text} />}
              style={{ flex: 1 }}
            />
            <Button
              label="Import JSON"
              hierarchy="secondary-gray"
              onPress={() => setBackupModal('import')}
              iconLeading={<Upload size={14} color={theme.textSecondary} />}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        {/* Supabase Cloud Sync */}
        <Card style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Cloud size={18} color={theme.fgBrandPrimary} />
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Cloud Sync (Supabase)
              </Text>
            </View>
            <Badge
              label={auth.status === 'signed-in' ? sync.status : auth.status}
              color={auth.status === 'signed-in' ? 'success' : 'gray'}
              size="sm"
            />
          </View>

          {auth.status === 'unconfigured' ? (
            <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
              Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env.local to sync across Daystack Web and Mobile.
            </Text>
          ) : auth.status === 'signed-in' && auth.user ? (
            <View style={{ gap: Space.md }}>
              <Text style={[styles.tinyText, { color: theme.textSecondary }]}>
                Signed in as {auth.user.email}
              </Text>
              <View style={styles.pillRow}>
                <Button
                  label="Sync Now"
                  hierarchy="secondary-color"
                  onPress={() => {
                    void Promise.all([
                      syncNowWithCloud(),
                      syncNotesNowWithCloud(),
                      syncTodoNowWithCloud(),
                      syncFitnessNowWithCloud(),
                    ]).then(() =>
                      setStatusMsg('Synced all 4 Daystack modules with cloud.')
                    );
                  }}
                  iconLeading={<RefreshCw size={14} color={theme.utility.brand.text} />}
                  style={{ flex: 1 }}
                />
                <Button
                  label="Sign Out"
                  hierarchy="secondary-gray"
                  onPress={() => void signOutMobile()}
                  iconLeading={<LogOut size={14} color={theme.textSecondary} />}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ) : (
            <View style={{ gap: Space.md }}>
              <View style={styles.pillRow}>
                {(['signin', 'signup'] as const).map((m) => {
                  const active = authMode === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setAuthMode(m)}
                      style={[
                        styles.pill,
                        {
                          flex: 1,
                          alignItems: 'center',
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
                          styles.pillText,
                          {
                            color: active
                              ? theme.utility.brand.text
                              : theme.textSecondary,
                          },
                        ]}
                      >
                        {m === 'signin' ? 'Sign In' : 'Create Account'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Input
                label="Email"
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="you@example.com"
                value={email}
                onChangeText={setEmail}
              />
              <Input
                label="Password"
                secureTextEntry
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
              />
              {authMsg ? (
                <Text style={[styles.tinyText, { color: theme.textErrorPrimary }]}>
                  {authMsg}
                </Text>
              ) : null}
              <Button
                label={authMode === 'signin' ? 'Sign In & Sync' : 'Create Account'}
                loading={authBusy}
                onPress={() => void handleAuth()}
              />
            </View>
          )}
        </Card>

        {/* Notes Preferences */}
        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Notes & Knowledge Base
          </Text>

          <Text style={[styles.itemTitle, { color: theme.textSecondary }]}>
            Default Note View
          </Text>
          <View style={styles.pillRow}>
            {(['preview', 'write'] as const).map((m) => {
              const active =
                (notesData.preferences.defaultEditorMode === 'write'
                  ? 'write'
                  : 'preview') === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => {
                    updateNotesPreferences({ defaultEditorMode: m });
                    setStatusMsg(`Default note open mode set to ${m}.`);
                  }}
                  style={[
                    styles.pill,
                    {
                      flex: 1,
                      alignItems: 'center',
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
                      styles.pillText,
                      {
                        color: active
                          ? theme.utility.brand.text
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    {m === 'preview' ? 'Preview' : 'Write'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.switchRow}>
            <Pressable
              onPress={() => {
                const next = !notesData.preferences.showWordCount;
                updateNotesPreferences({ showWordCount: next });
              }}
              style={{ flex: 1 }}
            >
              <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                Show Word Count
              </Text>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                Display word & reading time footer in editor
              </Text>
            </Pressable>
            <Switch
              value={notesData.preferences.showWordCount}
              trackColor={{ false: theme.borderPrimary, true: Palette.brand[600] }}
              thumbColor={Palette.white}
              onValueChange={(nextVal) => {
                updateNotesPreferences({ showWordCount: nextVal });
              }}
            />
          </View>

          <Button
            label="Load Starter Notes"
            hierarchy="secondary-gray"
            onPress={() =>
              confirmAction(
                'Load Starter Notes',
                'Replace current notes with starter guide notes and folders?',
                'Restore',
                () => {
                  resetNotesWorkspace('starter');
                  setStatusMsg('Starter notes restored.');
                }
              )
            }
          />
        </Card>

        {/* To-Do & Habits Preferences */}
        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            To-Do, Habits & Focus
          </Text>

          <Text style={[styles.itemTitle, { color: theme.textSecondary }]}>
            Pomodoro Focus Length
          </Text>
          <View style={styles.pillRow}>
            {([15, 25, 45] as const).map((mins) => {
              const active = todoData.preferences.pomodoroFocusMin === mins;
              return (
                <Pressable
                  key={mins}
                  onPress={() => {
                    updateTodoHobbyPreferences({ pomodoroFocusMin: mins });
                    setStatusMsg(`Pomodoro focus set to ${mins} minutes.`);
                  }}
                  style={[
                    styles.pill,
                    {
                      flex: 1,
                      alignItems: 'center',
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
                      styles.pillText,
                      {
                        color: active
                          ? theme.utility.brand.text
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    {mins}m
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.switchRow}>
            <Pressable
              onPress={() => {
                const next = !todoData.preferences.showCompletedTasks;
                updateTodoHobbyPreferences({ showCompletedTasks: next });
              }}
              style={{ flex: 1 }}
            >
              <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                Show Completed in Projects
              </Text>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                Display completed tasks inside project filters
              </Text>
            </Pressable>
            <Switch
              value={todoData.preferences.showCompletedTasks}
              trackColor={{ false: theme.borderPrimary, true: Palette.brand[600] }}
              thumbColor={Palette.white}
              onValueChange={(nextVal) => {
                updateTodoHobbyPreferences({ showCompletedTasks: nextVal });
              }}
            />
          </View>

          <Button
            label="Load Starter Tasks & Hobbies"
            hierarchy="secondary-gray"
            onPress={() =>
              confirmAction(
                'Load Starter Tasks & Hobbies',
                'Replace current tasks and hobbies with starter presets?',
                'Restore',
                () => {
                  resetTodoHobbyData('starter', getTodayIsoDate());
                  setStatusMsg('Starter tasks & hobbies restored.');
                }
              )
            }
          />
        </Card>

        {/* Fitness & Workouts Preferences */}
        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Fitness & Workouts
          </Text>

          <Text style={[styles.itemTitle, { color: theme.textSecondary }]}>
            Weight Unit
          </Text>
          <View style={styles.pillRow}>
            {(['kg', 'lbs'] as const).map((unit) => {
              const active = fitData.preferences.weightUnit === unit;
              return (
                <Pressable
                  key={unit}
                  onPress={() => {
                    updateFitnessPreferences({ weightUnit: unit });
                    setStatusMsg(`Weight unit set to ${unit}.`);
                  }}
                  style={[
                    styles.pill,
                    {
                      flex: 1,
                      alignItems: 'center',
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
                      styles.pillText,
                      {
                        color: active
                          ? theme.utility.brand.text
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    {unit.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.itemTitle, { color: theme.textSecondary }]}>
            Weekly Workout Goal
          </Text>
          <View style={styles.pillRow}>
            {([3, 4, 5, 6] as const).map((goal) => {
              const active = fitData.preferences.weeklyWorkoutGoal === goal;
              return (
                <Pressable
                  key={goal}
                  onPress={() => {
                    updateFitnessPreferences({ weeklyWorkoutGoal: goal });
                    setStatusMsg(`Weekly workout goal set to ${goal}/week.`);
                  }}
                  style={[
                    styles.pill,
                    {
                      flex: 1,
                      alignItems: 'center',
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
                      styles.pillText,
                      {
                        color: active
                          ? theme.utility.brand.text
                          : theme.textSecondary,
                      },
                    ]}
                  >
                    {goal}x
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.switchRow}>
            <Pressable
              onPress={() => {
                const next = !fitData.preferences.showRpeColumn;
                updateFitnessPreferences({ showRpeColumn: next });
              }}
              style={{ flex: 1 }}
            >
              <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                Show RPE Column
              </Text>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                Track Rate of Perceived Exertion during workouts
              </Text>
            </Pressable>
            <Switch
              value={fitData.preferences.showRpeColumn}
              trackColor={{ false: theme.borderPrimary, true: Palette.brand[600] }}
              thumbColor={Palette.white}
              onValueChange={(nextVal) => {
                updateFitnessPreferences({ showRpeColumn: nextVal });
              }}
            />
          </View>

          <Button
            label="Reset Fitness Data"
            hierarchy="secondary-gray"
            onPress={() =>
              confirmAction(
                'Reset Fitness Data',
                'Reset workouts, body logs, and restore default PPL routines?',
                'Reset',
                () => {
                  resetAllFitnessData();
                  setStatusMsg('Fitness data reset to starter routines.');
                }
              )
            }
          />
        </Card>

        {/* Data Utilities */}
        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Workspace Data
          </Text>
          <Button
            label="Load Sample Finance Data"
            hierarchy="secondary-color"
            onPress={() => {
              loadSampleProfileData();
              setStatusMsg(`Loaded sample finance data into ${activeProfile.name}.`);
            }}
            iconLeading={<Sparkles size={15} color={theme.utility.brand.text} />}
          />
          <Button
            label="Clear Transactions Only"
            hierarchy="secondary-gray"
            onPress={() =>
              confirmAction(
                'Clear Transactions',
                'Remove all transactions in this profile?',
                'Clear',
                () => {
                  resetActiveProfileData('transactions-only');
                  setStatusMsg(`Cleared all transactions in ${activeProfile.name}.`);
                }
              )
            }
          />
          <Button
            label="Reset Entire Profile"
            hierarchy="destructive"
            onPress={() =>
              confirmAction(
                'Reset Profile',
                `Reset all accounts, budgets, goals, and transactions in ${activeProfile.name}?`,
                'Reset',
                () => {
                  resetActiveProfileData('all');
                  setStatusMsg(`Reset ${activeProfile.name} profile data.`);
                }
              )
            }
          />
        </Card>
      </ScrollView>

      <LocalBackupModal
        visible={backupModal !== null}
        initialTab={backupModal ?? 'export'}
        onImported={(msg) => setStatusMsg(msg)}
        onClose={() => setBackupModal(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: Space.xl,
    gap: Space.xl,
    paddingBottom: Space['4xl'],
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  card: {
    gap: Space.lg,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  tinyText: {
    fontSize: 12,
    lineHeight: 17,
  },
  pillRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  pill: {
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: 8,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },
});
