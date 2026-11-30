/**
 * Rider stack navigator — My Trips list → Trip detail | Post trip
 */
import { Stack } from 'expo-router';
import { colors } from '@/theme';

export default function RiderStack() {
  return (
    <Stack
      screenOptions={{
        headerShown:         false,
        contentStyle:        { backgroundColor: colors.bg },
        animation:           'slide_from_right',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="post"  />
      <Stack.Screen name="[tripId]" />
    </Stack>
  );
}
