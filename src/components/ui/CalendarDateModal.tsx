import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIsoParts(iso: string): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (m) {
    return {
      year: Number(m[1]),
      month: Number(m[2]) - 1,
      day: Number(m[3]),
    };
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
  };
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function CalendarDateModal({
  visible,
  selectedDate,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selectedDate: string;
  onSelect: (isoDate: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible ? (
        <CalendarBody
          key={selectedDate || 'today'}
          selectedDate={selectedDate}
          onSelect={onSelect}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

function CalendarBody({
  selectedDate,
  onSelect,
  onClose,
}: {
  selectedDate: string;
  onSelect: (isoDate: string) => void;
  onClose: () => void;
}) {
  const { theme } = useDaystackTheme();
  const initial = parseIsoParts(selectedDate || getTodayIsoDate());
  const todayIso = getTodayIsoDate();

  const [cursorYear, setCursorYear] = useState(initial.year);
  const [cursorMonth, setCursorMonth] = useState(initial.month);

  const monthLabel = useMemo(
    () =>
      new Date(cursorYear, cursorMonth, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    [cursorYear, cursorMonth]
  );

  const cells = useMemo(() => {
    const firstWeekday = new Date(cursorYear, cursorMonth, 1).getDay();
    const daysInMonth = new Date(cursorYear, cursorMonth + 1, 0).getDate();
    const grid: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i += 1) grid.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) grid.push(d);
    while (grid.length % 7 !== 0) grid.push(null);
    return grid;
  }, [cursorYear, cursorMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(cursorYear, cursorMonth + delta, 1);
    setCursorYear(next.getFullYear());
    setCursorMonth(next.getMonth());
  };

  return (
    <View style={styles.backdrop}>
      <Card style={styles.card} padding="lg">
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Choose Date
          </Text>
          <Pressable
            onPress={onClose}
            style={[
              styles.iconBtn,
              { backgroundColor: theme.bgSecondary, borderColor: theme.borderSecondary },
            ]}
          >
            <X size={16} color={theme.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.monthRow}>
          <Pressable
            onPress={() => shiftMonth(-1)}
            style={[
              styles.iconBtn,
              { backgroundColor: theme.bgSecondary, borderColor: theme.borderSecondary },
            ]}
          >
            <ChevronLeft size={16} color={theme.textPrimary} />
          </Pressable>
          <Text style={[styles.monthText, { color: theme.textPrimary }]}>
            {monthLabel}
          </Text>
          <Pressable
            onPress={() => shiftMonth(1)}
            style={[
              styles.iconBtn,
              { backgroundColor: theme.bgSecondary, borderColor: theme.borderSecondary },
            ]}
          >
            <ChevronRight size={16} color={theme.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS.map((day) => (
            <View key={day} style={styles.cell}>
              <Text style={[styles.weekdayText, { color: theme.textQuaternary }]}>
                {day}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((day, idx) => {
            if (!day) {
              return <View key={`empty-${idx}`} style={styles.cell} />;
            }
            const iso = toIso(cursorYear, cursorMonth, day);
            const isSelected = iso === selectedDate;
            const isToday = iso === todayIso;
            return (
              <Pressable
                key={iso}
                onPress={() => {
                  onSelect(iso);
                  onClose();
                }}
                style={styles.cell}
              >
                <View
                  style={[
                    styles.dayBubble,
                    isSelected
                      ? { backgroundColor: Palette.brand[600] }
                      : isToday
                        ? {
                            backgroundColor: theme.utility.brand.bg,
                            borderColor: theme.utility.brand.border,
                            borderWidth: 1,
                          }
                        : undefined,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      {
                        color: isSelected
                          ? Palette.white
                          : isToday
                            ? theme.utility.brand.text
                            : theme.textPrimary,
                      },
                    ]}
                  >
                    {day}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.footerRow}>
          <Button
            label="Today"
            size="sm"
            hierarchy="secondary-color"
            onPress={() => {
              onSelect(todayIso);
              onClose();
            }}
            style={{ flex: 1 }}
          />
          <Button
            label="Close"
            size="sm"
            hierarchy="secondary-gray"
            onPress={onClose}
            style={{ flex: 1 }}
          />
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'center',
    padding: Space.xl,
  },
  card: {
    gap: Space.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthText: {
    fontSize: 15,
    fontWeight: '600',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: {
    flexDirection: 'row',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  weekdayText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dayBubble: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  footerRow: {
    flexDirection: 'row',
    gap: Space.md,
  },
});
