import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors, radii, spacing } from '@/theme/tokens';

export interface BduiOption {
  id: string;
  label: string;
  subtitle?: string | null;
}

export interface BduiStep {
  step_id: string;
  type: string;
  title: string;
  subtitle: string;
  field_key: string;
  options: BduiOption[];
  min_value?: number | null;
  max_value?: number | null;
  default_value?: string | number | boolean | null;
}

export interface BduiOnboardingFlow {
  schema_version: string;
  flow_id: string;
  steps: BduiStep[];
}

interface Props {
  flow: BduiOnboardingFlow;
  onComplete: (answers: Record<string, unknown>) => void;
}

export function BduiRenderer({ flow, onComplete }: Props) {
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>(() => {
    const init: Record<string, unknown> = {};
    for (const s of flow.steps) {
      if (s.default_value !== undefined && s.default_value !== null) {
        init[s.field_key] = s.default_value;
      }
    }
    if (!init.last_period_start) {
      const d = new Date();
      d.setDate(d.getDate() - 10);
      init.last_period_start = d.toISOString().slice(0, 10);
    }
    return init;
  });

  const step = flow.steps[stepIdx];
  const progressPct = Math.round(((stepIdx + 1) / flow.steps.length) * 100);

  const setField = (val: unknown) => {
    setAnswers((prev) => ({ ...prev, [step.field_key]: val }));
  };

  const handleNext = () => {
    if (stepIdx < flow.steps.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      onComplete(answers);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
      </View>
      <Text style={styles.stepMeta}>
        Step {stepIdx + 1} of {flow.steps.length} · BDUI v{flow.schema_version}
      </Text>

      <Text style={styles.title}>{step.title}</Text>
      <Text style={styles.subtitle}>{step.subtitle}</Text>

      <View style={styles.body}>
        {(step.type === 'single_select' || step.type === 'privacy_toggle') &&
          step.options.map((opt) => {
            const currentVal = answers[step.field_key];
            const isSelected =
              step.type === 'privacy_toggle'
                ? (opt.id === 'anonymous') === Boolean(currentVal)
                : currentVal === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                style={[styles.optionCard, isSelected && styles.optionCardActive]}
                onPress={() =>
                  setField(step.type === 'privacy_toggle' ? opt.id === 'anonymous' : opt.id)
                }
              >
                <Text style={[styles.optionLabel, isSelected && styles.optionLabelActive]}>
                  {opt.label}
                </Text>
                {opt.subtitle ? <Text style={styles.optionSub}>{opt.subtitle}</Text> : null}
              </TouchableOpacity>
            );
          })}

        {step.type === 'date_picker' && (
          <View style={styles.inputBox}>
            <Text style={styles.inputLabel}>Period Start Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.textInput}
              value={String(answers[step.field_key] ?? '')}
              onChangeText={(txt) => setField(txt)}
              placeholder="YYYY-MM-DD"
            />
          </View>
        )}

        {step.type === 'number_stepper' && (
          <View style={styles.stepperRow}>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => {
                const cur = Number(answers[step.field_key] ?? step.default_value ?? 29);
                const min = step.min_value ?? 21;
                setField(Math.max(min, cur - 1));
              }}
            >
              <Text style={styles.stepperBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.stepperValue}>
              {String(answers[step.field_key] ?? step.default_value ?? 29)} days
            </Text>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => {
                const cur = Number(answers[step.field_key] ?? step.default_value ?? 29);
                const max = step.max_value ?? 45;
                setField(Math.min(max, cur + 1));
              }}
            >
              <Text style={styles.stepperBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        {stepIdx > 0 ? (
          <TouchableOpacity style={styles.backBtn} onPress={() => setStepIdx((i) => i - 1)}>
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}
        <TouchableOpacity style={styles.nextBtn} onPress={handleNext}>
          <Text style={styles.nextText}>
            {stepIdx === flow.steps.length - 1 ? 'Finish Setup' : 'Continue'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg, backgroundColor: colors.bg },
  progressTrack: {
    height: 6,
    backgroundColor: colors.primaryLight,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  progressFill: { height: 6, backgroundColor: colors.primary },
  stepMeta: { fontSize: 12, color: colors.textLight, marginTop: spacing.sm },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginTop: spacing.md },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 20 },
  body: { flex: 1, marginTop: spacing.lg, gap: 12 },
  optionCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  optionCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  optionLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  optionLabelActive: { color: colors.primaryDark },
  optionSub: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  inputBox: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inputLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginBottom: 8 },
  textInput: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radii.lg,
  },
  stepperBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: { fontSize: 24, fontWeight: '700', color: colors.primaryDark },
  stepperValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backBtn: { paddingVertical: 12, paddingHorizontal: 16 },
  backText: { fontSize: 15, fontWeight: '600', color: colors.textMuted },
  nextBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: radii.pill,
  },
  nextText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
