import {
  Calculator,
  HeartPulse,
  Plus,
  Ruler,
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
  addBodyMeasurement,
  deleteBodyMeasurement,
  deleteBodyWeight,
  deleteReadinessLog,
  upsertBodyWeight,
  upsertReadinessLog,
} from '../storage/store';
import type { FitnessStoreData } from '../types/fitness';
import {
  calculateEstimated1RM,
  calculatePlatesPerSide,
  generateWarmupSets,
} from '../utils/fitness';

export function BodyToolsSection({ data }: { data: FitnessStoreData }) {
  const { theme } = useDaystackTheme();
  const today = getTodayIsoDate();
  const { weightUnit, measurementUnit } = data.preferences;

  const [bwRaw, setBwRaw] = useState(
    data.bodyWeights[0] ? String(data.bodyWeights[0].weight) : ''
  );

  // Body Measurements
  const [bfRaw, setBfRaw] = useState('');
  const [chestRaw, setChestRaw] = useState('');
  const [waistRaw, setWaistRaw] = useState('');
  const [armRaw, setArmRaw] = useState('');
  const [thighRaw, setThighRaw] = useState('');

  // Readiness
  const todayReady = data.readinessLogs.find((r) => r.date === today);
  const [sleepRaw, setSleepRaw] = useState(
    todayReady?.sleepHours ? String(todayReady.sleepHours) : '7.5'
  );
  const [stepsRaw, setStepsRaw] = useState(
    todayReady?.steps ? String(todayReady.steps) : ''
  );
  const [waterRaw, setWaterRaw] = useState(
    todayReady?.waterLiters ? String(todayReady.waterLiters) : ''
  );
  const [energy, setEnergy] = useState(todayReady?.energyRating ?? 4);
  const [soreness, setSoreness] = useState(todayReady?.sorenessRating ?? 2);

  // Strength Calculators
  const [rmWeight, setRmWeight] = useState('80');
  const [rmReps, setRmReps] = useState('6');
  const [plateTarget, setPlateTarget] = useState('100');

  const est1RM = useMemo(
    () => calculateEstimated1RM(Number(rmWeight) || 0, Number(rmReps) || 0),
    [rmWeight, rmReps]
  );

  const barWeight =
    weightUnit === 'kg'
      ? data.preferences.barbellWeightKg
      : data.preferences.barbellWeightLbs;

  const plateBreakdown = useMemo(() => {
    const avail =
      weightUnit === 'kg'
        ? data.preferences.availablePlatesKg
        : data.preferences.availablePlatesLbs;
    return calculatePlatesPerSide(
      Number(plateTarget) || barWeight,
      barWeight,
      avail
    );
  }, [plateTarget, barWeight, weightUnit, data.preferences]);

  const warmups = useMemo(
    () =>
      generateWarmupSets(
        Number(plateTarget) || barWeight,
        barWeight,
        weightUnit === 'kg' ? 2.5 : 5
      ),
    [plateTarget, barWeight, weightUnit]
  );

  const saveWeight = () => {
    const num = Number(bwRaw);
    if (!Number.isFinite(num) || num <= 0) return;
    upsertBodyWeight(today, num);
  };

  const saveMeasurement = () => {
    const parseOpt = (raw: string) => {
      const n = Number(raw);
      return raw.trim() && Number.isFinite(n) && n > 0 ? n : undefined;
    };
    const bodyFatPct = parseOpt(bfRaw);
    const chest = parseOpt(chestRaw);
    const waist = parseOpt(waistRaw);
    const leftArm = parseOpt(armRaw);
    const thighs = parseOpt(thighRaw);
    if (!bodyFatPct && !chest && !waist && !leftArm && !thighs) return;

    addBodyMeasurement({
      date: today,
      bodyFatPct,
      chest,
      waist,
      leftArm,
      thighs,
    });
    setBfRaw('');
    setChestRaw('');
    setWaistRaw('');
    setArmRaw('');
    setThighRaw('');
  };

  const saveReadiness = () => {
    const st = Number(stepsRaw);
    const wt = Number(waterRaw);
    upsertReadinessLog({
      date: today,
      sleepHours: Math.max(0, Number(sleepRaw) || 7),
      steps: Number.isFinite(st) && st > 0 ? Math.round(st) : undefined,
      waterLiters: Number.isFinite(wt) && wt > 0 ? wt : undefined,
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
        {data.bodyWeights.slice(0, 5).map((bw) => (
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

      {/* Body Measurements */}
      <Card style={styles.card}>
        <View style={styles.rowHeader}>
          <Ruler size={17} color={theme.utility.blue.text} />
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Body Measurements ({measurementUnit})
          </Text>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Input
              label="Body Fat %"
              keyboardType="decimal-pad"
              placeholder="15.0"
              value={bfRaw}
              onChangeText={setBfRaw}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label={`Waist (${measurementUnit})`}
              keyboardType="decimal-pad"
              placeholder="80"
              value={waistRaw}
              onChangeText={setWaistRaw}
            />
          </View>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Input
              label={`Chest (${measurementUnit})`}
              keyboardType="decimal-pad"
              placeholder="100"
              value={chestRaw}
              onChangeText={setChestRaw}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label={`Arms (${measurementUnit})`}
              keyboardType="decimal-pad"
              placeholder="37"
              value={armRaw}
              onChangeText={setArmRaw}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label={`Thighs (${measurementUnit})`}
              keyboardType="decimal-pad"
              placeholder="58"
              value={thighRaw}
              onChangeText={setThighRaw}
            />
          </View>
        </View>
        <Button
          label="Save Measurements"
          size="sm"
          hierarchy="secondary-color"
          onPress={saveMeasurement}
          iconLeading={<Plus size={14} color={theme.utility.brand.text} />}
        />
        {data.bodyMeasurements.slice(0, 4).map((m) => {
          const summary = [
            m.bodyFatPct ? `${m.bodyFatPct}% BF` : null,
            m.waist ? `Waist ${m.waist}` : null,
            m.chest ? `Chest ${m.chest}` : null,
            m.leftArm ? `Arm ${m.leftArm}` : null,
            m.thighs ? `Thigh ${m.thighs}` : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <View
              key={m.id}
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
                  {formatLocalDate(m.date)}
                </Text>
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  {summary || 'Logged'}
                </Text>
              </View>
              <Pressable onPress={() => deleteBodyMeasurement(m.id)} hitSlop={8}>
                <Trash2 size={14} color={theme.textQuaternary} />
              </Pressable>
            </View>
          );
        })}
      </Card>

      {/* Readiness Check-In */}
      <Card style={styles.card}>
        <View style={styles.rowHeader}>
          <HeartPulse size={17} color={theme.utility.error.text} />
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Daily Readiness & Wellness
          </Text>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Input
              label="Sleep (hrs)"
              keyboardType="decimal-pad"
              value={sleepRaw}
              onChangeText={setSleepRaw}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label="Steps"
              keyboardType="number-pad"
              placeholder="8000"
              value={stepsRaw}
              onChangeText={setStepsRaw}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label="Water (L)"
              keyboardType="decimal-pad"
              placeholder="2.5"
              value={waterRaw}
              onChangeText={setWaterRaw}
            />
          </View>
        </View>

        <Text style={[styles.tinyText, { color: theme.textSecondary }]}>
          Energy ({energy}/5)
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

        {data.readinessLogs.slice(0, 3).map((r) => (
          <View
            key={r.id}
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
                {formatLocalDate(r.date)} · {r.sleepHours ?? 0}h sleep
              </Text>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                Energy {r.energyRating ?? '—'}/5 · Soreness {r.sorenessRating ?? '—'}/5
                {r.steps ? ` · ${r.steps.toLocaleString()} steps` : ''}
                {r.waterLiters ? ` · ${r.waterLiters}L` : ''}
              </Text>
            </View>
            <Pressable onPress={() => deleteReadinessLog(r.id)} hitSlop={8}>
              <Trash2 size={14} color={theme.textQuaternary} />
            </Pressable>
          </View>
        ))}
      </Card>

      {/* 1RM, Warm-Up Generator & Plate Calculator */}
      <Card style={styles.card}>
        <View style={styles.rowHeader}>
          <Calculator size={17} color={theme.fgBrandPrimary} />
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            1RM, Warm-Up & Plate Calculator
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

        <Text style={[styles.tinyText, { color: theme.textSecondary, fontWeight: '600' }]}>
          Warm-Up Ramp:
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {warmups.map((w, i) => (
            <Badge
              key={i}
              label={`${w.pctLabel}: ${w.weight}${weightUnit} × ${w.reps}`}
              color="gray"
              size="sm"
            />
          ))}
        </View>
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
