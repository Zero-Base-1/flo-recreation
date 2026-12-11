import React, { useEffect, useState } from 'react';
import { SafeAreaView, StyleSheet } from 'react-native';
import { apiRequest } from '@/api/client';
import { BduiOnboardingFlow, BduiRenderer } from '@/components/BduiRenderer';
import { useFlo } from '@/context/FloContext';
import { colors } from '@/theme/tokens';

const FALLBACK_BDUI_FLOW: BduiOnboardingFlow = {
  schema_version: '2026.1-local',
  flow_id: 'flo_core_onboarding_v1',
  steps: [
    {
      step_id: 'goal',
      type: 'single_select',
      title: 'What brings you to Flo?',
      subtitle: 'We personalize your cycle ring, insights, and reminders around your goal.',
      field_key: 'goal',
      default_value: 'track_cycle',
      options: [
        { id: 'track_cycle', label: 'Track my cycle', subtitle: 'Predict periods & PMS' },
        { id: 'ttc', label: 'Get pregnant', subtitle: 'Pinpoint ovulation & fertile window' },
        { id: 'understand_body', label: 'Understand my body', subtitle: 'Spot symptom & mood patterns' },
      ],
    },
    {
      step_id: 'last_period',
      type: 'date_picker',
      title: 'When did your last period start?',
      subtitle: 'You can adjust this anytime on the calendar.',
      field_key: 'last_period_start',
      options: [],
    },
    {
      step_id: 'cycle_length',
      type: 'number_stepper',
      title: 'How long is your typical cycle?',
      subtitle: 'Count from day 1 of one period to day 1 of the next.',
      field_key: 'typical_cycle_length',
      min_value: 21,
      max_value: 45,
      default_value: 29,
      options: [],
    },
    {
      step_id: 'age_band',
      type: 'single_select',
      title: 'Which age range are you in?',
      subtitle: 'Helps calibrate our population cycle-length prior.',
      field_key: 'age_band',
      default_value: '20_29',
      options: [
        { id: 'under_20', label: 'Under 20' },
        { id: '20_29', label: '20–29' },
        { id: '30_39', label: '30–39' },
        { id: '40_49', label: '40–49' },
        { id: '50_plus', label: '50+' },
      ],
    },
    {
      step_id: 'privacy_mode',
      type: 'privacy_toggle',
      title: 'Choose your privacy mode',
      subtitle: 'Anonymous Mode uses local encrypted storage + OHTTP relay with zero PII.',
      field_key: 'anonymous_mode',
      default_value: true,
      options: [
        {
          id: 'anonymous',
          label: 'Anonymous Mode (Recommended)',
          subtitle: 'No email, no name, IP-stripped relay requests',
        },
        {
          id: 'standard',
          label: 'Standard Sync Mode',
          subtitle: 'Optional cloud backup across devices',
        },
      ],
    },
  ],
};

export default function OnboardingScreen() {
  const { updateSettings, logPeriodStart } = useFlo();
  const [flow, setFlow] = useState<BduiOnboardingFlow>(FALLBACK_BDUI_FLOW);

  useEffect(() => {
    apiRequest<BduiOnboardingFlow>('/v1/bdui/onboarding', { anonymousMode: false })
      .then(setFlow)
      .catch(() => {
        // Fallback to local BDUI schema when offline
      });
  }, []);

  const handleComplete = async (answers: Record<string, unknown>) => {
    const lastPeriod = String(answers.last_period_start ?? '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(lastPeriod)) {
      await logPeriodStart(lastPeriod);
    }
    await updateSettings({
      onboarded: true,
      goal: String(answers.goal ?? 'track_cycle'),
      age_band: String(answers.age_band ?? '20_29'),
      typical_cycle_length: Number(answers.typical_cycle_length ?? 29),
      anonymous_mode: Boolean(answers.anonymous_mode ?? true),
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <BduiRenderer flow={flow} onComplete={handleComplete} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
});
