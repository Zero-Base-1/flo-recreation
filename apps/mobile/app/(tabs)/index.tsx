import { useRouter } from 'expo-router';
import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CycleRing } from '@/components/CycleRing';
import { useFlo } from '@/context/FloContext';
import { todayIso } from '@/ml/localPredictor';
import { colors, radii, spacing } from '@/theme/tokens';

export default function TodayScreen() {
  const router = useRouter();
  const { snapshot, prediction, logPeriodStart, removePeriodStart } = useFlo();
  const today = todayIso();
  const todayLog = snapshot.dailyLogs[today];
  const isPeriodLoggedToday = snapshot.periodStarts.includes(today);

  const loggedCount =
    (todayLog?.symptoms.length ?? 0) +
    (todayLog?.moods.length ?? 0) +
    (todayLog?.lifestyle.length ?? 0) +
    (todayLog?.flow ? 1 : 0);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.topBar}>
          <Text style={styles.brand}>Flo</Text>
          <View style={styles.privacyPill}>
            <Text style={styles.privacyText}>
              {snapshot.settings.anonymous_mode ? 'Anonymous Mode' : 'Standard Sync'}
            </Text>
          </View>
        </View>

        <View style={styles.heroCard}>
          <CycleRing
            prediction={prediction}
            isPeriodLoggedToday={isPeriodLoggedToday}
            onLogPeriodPress={() =>
              isPeriodLoggedToday ? removePeriodStart(today) : logPeriodStart(today)
            }
          />
        </View>

        <TouchableOpacity
          style={styles.logCard}
          onPress={() => router.push({ pathname: '/log', params: { date: today } })}
        >
          <View>
            <Text style={styles.cardTitle}>Daily Symptoms & Biomarkers</Text>
            <Text style={styles.cardSub}>
              {loggedCount > 0
                ? `${loggedCount} item(s) logged for today`
                : 'Tap to log cramps, mood, BBT, LH test, or discharge'}
            </Text>
          </View>
          <Text style={styles.plusIcon}>+</Text>
        </TouchableOpacity>

        <View style={styles.infoGrid}>
          <View style={styles.miniCard}>
            <Text style={styles.miniLabel}>Predicted Cycle</Text>
            <Text style={styles.miniValue}>{prediction.predicted_cycle_length} days</Text>
            <Text style={styles.miniSub}>±{prediction.confidence_window_days}d window</Text>
          </View>
          <View style={styles.miniCard}>
            <Text style={styles.miniLabel}>Fertile Window</Text>
            <Text style={styles.miniValue}>{prediction.fertile_window_start.slice(5)}</Text>
            <Text style={styles.miniSub}>to {prediction.fertile_window_end.slice(5)}</Text>
          </View>
        </View>

        {prediction.missed_log_detected ? (
          <View style={styles.noticeCard}>
            <Text style={styles.noticeTitle}>Missed-Log Adjustment Active</Text>
            <Text style={styles.noticeText}>
              Our Bayesian model detected a gap in logged periods and adjusted your baseline without
              skewing your average cycle length.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.md, gap: 14, paddingBottom: 32 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontSize: 26, fontWeight: '900', color: colors.primary },
  privacyPill: {
    backgroundColor: colors.fertileSoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  privacyText: { fontSize: 12, fontWeight: '700', color: colors.fertileTeal },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.md,
    padding: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  cardSub: { fontSize: 13, color: colors.textMuted, marginTop: 3 },
  plusIcon: { fontSize: 28, fontWeight: '700', color: colors.primary },
  infoGrid: { flexDirection: 'row', gap: 12 },
  miniCard: {
    flex: 1,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  miniLabel: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  miniValue: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: 4 },
  miniSub: { fontSize: 12, color: colors.textLight, marginTop: 2 },
  noticeCard: {
    backgroundColor: colors.ovulationSoft,
    padding: spacing.md,
    borderRadius: radii.md,
  },
  noticeTitle: { fontSize: 14, fontWeight: '700', color: colors.ovulationPurple },
  noticeText: { fontSize: 13, color: colors.textMuted, marginTop: 4, lineHeight: 18 },
});
