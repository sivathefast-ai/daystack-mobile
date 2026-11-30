import {
  Activity,
  Calculator,
  HeartPulse,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { formatLocalDate, getTodayIsoDate } from '@/lib/format';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import {
  addCardioLog,
  deleteBodyWeight,
  deleteCardioLog,
  upsertBodyWeight,
  upsertReadinessLog,
} from '../storage/store';
import type { CardioActivityType, FitnessStoreData } from '../types/fitness';
import {
  calculateEstimated1RM,
  calculatePlatesPerSide,
  formatDurationVerbose,
} from '../utils/fitness';

const CARDIO_ACTIVITIES: CardioActivityType[] = [
  'Running',
  'Cycling',
  'Walking',
  'Rowing',
  'HIIT',
  'Swimming',
];

export function BodyToolsSection({ data }: { data: FitnessStoreData }) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();
  const { weightUnit, distanceUnit } = data.preferences;

  const [bwRaw, setBwRaw] = useState(
    data.bodyWeights[0] ? String(data.bodyWeights[0].weight) : ''
  );

  const [cardioAct, setCardioAct] = useState<CardioActivityType>('Running');
  const [cardioMins, setCardioMins] = useState('25');
  const [cardioDist, setCardioDist] = useState('');

  const todayReady = data.readinessLogs.find((r) => r.date === today);
  const [sleepRaw, setSleepRaw] = useState(
    todayReady?.sleepHours ? String(todayReady.sleepHours) : '7.5'
  );
  const [energy, setEnergy] = useState(todayReady?.energyRating ?? 4);
  const [soreness, setSoreness] = useState(todayReady?.sorenessRating ?? 2);

  const [rmWeight, setRmWeight] = useState('80');
  const [rmReps, setRmReps] = useState('6');
  const [plateTarget, setPlateTarget] = useState('100');

  const est1RM = useMemo(
    () => calculateEstimated1RM(Number(rmWeight) || 0, Number(rmReps) || 0),
    [rmWeight, rmReps]
  );

  const plateBreakdown = useMemo(() => {
    const barWeight =
      weightUnit === 'kg'
        ? data.preferences.barbellWeightKg
        : data.preferences.barbellWeightLbs;
    const avail =
      weightUnit === 'kg'
        ? data.preferences.availablePlatesKg
        : data.preferences.availablePlatesLbs;
    return calculatePlatesPerSide(
      Number(plateTarget) || barWeight,
      barWeight,
      avail
    );
  }, [plateTarget, weightUnit, data.preferences]);

  const saveWeight = () => {
    const num = Number(bwRaw);
    if (!Number.isFinite(num) || num <= 0) return;
    upsertBodyWeight(today, num);
  };

  const saveCardio = () => {
    const mins = Math.max(1, Number(cardioMins) || 20);
    const distNum = Number(cardioDist);
    addCardioLog({
      activity: cardioAct,
      date: today,
      durationSec: Math.round(mins * 60),
      distance:
        Number.isFinite(distNum) && distNum > 0 ? distNum : undefined,
      intensity: 'Moderate',
    });
    setCardioDist('');
  };

  const saveReadiness = () => {
    upsertReadinessLog({
      date: today,
      sleepHours: Math.max(0, Number(sleepRaw) || 7),
      energyRating: energy,
      sorenessRating: soreness,
    });
  };

  return (
    <View style={styles.root}>
      {/* Body Weight */}
      <Card style={styles.card}>
        <View style={styles.rowHeader}>
          <Scale size={17} color={theme.fgBrandPrimary} />
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Body Weight ({weightUnit})
          </Text>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Input
              placeholder={`Today (${weightUnit})`}
              keyboardType="decimal-pad"
              value={bwRaw}
              onChangeText={setBwRaw}
            />
          </View>
          <Button label="Log" size="sm" hierarchy="primary" onPress={saveWeight} />
        </View>
        {data.bodyWeights.slice(0, 4).map((bw) => (
          <View
            key={bw.id}
            style={[
              styles.listRow,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderSecondary,
              },
            ]}
          >
            <Text style={[styles.itemText, { color: theme.textPrimary }]}>
              {bw.weight} {weightUnit}
            </Text>
            <Text style={[styles.tinyText, { color: theme.textTertiary, flex: 1 }]}>
              {formatLocalDate(bw.date)}
            </Text>
            <Pressable onPress={() => deleteBodyWeight(bw.id)} hitSlop={8}>
              <Trash2 size={14} color={theme.textQuaternary} />
            </Pressable>
          </View>
        ))}
      </Card>

      {/* Cardio Logger */}
      <Card style={styles.card}>
        <View style={styles.rowHeader}>
          <Activity size={17} color={theme.utility.success.text} />
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Cardio Log
          </Text>
        </View>
        <View style={styles.wrapRow}>
          {CARDIO_ACTIVITIES.map((act) => {
            const active = cardioAct === act;
            return (
              <Pressable
                key={act}
                onPress={() => setCardioAct(act)}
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
                  {act}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Input
              label="Minutes"
              keyboardType="number-pad"
              value={cardioMins}
              onChangeText={setCardioMins}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label={`Distance (${distanceUnit})`}
              keyboardType="decimal-pad"
              placeholder="Optional"
              value={cardioDist}
              onChangeText={setCardioDist}
            />
          </View>
        </View>
        <Button
          label="Add Cardio Session"
          size="sm"
          hierarchy="secondary-color"
          onPress={saveCardio}
          iconLeading={<Plus size={14} color={theme.utility.brand.text} />}
        />
        {data.cardioLogs.slice(0, 4).map((c) => (
          <View
            key={c.id}
            style={[
              styles.listRow,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderSecondary,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.itemText, { color: theme.textPrimary }]}>
                {c.activity} · {formatDurationVerbose(c.durationSec)}
                {c.distance ? ` · ${c.distance} ${distanceUnit}` : ''}
              </Text>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                {formatLocalDate(c.date)}
              </Text>
            </View>
            <Pressable onPress={() => deleteCardioLog(c.id)} hitSlop={8}>
              <Trash2 size={14} color={theme.textQuaternary} />
            </Pressable>
          </View>
        ))}
      </Card>

      {/* Readiness Check-In */}
      <Card style={styles.card}>
        <View style={styles.rowHeader}>
          <HeartPulse size={17} color={theme.utility.error.text} />
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Today’s Recovery & Readiness
          </Text>
        </View>
        <Input
          label="Sleep Hours"
          keyboardType="decimal-pad"
          value={sleepRaw}
          onChangeText={setSleepRaw}
        />
        <Text style={[styles.tinyText, { color: theme.textSecondary }]}>
          Energy Level ({energy}/5)
        </Text>
        <View style={styles.rowGap}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              onPress={() => setEnergy(n)}
              style={[
                styles.ratingBtn,
                {
                  backgroundColor:
                    energy === n ? theme.utility.success.bg : theme.bgSecondary,
                  borderColor:
                    energy === n
                      ? theme.utility.success.border
                      : theme.borderSecondary,
                },
              ]}
            >
              <Text
                style={{
                  fontWeight: '700',
                  color:
                    energy === n
                      ? theme.utility.success.text
                      : theme.textSecondary,
                }}
              >
                {n}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.tinyText, { color: theme.textSecondary }]}>
          Soreness ({soreness}/5)
        </Text>
        <View style={styles.rowGap}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              onPress={() => setSoreness(n)}
              style={[
                styles.ratingBtn,
                {
                  backgroundColor:
                    soreness === n ? theme.utility.warning.bg : theme.bgSecondary,
                  borderColor:
                    soreness === n
                      ? theme.utility.warning.border
                      : theme.borderSecondary,
                },
              ]}
            >
              <Text
                style={{
                  fontWeight: '700',
                  color:
                    soreness === n
                      ? theme.utility.warning.text
                      : theme.textSecondary,
                }}
              >
                {n}
              </Text>
            </Pressable>
          ))}
        </View>
        <Button
          label={todayReady ? 'Update Readiness' : 'Save Readiness'}
          size="sm"
          hierarchy="primary"
          onPress={saveReadiness}
        />
      </Card>

      {/* 1RM & Plate Calculator */}
      <Card style={styles.card}>
        <View style={styles.rowHeader}>
          <Calculator size={17} color={theme.fgBrandPrimary} />
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            1RM & Barbell Plate Calculator
          </Text>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Input
              label={`Weight (${weightUnit})`}
              keyboardType="decimal-pad"
              value={rmWeight}
              onChangeText={setRmWeight}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label="Reps"
              keyboardType="number-pad"
              value={rmReps}
              onChangeText={setRmReps}
            />
          </View>
        </View>
        <Badge
          label={`Est. 1RM (Epley): ${est1RM} ${weightUnit}`}
          color="brand"
          size="sm"
        />

        <Input
          label={`Target Barbell Load (${weightUnit}, bar ${plateBreakdown.barWeight})`}
          keyboardType="decimal-pad"
          value={plateTarget}
          onChangeText={setPlateTarget}
        />
        <Text style={[styles.tinyText, { color: theme.textSecondary }]}>
          Per side ({plateBreakdown.achievableWeight} {weightUnit} total):{' '}
          {plateBreakdown.perSide.length === 0
            ? 'Empty Bar'
            : plateBreakdown.perSide
                .map((p) => `${p.countPerSide} × ${p.plateWeight}${weightUnit}`)
                .join(' + ')}
        </Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.xl,
  },
  card: {
    gap: Space.md,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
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
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
  },
  itemText: {
    fontSize: 14,
    fontWeight: '600',
  },
  tinyText: {
    fontSize: 12,
  },
  ratingBtn: {
    flex: 1,
    height: 36,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
