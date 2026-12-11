import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useFlo } from '@/context/FloContext';
import { colors, radii, spacing } from '@/theme/tokens';

const PROVIDERS: { id: 'offline' | 'gemini' | 'ollama'; label: string; desc: string }[] = [
  { id: 'offline', label: 'Offline Rule-Based', desc: 'Zero external calls, deterministic guidance' },
  { id: 'gemini', label: 'Google Gemini', desc: 'Requires GEMINI_API_KEY on backend' },
  { id: 'ollama', label: 'Local LLM (Ollama)', desc: 'Runs locally via OpenAI-compatible API' },
];

export default function SettingsScreen() {
  const { snapshot, updateSettings, resetAllData } = useFlo();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.pageTitle}>Privacy & AI Settings</Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.cardTitle}>Anonymous Mode (OHTTP Relay)</Text>
              <Text style={styles.cardSub}>
                Stores health data locally with a device key and routes API requests through the
                IP-stripping OHTTP relay with zero PII.
              </Text>
            </View>
            <Switch
              value={snapshot.settings.anonymous_mode}
              onValueChange={(val) => updateSettings({ anonymous_mode: val })}
              trackColor={{ true: colors.fertileTeal }}
            />
          </View>
          <Text style={styles.metaText}>Active ID: {snapshot.settings.anon_id}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>AI Health Assistant Provider</Text>
          <Text style={styles.cardSub}>Switch anytime between Gemini, Local LLM (Ollama), or Offline.</Text>
          <View style={{ gap: 8, marginTop: 8 }}>
            {PROVIDERS.map((p) => {
              const active = snapshot.settings.llm_provider === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.providerCard, active && styles.providerActive]}
                  onPress={() => updateSettings({ llm_provider: p.id })}
                >
                  <Text style={[styles.providerLabel, active && { color: colors.primaryDark }]}>
                    {p.label}
                  </Text>
                  <Text style={styles.providerDesc}>{p.desc}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <TouchableOpacity style={styles.dangerBtn} onPress={resetAllData}>
          <Text style={styles.dangerText}>Wipe Local Data & Re-run Onboarding</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.md, gap: 16 },
  pageTitle: { fontSize: 24, fontWeight: '800', color: colors.text },
  card: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  cardSub: { fontSize: 13, color: colors.textMuted, marginTop: 3, lineHeight: 18 },
  metaText: { fontSize: 12, color: colors.textLight, marginTop: 4 },
  providerCard: {
    padding: 12,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  providerActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  providerLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
  providerDesc: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  dangerBtn: {
    paddingVertical: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.danger,
    alignItems: 'center',
  },
  dangerText: { color: colors.danger, fontWeight: '700', fontSize: 14 },
});
