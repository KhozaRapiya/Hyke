/**
 * Driver home — browse all open trip requests.
 *
 * Shows trips posted by riders. Tapping a trip opens the detail / make-offer screen.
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
import { colors, spacing, font } from '@/theme';

export default function DriverHome() {
  const router        = useRouter();
  const { token, user } = useAuthStore();

  const { data: trips, isLoading, error, refetch } = useQuery({
    queryKey: ['trips', 'open'],
    queryFn:  () => getOpenTrips(token!),
    enabled:  !!token,
  });

  // Drivers see everyone's trips (but can't offer on their own if they ever posted as rider)
  const openTrips = trips ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hey{user?.name ? `, ${user.name.split(' ')[0]}` : ''} 🚗</Text>
          <Text style={styles.heading}>Open Trips</Text>
        </View>
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={() => void refetch()}
          hitSlop={8}
        >
          <Ionicons name="refresh-outline" size={22} color={colors.textSub} />
        </TouchableOpacity>
      </View>

      {/* Sub-heading */}
      {!isLoading && !error && (
        <Text style={styles.sub}>
          {openTrips.length} trip{openTrips.length !== 1 ? 's' : ''} looking for a driver
        </Text>
      )}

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
      ) : openTrips.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="search-outline" size={48} color={colors.textMuted} />
          <Text style={styles.emptyText}>No open trips right now</Text>
          <Text style={styles.emptySub}>Check back soon — riders are posting trips</Text>
        </View>
      ) : (
        <FlatList
          data={openTrips}
          keyExtractor={(t) => t.id}
          renderItem={({ item }) => (
            <TripCard
              trip={item}
              onPress={() => router.push(`/(tabs)/driver/${item.id}`)}
            />
          )}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          onRefresh={() => void refetch()}
          refreshing={isLoading}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex:            1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection:   'row',
    alignItems:      'flex-end',
    justifyContent:  'space-between',
    padding:         spacing.lg,
    paddingBottom:   spacing.md,
  },
  refreshBtn: {
    width:           40,
    height:          40,
    alignItems:      'center',
    justifyContent:  'center',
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
  sub: {
    color:      colors.textMuted,
    fontSize:   font.size.sm,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xs,
  },
  list: {
    padding:       spacing.md,
    paddingBottom: spacing.xxl,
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
});
