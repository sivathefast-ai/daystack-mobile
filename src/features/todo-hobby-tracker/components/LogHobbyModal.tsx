import { Calendar, Star, X } from 'lucide-react-native';
import React, { useState } from 'react';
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
import { CalendarDateModal } from '@/components/ui/CalendarDateModal';
import { Input } from '@/components/ui/Input';
import { formatLocalDate, getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import { logHobbySession } from '../storage/store';
import type { HobbyProfile } from '../types/tracker';

interface LogHobbyModalProps {
  visible: boolean;
  hobby: HobbyProfile | null;
  onClose: () => void;
}

function LogHobbyBody({
  hobby,
  onClose,
}: {
  hobby: HobbyProfile;
  onClose: () => void;
}) {
  const { theme } = useDaystackTheme();
  const [date, setDate] = useState(getTodayIsoDate());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [durationRaw, setDurationRaw] = useState(
    hobby.trackingMode === 'time' ? String(hobby.targetPerSession) : '20'
  );
  const [quantityRaw, setQuantityRaw] = useState(
    hobby.trackingMode === 'quantity'
      ? String(hobby.targetPerSession)
      : hobby.trackingMode === 'habit'
        ? '1'
        : ''
  );
  const [milestoneId, setMilestoneId] = useState<string>(
    hobby.milestones.find((m) => !m.completed)?.id ?? ''
  );
  const [mood, setMood] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [reflection, setReflection] = useState('');

  const handleSave = () => {
    const durationMinutes = Math.max(1, Math.round(Number(durationRaw) || 15));
    const qtyNum = Number(quantityRaw);
    const quantity =
      Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : undefined;

    logHobbySession({
      hobbyId: hobby.id,
      milestoneId: milestoneId || undefined,
      date,
      durationMinutes,
      quantity,
      moodRating: mood,
      reflection: reflection.trim() || undefined,
      source: 'manual',
    });
    onClose();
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
            Log · {hobby.name}
          </Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <X size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Date
            </Text>
            <Pressable
              onPress={() => setCalendarOpen(true)}
              style={[
                styles.dateBtn,
                {
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.borderSecondary,
                },
              ]}
            >
              <Calendar size={15} color={theme.fgBrandPrimary} />
              <Text style={[styles.dateText, { color: theme.textPrimary }]}>
                {formatLocalDate(date)}
              </Text>
            </Pressable>
          </View>

          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <Input
                label="Duration (mins)"
                keyboardType="number-pad"
                value={durationRaw}
                onChangeText={setDurationRaw}
              />
            </View>
            {hobby.trackingMode !== 'time' ? (
              <View style={{ flex: 1 }}>
                <Input
                  label={`Amount (${hobby.unitLabel})`}
                  keyboardType="numeric"
                  value={quantityRaw}
                  onChangeText={setQuantityRaw}
                />
              </View>
            ) : null}
          </View>

          {hobby.milestones.length > 0 ? (
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Count Toward Milestone
              </Text>
              <View style={styles.wrapRow}>
                {hobby.milestones.map((ms) => {
                  const active = milestoneId === ms.id;
                  return (
                    <Pressable
                      key={ms.id}
                      onPress={() => setMilestoneId(active ? '' : ms.id)}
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
                        {ms.title}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Session Enjoyment ({mood}/5)
            </Text>
            <View style={styles.rowGap}>
              {([1, 2, 3, 4, 5] as const).map((rating) => {
                const active = mood >= rating;
                return (
                  <Pressable
                    key={rating}
                    onPress={() => setMood(rating)}
                    style={[
                      styles.moodBtn,
                      {
                        backgroundColor: active
                          ? theme.utility.warning.bg
                          : theme.bgSecondary,
                        borderColor: active
                          ? theme.utility.warning.border
                          : theme.borderSecondary,
                      },
                    ]}
                  >
                    <Star
                      size={16}
                      color={
                        active
                          ? theme.utility.warning.text
                          : theme.textQuaternary
                      }
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Input
            label="Reflection (optional)"
            placeholder="What did you practice or notice?"
            value={reflection}
            onChangeText={setReflection}
            multiline
          />
        </ScrollView>

        <View
          style={[styles.footer, { borderTopColor: theme.borderSecondary }]}
        >
          <Button label="Save Session" hierarchy="primary" onPress={handleSave} style={{ flex: 1 }} />
        </View>
      </View>

      <CalendarDateModal
        visible={calendarOpen}
        selectedDate={date}
        onSelect={setDate}
        onClose={() => setCalendarOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

export function LogHobbyModal({
  visible,
  hobby,
  onClose,
}: LogHobbyModalProps) {
  return (
    <Modal
      visible={visible && Boolean(hobby)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {visible && hobby ? (
        <LogHobbyBody key={hobby.id} hobby={hobby} onClose={onClose} />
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
    maxHeight: '88%',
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
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 10,
  },
  dateText: {
    fontSize: 14,
    fontWeight: '500',
  },
  rowGap: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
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
  moodBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderTopWidth: 1,
  },
});
