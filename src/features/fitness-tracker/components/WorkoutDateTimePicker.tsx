import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';

interface WorkoutDateTimePickerProps {
  label?: string;
  valueIso: string;
  onChangeIso: (nextIso: string) => void;
  durationMinutes?: string;
  onChangeDurationMinutes?: (next: string) => void;
}

function formatDayBadge(dt: Date): string {
  const now = new Date();
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  const datePart = dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  if (isSameDay(dt, now)) return `Today · ${datePart}`;
  if (isSameDay(dt, yesterday)) return `Yesterday · ${datePart}`;
  return datePart;
}

export function WorkoutDateTimePicker({
  label = 'Workout Time (used for Recovery)',
  valueIso,
  onChangeIso,
  durationMinutes,
  onChangeDurationMinutes,
}: WorkoutDateTimePickerProps) {
  const { theme } = useDaystackTheme();
  const parsed = new Date(valueIso);
  const dt = Number.isNaN(parsed.getTime()) ? new Date() : parsed;

  const hours24 = dt.getHours();
  const minutes = dt.getMinutes();
  const isPm = hours24 >= 12;
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;

  const [focusedField, setFocusedField] = useState<'hour' | 'min' | null>(null);
  const [hourDraft, setHourDraft] = useState('');
  const [minDraft, setMinDraft] = useState('');

  const shiftDate = (deltaDays: number) => {
    setFocusedField(null);
    const next = new Date(dt);
    next.setDate(dt.getDate() + deltaDays);
    onChangeIso(next.toISOString());
  };

  const applyLocalTime = (nextH24: number, nextMin: number) => {
    const next = new Date(dt);
    next.setHours(nextH24, nextMin, 0, 0);
    onChangeIso(next.toISOString());
  };

  const handleHourInput = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '').slice(0, 2);
    setHourDraft(digits);
    if (!digits) return;
    const num = Number(digits);
    if (num >= 1 && num <= 12) {
      const nextH24 = isPm ? (num === 12 ? 12 : num + 12) : num === 12 ? 0 : num;
      applyLocalTime(nextH24, minutes);
    }
  };

  const commitHourOnBlur = () => {
    setFocusedField(null);
    const digits = hourDraft.replace(/[^0-9]/g, '');
    if (!digits) return;
    const h = Math.max(1, Math.min(12, Number(digits) || hour12));
    const nextH24 = isPm ? (h === 12 ? 12 : h + 12) : h === 12 ? 0 : h;
    applyLocalTime(nextH24, minutes);
  };

  const handleMinInput = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '').slice(0, 2);
    setMinDraft(digits);
    if (!digits) return;
    const num = Number(digits);
    if (num >= 0 && num <= 59) {
      applyLocalTime(hours24, num);
    }
  };

  const commitMinOnBlur = () => {
    setFocusedField(null);
    const digits = minDraft.replace(/[^0-9]/g, '');
    if (!digits) return;
    const m = Math.max(0, Math.min(59, Number(digits)));
    applyLocalTime(hours24, m);
  };

  const toggleAmPm = () => {
    setFocusedField(null);
    const nextH24 = isPm ? hours24 - 12 : (hours24 + 12) % 24;
    applyLocalTime(nextH24, minutes);
  };

  const presets: { label: string; h24?: number; m?: number; isNow?: boolean }[] = [
    { label: 'Now', isNow: true },
    { label: 'Morning 7:00', h24: 7, m: 0 },
    { label: 'Noon 12:30', h24: 12, m: 30 },
    { label: 'Evening 18:00', h24: 18, m: 0 },
  ];

  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: theme.bgSecondary,
          borderColor: theme.borderSecondary,
        },
      ]}
    >
      <View style={styles.rowBetween}>
        <View style={styles.titleWrap}>
          <Clock size={13} color={theme.fgBrandPrimary} />
          <Text style={[styles.label, { color: theme.textSecondary }]}>
            {label}
          </Text>
        </View>
      </View>

      {/* Date Bar */}
      <View style={styles.dateRow}>
        <Pressable
          onPress={() => shiftDate(-1)}
          style={[
            styles.stepBtn,
            { backgroundColor: theme.bgPrimary, borderColor: theme.borderSecondary },
          ]}
        >
          <ChevronLeft size={15} color={theme.textSecondary} />
        </Pressable>
        <View style={styles.dateCenter}>
          <Calendar size={13} color={theme.textTertiary} />
          <Text style={[styles.dateText, { color: theme.textPrimary }]}>
            {formatDayBadge(dt)}
          </Text>
        </View>
        <Pressable
          onPress={() => shiftDate(1)}
          style={[
            styles.stepBtn,
            { backgroundColor: theme.bgPrimary, borderColor: theme.borderSecondary },
          ]}
        >
          <ChevronRight size={15} color={theme.textSecondary} />
        </Pressable>
      </View>

      {/* Exact Time & Optional Duration */}
      <View style={styles.timeRow}>
        <View style={styles.timeInputs}>
          <TextInput
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
            value={
              focusedField === 'hour'
                ? hourDraft
                : String(hour12).padStart(2, '0')
            }
            onFocus={() => {
              setHourDraft(String(hour12).padStart(2, '0'));
              setFocusedField('hour');
            }}
            onBlur={commitHourOnBlur}
            onChangeText={handleHourInput}
            style={[
              styles.numBox,
              {
                backgroundColor: theme.bgPrimary,
                borderColor:
                  focusedField === 'hour'
                    ? theme.borderBrandSolid
                    : theme.borderSecondary,
                color: theme.textPrimary,
              },
            ]}
          />
          <Text style={[styles.colon, { color: theme.textTertiary }]}>:</Text>
          <TextInput
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
            value={
              focusedField === 'min'
                ? minDraft
                : String(minutes).padStart(2, '0')
            }
            onFocus={() => {
              setMinDraft(String(minutes).padStart(2, '0'));
              setFocusedField('min');
            }}
            onBlur={commitMinOnBlur}
            onChangeText={handleMinInput}
            style={[
              styles.numBox,
              {
                backgroundColor: theme.bgPrimary,
                borderColor:
                  focusedField === 'min'
                    ? theme.borderBrandSolid
                    : theme.borderSecondary,
                color: theme.textPrimary,
              },
            ]}
          />
          <Pressable
            onPress={toggleAmPm}
            style={[
              styles.ampmBtn,
              {
                backgroundColor: theme.utility.brand.bg,
                borderColor: theme.utility.brand.border,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: theme.utility.brand.text,
              }}
            >
              {isPm ? 'PM' : 'AM'}
            </Text>
          </Pressable>
        </View>

        {durationMinutes !== undefined && onChangeDurationMinutes ? (
          <View style={styles.durWrap}>
            <Text style={[styles.durLabel, { color: theme.textTertiary }]}>
              Dur (m)
            </Text>
            <TextInput
              keyboardType="number-pad"
              placeholder="45"
              placeholderTextColor={theme.textPlaceholder}
              value={durationMinutes}
              onChangeText={onChangeDurationMinutes}
              style={[
                styles.numBox,
                {
                  width: 52,
                  backgroundColor: theme.bgPrimary,
                  borderColor: theme.borderSecondary,
                  color: theme.textPrimary,
                },
              ]}
            />
          </View>
        ) : null}
      </View>

      {/* Quick Time Presets */}
      <View style={styles.presetRow}>
        {presets.map((p) => {
          const active =
            !p.isNow && p.h24 === hours24 && p.m === minutes;
          return (
            <Pressable
              key={p.label}
              onPress={() => {
                setFocusedField(null);
                if (p.isNow) {
                  onChangeIso(new Date().toISOString());
                } else if (p.h24 !== undefined) {
                  applyLocalTime(p.h24, p.m ?? 0);
                }
              }}
              style={[
                styles.presetPill,
                {
                  backgroundColor: active
                    ? theme.utility.brand.bg
                    : theme.bgPrimary,
                  borderColor: active
                    ? theme.utility.brand.border
                    : theme.borderSecondary,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '600',
                  color: active ? theme.utility.brand.text : theme.textSecondary,
                }}
              >
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Space.md,
    gap: Space.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 13,
    fontWeight: '700',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  timeInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  numBox: {
    width: 44,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
  },
  colon: {
    fontSize: 15,
    fontWeight: '700',
  },
  ampmBtn: {
    height: 34,
    paddingHorizontal: Space.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  durLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetPill: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
});
