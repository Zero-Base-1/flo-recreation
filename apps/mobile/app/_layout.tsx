import { Stack, useRouter, useSegments } from 'expo-router';
import React, { useEffect } from 'react';
import { FloProvider, useFlo } from '@/context/FloContext';

function RootNavigator() {
  const { loaded, snapshot } = useFlo();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!loaded) return;
    const inOnboarding = segments[0] === 'onboarding';
    if (!snapshot.settings.onboarded && !inOnboarding) {
      router.replace('/onboarding');
    } else if (snapshot.settings.onboarded && inOnboarding) {
      router.replace('/(tabs)');
    }
  }, [loaded, snapshot.settings.onboarded, segments, router]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="log" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <FloProvider>
      <RootNavigator />
    </FloProvider>
  );
}
