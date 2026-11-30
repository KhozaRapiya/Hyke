/**
 * Rider trip detail — shows route info and all offers for the trip.
 *
 * The rider can accept or decline each pending offer.
 * Once an offer is accepted the trip is booked and all pending offers resolve.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getOpenTrips, getOffersForTrip, respondToOffer } from '@/api/client';
import { useAuthStore } from '@/store/auth';
import { OfferCard } from '@/components/OfferCard';
import { colors, spacing, font, radius, shadow } from '@/theme';

export default function RiderTripDetail() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const router     = useRouter();
  const qc         = useQueryClient();
  const { token }  = useAuthStore();

  // Track which offer is being actioned
  const [actioning, setActioning] = useState<{ id: string; kind: 'accept' | 'decline' } | null>(null);

  // Fetch the trip from the cached open-trips list first
  const { data: trips } = useQuery({
    queryKey: ['trips', 'open'],
    queryFn:  () => getOpenTrips(token!),
    enabled:  !!token,
  });
  const trip = trips?.find((t) => t.id === tripId);

  // Fetch offers for this trip
  const { data: offers, isLoading, refetch } = useQuery({
    queryKey: ['trips', tripId, 'offers'],
    queryFn:  () => getOffersForTrip(token!, tripId),
    enabled:  !!token && !!tripId,
  });

  const { mutate: respond } = useMutation({
    mutationFn: ({ offerId, decision }: { offerId: string; decision: 'accept' | 'decline' }) =>
      respondToOffer(token!, offerId, decision),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['trips'] });
      void qc.invalidateQueries({ queryKey: ['trips', tripId, 'offers'] });
      setActioning(null);
    },
    onError: () => setActioning(null),
  });

  function handleRespond(offerId: string, decision: 'accept' | 'decline') {
    setActioning({ id: offerId, kind: decision });
    respond({ offerId, decision });
  }

  // Format helpers
  function formatZAR(cents: number) { return `R ${(cents / 100).toFixed(0)}`; }
  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString('en-ZA', {
      weekday: 'short', month: 'short', day: 'numeric',
    });
  }
  function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Back bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Trip detail</Text>
        <View style={{ width: 36 }} />
      </View>

      <FlatList
        data={offers ?? []}
        keyExtractor={(o) => o.id}
        ListHeaderComponent={() => (
          <>
            {/* Trip info card */}
            {trip && (
              <View style={[styles.tripCard, shadow.card]}>
                {/* Route */}
                <View style={styles.routeRow}>
                  <View style={styles.dotGrad} />
                  <View style={styles.routeText}>
                    <Text style={styles.city}>{trip.route.originCity}</Text>
                    <Text style={styles.arrow}>→</Text>
                    <Text style={styles.city}>{trip.route.destinationCity}</Text>
                  </View>
                </View>

                {/* Meta */}
                <View style={styles.tripMeta}>
                  <Chip icon="calendar-outline" label={formatDate(trip.route.departureAt)} />
                  <Chip icon="time-outline" label={formatTime(trip.route.departureAt)} />
                  <Chip icon="people-outline" label={`${trip.seatsWanted} seat${trip.seatsWanted > 1 ? 's' : ''}`} />
                </View>

                {/* Offer summary */}
                <View style={styles.priceBand}>
                  <Text style={styles.priceLabel}>Your offer per seat</Text>
                  <Text style={styles.priceValue}>{formatZAR(trip.offerPerSeat.cents)}</Text>
                </View>
              </View>
            )}

            {/* Offers heading */}
            <View style={styles.offersHeader}>
              <Text style={styles.offersTitle}>
                {isLoading ? 'Loading offers…' : `${offers?.length ?? 0} offer${(offers?.length ?? 0) !== 1 ? 's' : ''}`}
              </Text>
              {!isLoading && (
                <TouchableOpacity onPress={() => void refetch()}>
                  <Ionicons name="refresh-outline" size={18} color={colors.textSub} />
                </TouchableOpacity>
              )}
            </View>

            {isLoading && <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.md }} />}
          </>
        )}
        renderItem={({ item }) => (
          <View style={styles.offerWrap}>
            <OfferCard
              offer={item}
              onAccept={() => handleRespond(item.id, 'accept')}
              onDecline={() => handleRespond(item.id, 'decline')}
              accepting={actioning?.id === item.id && actioning.kind === 'accept'}
              declining={actioning?.id === item.id && actioning.kind === 'decline'}
            />
          </View>
        )}
        ListEmptyComponent={() =>
          !isLoading ? (
            <View style={styles.empty}>
              <Ionicons name="hourglass-outline" size={40} color={colors.textMuted} />
              <Text style={styles.emptyText}>Waiting for driver offers</Text>
            </View>
          ) : null
        }
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
      />
    </SafeAreaView>
  );
}

function Chip({ icon, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={chipStyles.chip}>
      <Ionicons name={icon} size={12} color={colors.textSub} />
      <Text style={chipStyles.label}>{label}</Text>
    </View>
  );
}

const chipStyles = StyleSheet.create({
  chip: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             4,
    backgroundColor: colors.surfaceHigh,
    borderRadius:    radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical:   4,
  },
  label: {
    color:    colors.textSub,
    fontSize: font.size.xs,
  },
});

const styles = StyleSheet.create({
  safe: {
    flex:            1,
    backgroundColor: colors.bg,
  },
  topBar: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    padding:         spacing.md,
    paddingTop:      spacing.sm,
  },
  back: {
    width:           36,
    height:          36,
    alignItems:      'center',
    justifyContent:  'center',
  },
  title: {
    color:      colors.text,
    fontSize:   font.size.base,
    fontWeight: font.weight.semibold,
  },
  list: {
    padding:       spacing.md,
    paddingBottom: spacing.xxl,
    gap:           spacing.sm,
  },
  tripCard: {
    backgroundColor: colors.surface,
    borderRadius:    radius.xl,
    padding:         spacing.lg,
    gap:             spacing.md,
    borderWidth:     1,
    borderColor:     colors.border,
    marginBottom:    spacing.md,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           spacing.md,
  },
  dotGrad: {
    width:        14,
    height:       14,
    borderRadius: radius.full,
    backgroundColor: colors.gradStart,
    borderWidth:  3,
    borderColor:  colors.gradEnd,
  },
  routeText: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           spacing.sm,
    flexWrap:      'wrap',
    flex:          1,
  },
  city: {
    color:      colors.text,
    fontSize:   font.size.md,
    fontWeight: font.weight.semibold,
  },
  arrow: {
    color:    colors.textMuted,
    fontSize: font.size.base,
  },
  tripMeta: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           spacing.xs,
  },
  priceBand: {
    flexDirection:   'row',
    justifyContent:  'space-between',
    alignItems:      'center',
    backgroundColor: colors.surfaceHigh,
    borderRadius:    radius.md,
    padding:         spacing.md,
  },
  priceLabel: {
    color:    colors.textSub,
    fontSize: font.size.sm,
  },
  priceValue: {
    color:      colors.text,
    fontSize:   font.size.md,
    fontWeight: font.weight.bold,
  },
  offersHeader: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    marginBottom:    spacing.sm,
  },
  offersTitle: {
    color:      colors.textSub,
    fontSize:   font.size.sm,
    fontWeight: font.weight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  offerWrap: {
    // wrapper for FlatList spacing compat
  },
  empty: {
    alignItems:     'center',
    gap:            spacing.sm,
    paddingVertical: spacing.xl,
  },
  emptyText: {
    color:    colors.textSub,
    fontSize: font.size.base,
  },
});
