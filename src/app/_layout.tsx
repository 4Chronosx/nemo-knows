import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { colors } from '@/theme/colors';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.sea },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: '800' },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.bg },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="paste" options={{ title: 'Type or paste' }} />
        <Stack.Screen name="result" options={{ title: 'Result' }} />
        <Stack.Screen name="saved/[id]" options={{ title: 'Saved scan' }} />
        <Stack.Screen name="barcode-not-found" options={{ title: 'Not found' }} />
        <Stack.Screen name="label-photo" options={{ title: 'Photo of ingredients' }} />
      </Stack>
    </>
  );
}
