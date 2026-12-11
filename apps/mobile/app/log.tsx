import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFlo } from '@/context/FloContext';
import { SYMPTOM_CATEGORIES } from '@/data/symptomsCatalog';
import { todayIso } from '@/ml/localPredictor';
import { colors, radii, spacing } from '@/theme/tokens';

export default function LogModalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const logDate = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : todayIso();

  const { snapshot, saveDailyLog, deleteDailyLog, logPeriodStart, removePeriodStart } = useFlo();
  const existing = snapshot.dailyLogs[logDate];
  const isPeriodLogged = snapshot.periodStarts.includes(logDate);

  const [selectedTags, setSelectedTags] = useState<string[]>([
    ...(existing?.symptoms ?? []),
    ...(existing?.moods ?? []),
    ...(existing?.lifestyle ?? []),
  ]);
  const [flow, setFlow] = useState<string | null>(existing?.flow ?? null);
  const [mucus, setMucus] = useState<string | null>(existing?.cervical_mucus ?? null);
  const [lhTest, setLhTest] = useState<string | null>(existing?.lh_test ?? null);
  const [bbt, setBbt] = useState<string>(existing?.bbt_celsius ? String(existing.bbt_celsius) : '');
  const [notes, setNotes] = useState<string>(existing?.notes ?? '');

  const toggleTag = (id: string) => {
    setSelectedTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async () => {
    const moodIds = new Set(
      SYMPTOM_CATEGORIES.find((c) => c.id === 'moods')?.items.map((i) => i.id) ?? []
    );
    const lifeIds = new Set(
      SYMPTOM_CATEGORIES.find((c) => c.id === 'lifestyle')?.items.map((i) => i.id) ?? []
    );

    const moods = selectedTags.filter((t) => moodIds.has(t));
    const lifestyle = selectedTags.filter((t) => lifeIds.has(t));
    const symptoms = selectedTags.filter((t) => !moodIds.has(t) && !lifeIds.has(t));

    const parsedBbt = bbt.trim() ? Number(bbt.trim()) : null;
    await saveDailyLog({
      log_date: logDate,
      symptoms,
      moods,
      lifestyle,
      flow,
      cervical_mucus: mucus,
      lh_test: lhTest,
      bbt_celsius: parsedBbt && !Number.isNaN(parsedBbt) ? parsedBbt : null,
      notes: notes.trim() || null,
    });

    if (flow && flow !== 'spotting') {
      await logPeriodStart(logDate);
    } else if (isPeriodLogged) {
      await removePeriodStart(logDate);
    }
    router.back();
  };

  const handleClearDay = async () => {
    await deleteDailyLog(logDate);
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.cancel}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Log · {logDate}</Text>
        <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
          <Text style={styles.saveText}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.catTitle}>Basal Body Temperature (BBT °C)</Text>
          <TextInput
            style={styles.input}
            value={bbt}
            onChangeText={setBbt}
            keyboardType="decimal-pad"
            placeholder="e.g. 36.45"
          />
        </View>

        {SYMPTOM_CATEGORIES.map((cat) => (
          <View key={cat.id} style={styles.card}>
            <Text style={styles.catTitle}>{cat.title}</Text>
            <View style={styles.chipWrap}>
              {cat.items.map((item) => {
                let active = false;
                if (cat.id === 'flow') active = flow === item.id;
                else if (cat.id === 'cervical_mucus') active = mucus === item.id;
                else if (cat.id === 'lh_test') active = lhTest === item.id;
                else active = selectedTags.includes(item.id);

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      if (cat.id === 'flow') setFlow(flow === item.id ? null : item.id);
                      else if (cat.id === 'cervical_mucus') setMucus(mucus === item.id ? null : item.id);
                      else if (cat.id === 'lh_test') setLhTest(lhTest === item.id ? null : item.id);
                      else toggleTag(item.id);
                    }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}

        <View style={styles.card}>
          <Text style={styles.catTitle}>Notes</Text>
          <TextInput
            style={[styles.input, { minHeight: 72 }]}
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="Optional daily notes..."
          />
        </View>

        {(existing || isPeriodLogged) ? (
          <TouchableOpacity style={styles.clearBtn} onPress={handleClearDay}>
            <Text style={styles.clearBtnText}>Clear / Undo All Logs for {logDate}</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cancel: { fontSize: 15, color: colors.textMuted, fontWeight: '600' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  saveBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  saveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  scroll: { padding: spacing.md, gap: 14, paddingBottom: 40 },
  card: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  chipActive: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary },
  chipText: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  chipTextActive: { color: colors.primaryDark },
  input: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    padding: 10,
    fontSize: 15,
    color: colors.text,
  },
  clearBtn: {
    paddingVertical: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.danger,
    alignItems: 'center',
  },
  clearBtnText: {
    color: colors.danger,
    fontWeight: '700',
    fontSize: 14,
  },
});
