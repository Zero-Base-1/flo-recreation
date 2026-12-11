import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFlo } from '@/context/FloContext';
import { colors, radii, spacing } from '@/theme/tokens';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarScreen() {
  const router = useRouter();
  const { snapshot, prediction } = useFlo();
  const now = new Date();
  const [yearMonth, setYearMonth] = useState({ year: now.getFullYear(), month: now.getMonth() });

  const firstDay = new Date(yearMonth.year, yearMonth.month, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(yearMonth.year, yearMonth.month + 1, 0).getDate();

  const cells: (number | null)[] = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const monthLabel = firstDay.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const periodSet = new Set(snapshot.periodStarts);

  const shiftMonth = (delta: number) => {
    const d = new Date(yearMonth.year, yearMonth.month + delta, 1);
    setYearMonth({ year: d.getFullYear(), month: d.getMonth() });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => shiftMonth(-1)} style={styles.navBtn}>
            <Text style={styles.navText}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.title}>{monthLabel}</Text>
          <TouchableOpacity onPress={() => shiftMonth(1)} style={styles.navBtn}>
            <Text style={styles.navText}>›</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS.map((w) => (
            <Text key={w} style={styles.weekLabel}>
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((day, idx) => {
            if (!day) return <View key={`empty-${idx}`} style={styles.cell} />;
            const iso = `${yearMonth.year}-${String(yearMonth.month + 1).padStart(2, '0')}-${String(
              day
            ).padStart(2, '0')}`;
            const isPeriod = periodSet.has(iso) || Boolean(snapshot.dailyLogs[iso]?.flow);
            const isPredPeriod = iso === prediction.predicted_period_start;
            const isOvulation = iso === prediction.ovulation_date;
            const isFertile =
              iso >= prediction.fertile_window_start && iso <= prediction.fertile_window_end;
            const hasLog = Boolean(snapshot.dailyLogs[iso]);

            return (
              <TouchableOpacity
                key={iso}
                style={[
                  styles.cell,
                  isFertile && styles.fertileCell,
                  isPeriod && styles.periodCell,
                  isPredPeriod && styles.predPeriodCell,
                  isOvulation && styles.ovulationCell,
                ]}
                onPress={() => router.push({ pathname: '/log', params: { date: iso } })}
              >
                <Text
                  style={[
                    styles.dayText,
                    (isPeriod || isOvulation) && { color: '#FFFFFF', fontWeight: '800' },
                  ]}
                >
                  {day}
                </Text>
                {hasLog ? <View style={styles.logDot} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.legendCard}>
          <Text style={styles.legendTitle}>Calendar Legend (Tap any day to log)</Text>
          <View style={styles.legendRow}>
            <View style={[styles.swatch, { backgroundColor: colors.primary }]} />
            <Text style={styles.legendText}>Logged Period</Text>
            <View style={[styles.swatch, { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary }]} />
            <Text style={styles.legendText}>Predicted Period</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.swatch, { backgroundColor: colors.fertileSoft }]} />
            <Text style={styles.legendText}>Fertile Window</Text>
            <View style={[styles.swatch, { backgroundColor: colors.ovulationPurple }]} />
            <Text style={styles.legendText}>Est. Ovulation</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.md, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  navText: { fontSize: 22, fontWeight: '700', color: colors.text },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  weekRow: { flexDirection: 'row' },
  weekLabel: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: colors.textLight },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    marginVertical: 2,
  },
  periodCell: { backgroundColor: colors.primary },
  predPeriodCell: { backgroundColor: colors.primarySoft, borderWidth: 1.5, borderColor: colors.primary },
  fertileCell: { backgroundColor: colors.fertileSoft },
  ovulationCell: { backgroundColor: colors.ovulationPurple },
  dayText: { fontSize: 14, fontWeight: '600', color: colors.text },
  logDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.text, marginTop: 2 },
  legendCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  legendTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  swatch: { width: 14, height: 14, borderRadius: 4 },
  legendText: { fontSize: 12, color: colors.textMuted, marginRight: 10 },
});
