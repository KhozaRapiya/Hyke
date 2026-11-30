/**
 * Entry point — redirect to auth or the main tabs based on session state.
 */

import { useEffect } from 'react';
import { Redirect } from 'expo-router';
import { useAuthStore } from '@/store/auth';
import { View, ActivityIndicator } from 'react-native';
import { colors } from '@/theme';

export default function Index() {
  const { token, loading } = useAuthStore();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (token) {
    return <Redirect href="/(tabs)/rider" />;
  }

  return <Redirect href="/auth/phone" />;
}
