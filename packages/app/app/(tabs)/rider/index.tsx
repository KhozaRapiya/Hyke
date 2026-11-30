/**
 * Rider home — list of the rider's own trip requests.
 *
 * Shows open trips only. Tapping a trip opens the detail / offers screen.
 * FAB-style Post Trip button navigates to the form.
 */

import React from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getOpenTrips } from '@/api/client';
import { useAuthStore } from '@/store/auth';
import { TripCard } from '@/components/TripCard';
import { colors, spacing, font, radius } from '@/theme';

export default function RiderHome() {
  const router = useRouter();
  const { token, user } = useAuthStore();

  const { data: allTrips, isLoading, error, refetch } = useQuery({
    queryKey: ['trips', 'open'],
    queryFn:  () => getOpenTrips(token!),
    enabled:  !!token,
  });

  // Show only this rider's own trips on the Rider tab
  const myTrips = allTrips?.filter((t) => t.riderId === user?.id) ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hey{user?.name ? `, ${user.name.split(' ')[0]}` : ''} 👋</Text>
          <Text style={styles.heading}>My Trips</Text>
        </View>
      </View>

      {/* Content */}
      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
      ) : error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Couldn't load trips</Text>
          <TouchableOpacity onPress={() => void refetch()}>
            <Text style={styles.retry}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : myTrips.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="car-outline" size={48} color={colors.textMuted} />
          <Text style={styles.emptyText}>No trips yet</Text>
          <Text style={styles.emptySub}>Post a trip to get driver offers</Text>
        </View>
      ) : (
        <FlatList
          data={myTrips}
          keyExtractor={(t) => t.id}
          renderItem={({ item }) => (
            <TripCard
              trip={item}
              onPress={() => router.push(`/(tabs)/rider/${item.id}`)}
            />
          )}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          onRefresh={() => void refetch()}
          refreshing={isLoading}
        />
      )}

      {/* Post Trip FAB */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.85}
        onPress={() => router.push('/(tabs)/rider/post')}
      >
        <Ionicons name="add" size={28} color="#fff" />
        <Text style={styles.fabLabel}>Post trip</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex:            1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection:  'row',
    alignItems:     'flex-end',
    justifyContent: 'space-between',
    padding:        spacing.lg,
    paddingBottom:  spacing.md,
  },
  greeting: {
    color:    colors.textSub,
    fontSize: font.size.sm,
    marginBottom: 2,
  },
  heading: {
    color:      colors.text,
    fontSize:   font.size.xl,
    fontWeight: font.weight.bold,
  },
  list: {
    padding:     spacing.md,
    paddingBottom: 100,
  },
  empty: {
    flex:           1,
    alignItems:     'center',
    justifyContent: 'center',
    gap:            spacing.sm,
    padding:        spacing.xl,
  },
  emptyText: {
    color:      colors.textSub,
    fontSize:   font.size.base,
    fontWeight: font.weight.medium,
  },
  emptySub: {
    color:    colors.textMuted,
    fontSize: font.size.sm,
    textAlign:'center',
  },
  retry: {
    color:      colors.primary,
    fontSize:   font.size.sm,
    fontWeight: font.weight.medium,
    marginTop:  spacing.xs,
  },
  fab: {
    position:        'absolute',
    bottom:          spacing.xl,
    alignSelf:       'center',
    flexDirection:   'row',
    alignItems:      'center',
    backgroundColor: colors.primary,
    borderRadius:    radius.full,
    paddingHorizontal: spacing.lg,
    paddingVertical:   spacing.sm + 2,
    gap:               spacing.xs,
    // shadow
    shadowColor:    '#6366F1',
    shadowOffset:   { width: 0, height: 6 },
    shadowOpacity:  0.5,
    shadowRadius:   16,
    elevation:      12,
  },
  fabLabel: {
    color:      '#fff',
    fontSize:   font.size.base,
    fontWeight: font.weight.semibold,
  },
});
