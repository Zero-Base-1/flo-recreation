import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { CyclePrediction } from '@/ml/localPredictor';
import { colors, radii, spacing } from '@/theme/tokens';

interface Props {
  prediction: CyclePrediction;
  isPeriodLoggedToday?: boolean;
  onLogPeriodPress: () => void;
}

const PHASE_LABELS: Record<CyclePrediction['current_phase'], { label: string; color: string }> = {
  menstrual: { label: 'Menstrual Phase', color: colors.primary },
  follicular: { label: 'Follicular Phase', color: colors.primaryDark },
  ovulation: { label: 'Fertile Window', color: colors.fertileTeal },
  luteal: { label: 'Luteal Phase', color: colors.ovulationPurple },
};

export function CycleRing({ prediction, isPeriodLoggedToday, onLogPeriodPress }: Props) {
  const size = 250;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const totalDays = Math.max(21, Math.round(prediction.predicted_cycle_length));
  const progress = Math.min(1, prediction.current_cycle_day / totalDays);
  const strokeDashoffset = circumference * (1 - progress);

  const phaseMeta = PHASE_LABELS[prediction.current_phase];
  const daysUntilPeriod = Math.max(
    0,
    Math.round(
      (new Date(prediction.predicted_period_start + 'T00:00:00Z').getTime() -
        new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z').getTime()) /
        86400000
    )
  );

  return (
    <View style={styles.container}>
      <View style={styles.ringWrap}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={colors.primaryLight}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={phaseMeta.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="none"
            rotation="-90"
            origin={`${size / 2}, ${size / 2}`}
          />
        </Svg>
        <View style={styles.centerContent}>
          <View style={[styles.phaseBadge, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.phaseText, { color: phaseMeta.color }]}>{phaseMeta.label}</Text>
          </View>
          <Text style={styles.cycleDayLabel}>Cycle Day {prediction.current_cycle_day}</Text>
          <Text style={styles.countdown}>
            {daysUntilPeriod === 0
              ? 'Period expected today'
              : `Period in ${daysUntilPeriod} day${daysUntilPeriod === 1 ? '' : 's'}`}
          </Text>
          <Text style={styles.subInfo}>
            Ovulation: {prediction.ovulation_date}
            {prediction.biomarker_ovulation_adjusted ? ' (Biomarker adjusted)' : ''}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.ctaButton, isPeriodLoggedToday && styles.ctaButtonUndo]}
        onPress={onLogPeriodPress}
        activeOpacity={0.85}
      >
        <Text style={[styles.ctaText, isPeriodLoggedToday && styles.ctaTextUndo]}>
          {isPeriodLoggedToday ? 'Undo Period Log' : 'Log Period'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  ringWrap: {
    width: 250,
    height: 250,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  phaseBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.pill,
    marginBottom: 8,
  },
  phaseText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cycleDayLabel: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
  },
  countdown: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
    marginTop: 4,
  },
  subInfo: {
    fontSize: 11,
    color: colors.textLight,
    marginTop: 6,
    textAlign: 'center',
  },
  ctaButton: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: radii.pill,
  },
  ctaButtonUndo: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  ctaText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  ctaTextUndo: {
    color: colors.primaryDark,
  },
});
