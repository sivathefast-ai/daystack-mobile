import { Search, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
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
import { Input } from '@/components/ui/Input';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import {
  MUSCLE_GROUPS,
  TRACKING_TYPE_META,
  type Exercise,
  type MuscleGroup,
} from '../types/fitness';

interface ExercisePickerModalProps {
  visible: boolean;
  exercises: Exercise[];
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
}

export function ExercisePickerModal({
  visible,
  exercises,
  onSelect,
  onClose,
}: ExercisePickerModalProps) {
  const { theme } = useDaystackTheme();
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<'All' | 'Bodyweight' | MuscleGroup>(
    'All'
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (muscle === 'Bodyweight') {
        if (ex.equipment !== 'Bodyweight') return false;
      } else if (muscle !== 'All' && ex.primaryMuscle !== muscle) {
        return false;
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [exercises, search, muscle]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.safe, { backgroundColor: theme.bgSecondary }]}
      >
        <View
          style={[
            styles.header,
            {
              backgroundColor: theme.bgPrimary,
              borderBottomColor: theme.borderSecondary,
            },
          ]}
        >
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Pick Exercise ({filtered.length})
          </Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <X size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: theme.bgPrimary,
              borderBottomColor: theme.borderSecondary,
            },
          ]}
        >
          <Input
            placeholder="Search exercise, muscle, equipment..."
            value={search}
            onChangeText={setSearch}
            leadingIcon={<Search size={16} color={theme.textQuaternary} />}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            {(['All', 'Bodyweight', ...MUSCLE_GROUPS] as const).map((m) => {
              const active = muscle === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMuscle(m)}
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
                    {m}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <ScrollView contentContainerStyle={styles.list}>
          {filtered.map((ex) => (
            <Pressable
              key={ex.id}
              onPress={() => {
                onSelect(ex);
                onClose();
              }}
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: theme.bgPrimary,
                  borderColor: theme.borderSecondary,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.exName, { color: theme.textPrimary }]}>
                  {ex.name}
                </Text>
                <View style={styles.badges}>
                  <Badge label={ex.primaryMuscle} color="brand" size="sm" />
                  <Badge label={ex.equipment} color="gray" size="sm" />
                  <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
                    {TRACKING_TYPE_META[ex.trackingType].shortLabel}
                  </Text>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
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
  searchBox: {
    padding: Space.lg,
    gap: Space.sm,
    borderBottomWidth: 1,
  },
  chip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  list: {
    padding: Space.lg,
    gap: Space.sm,
    paddingBottom: Space['4xl'],
  },
  row: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  exName: {
    fontSize: 15,
    fontWeight: '600',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  tinyText: {
    fontSize: 11,
  },
});
