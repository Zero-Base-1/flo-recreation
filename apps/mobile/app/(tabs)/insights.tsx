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
import { apiRequest } from '@/api/client';
import { useFlo } from '@/context/FloContext';
import { colors, radii, spacing } from '@/theme/tokens';

interface Finding {
  pattern_id: string;
  title: string;
  severity: string;
  summary: string;
  doctor_questions: string[];
}

export default function InsightsScreen() {
  const { snapshot, prediction } = useFlo();
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);
  const [findings, setFindings] = useState<Finding[] | null>(null);
  const [loading, setLoading] = useState(false);

  const askAssistant = async () => {
    if (!question.trim()) return;
    setLoading(true);
    try {
      const recentSymptoms = Object.values(snapshot.dailyLogs)
        .slice(-5)
        .flatMap((l) => l.symptoms);

      const res = await apiRequest<{ reply: string; provider_used: string }>('/v1/assistant/chat', {
        method: 'POST',
        anonymousMode: snapshot.settings.anonymous_mode,
        body: {
          message: question.trim(),
          cycle_phase: prediction.current_phase,
          cycle_day: prediction.current_cycle_day,
          recent_symptoms: recentSymptoms,
          provider_override: snapshot.settings.llm_provider,
        },
      });
      setReply(res.reply);
      setProviderUsed(res.provider_used);
    } catch {
      setReply(
        `Offline summary: You are on Cycle Day ${prediction.current_cycle_day} (${prediction.current_phase} phase). ` +
          `Start the FastAPI backend + OHTTP relay to enable live Gemini / Local Ollama responses.`
      );
      setProviderUsed('local-offline');
    } finally {
      setLoading(false);
    }
  };

  const runSymptomChecker = async () => {
    setLoading(true);
    try {
      const sorted = [...snapshot.periodStarts].sort();
      const lengths: number[] = [];
      for (let i = 1; i < sorted.length; i++) {
        const diff = Math.round(
          (new Date(sorted[i]).getTime() - new Date(sorted[i - 1]).getTime()) / 86400000
        );
        lengths.push(diff);
      }
      const res = await apiRequest<{ findings: Finding[] }>('/v1/assistant/symptom-checker', {
        method: 'POST',
        anonymousMode: snapshot.settings.anonymous_mode,
        body: {
          cycle_lengths: lengths,
          daily_logs: Object.values(snapshot.dailyLogs),
        },
      });
      setFindings(res.findings);
    } catch {
      setFindings([
        {
          pattern_id: 'offline_preview',
          title: 'Backend Offline',
          severity: 'info',
          summary: 'Start services/api (port 8000) and services/relay (port 8001) to run the clinical-pattern Symptom Checker.',
          doctor_questions: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.pageTitle}>Health Insights & AI</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Symptom Checker</Text>
          <Text style={styles.cardSub}>
            Screens your 90-day logs for irregular cycles, recurring pelvic pain, and PMS patterns.
          </Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={runSymptomChecker} disabled={loading}>
            <Text style={styles.primaryBtnText}>Run Pattern Check</Text>
          </TouchableOpacity>

          {findings?.map((f) => (
            <View key={f.pattern_id} style={styles.findingBox}>
              <Text style={styles.findingTitle}>{f.title}</Text>
              <Text style={styles.findingBody}>{f.summary}</Text>
              {f.doctor_questions.map((q, idx) => (
                <Text key={idx} style={styles.doctorQ}>
                  • Ask OB-GYN: {q}
                </Text>
              ))}
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Flo Health Assistant ({snapshot.settings.llm_provider.toUpperCase()})
          </Text>
          <Text style={styles.cardSub}>
            Ask about your current {prediction.current_phase} phase, symptoms, or fertile window.
          </Text>
          <TextInput
            style={styles.input}
            value={question}
            onChangeText={setQuestion}
            placeholder="e.g. Why am I tired in my luteal phase?"
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={askAssistant} disabled={loading}>
            <Text style={styles.primaryBtnText}>{loading ? 'Thinking...' : 'Ask Assistant'}</Text>
          </TouchableOpacity>

          {reply ? (
            <View style={styles.replyBox}>
              <Text style={styles.replyMeta}>Provider: {providerUsed}</Text>
              <Text style={styles.replyText}>{reply}</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.md, gap: 16, paddingBottom: 36 },
  pageTitle: { fontSize: 24, fontWeight: '800', color: colors.text },
  card: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  cardSub: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  input: {
    backgroundColor: colors.surfaceMuted,
    padding: 12,
    borderRadius: radii.sm,
    fontSize: 14,
    color: colors.text,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: radii.pill,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  findingBox: {
    backgroundColor: colors.primarySoft,
    padding: 12,
    borderRadius: radii.sm,
    gap: 4,
  },
  findingTitle: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
  findingBody: { fontSize: 13, color: colors.text },
  doctorQ: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  replyBox: { backgroundColor: colors.surfaceMuted, padding: 12, borderRadius: radii.sm, gap: 6 },
  replyMeta: { fontSize: 11, fontWeight: '700', color: colors.ovulationPurple },
  replyText: { fontSize: 13, color: colors.text, lineHeight: 19 },
});
