/**
 * Driver stack navigator — Open Trips list → Trip detail / Make offer
 */
import { Stack } from 'expo-router';
import { colors } from '@/theme';

export default function DriverStack() {
  return (
    <Stack
      screenOptions={{
        headerShown:         false,
        contentStyle:        { backgroundColor: colors.bg },
        animation:           'slide_from_right',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="[tripId]" />
      <Stack.Screen name="verify" />
    </Stack>
  );
}
