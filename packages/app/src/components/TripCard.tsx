import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, font, shadow } from '@/theme';
import type { ApiTrip } from '@/api/client';

interface Props {
  trip:    ApiTrip;
  onPress: () => void;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' }) +
    ' · ' + d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
}

function formatZAR(cents: number) {
  return `R ${(cents / 100).toFixed(0)}`;
}

export function TripCard({ trip, onPress }: Props) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={[styles.card, shadow.card]}>
      {/* Route row */}
      <View style={styles.routeRow}>
        <View style={styles.cityDot}>
          <LinearGradient colors={[colors.gradStart, colors.gradEnd]} style={styles.dot} />
          <Text style={styles.city}>{trip.route.originCity}</Text>
        </View>
        <View style={styles.line} />
        <View style={styles.cityDot}>
          <View style={styles.dotOutline} />
          <Text style={styles.city}>{trip.route.destinationCity}</Text>
        </View>
      </View>

      {/* Meta row */}
      <View style={styles.meta}>
        <Text style={styles.metaText}>{formatDate(trip.route.departureAt)}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{trip.seatsWanted} seat{trip.seatsWanted !== 1 ? 's' : ''}</Text>
        </View>
      </View>

      {/* Price row */}
      <View style={styles.priceRow}>
        <Text style={styles.priceLabel}>Offer per seat</Text>
        <Text style={styles.price}>{formatZAR(trip.offerPerSeat.cents)}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius:    radius.lg,
    padding:         spacing.md,
    borderWidth:     1,
    borderColor:     colors.border,
    gap:             spacing.sm,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           spacing.sm,
  },
  cityDot: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           spacing.xs,
    flex:          1,
  },
  dot: {
    width:        10,
    height:       10,
    borderRadius: radius.full,
  },
  dotOutline: {
    width:        10,
    height:       10,
    borderRadius: radius.full,
    borderWidth:  2,
    borderColor:  colors.gradEnd,
  },
  line: {
    width:           1,
    height:          20,
    backgroundColor: colors.border,
    marginHorizontal: spacing.xs,
  },
  city: {
    color:      colors.text,
    fontSize:   font.size.base,
    fontWeight: font.weight.semibold,
    flex:       1,
  },
  meta: {
    flexDirection: 'row',
    alignItems:    'center',
    justifyContent:'space-between',
  },
  metaText: {
    color:    colors.textSub,
    fontSize: font.size.sm,
  },
  badge: {
    backgroundColor: colors.surfaceHigh,
    borderRadius:    radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical:   2,
  },
  badgeText: {
    color:    colors.textSub,
    fontSize: font.size.xs,
    fontWeight: font.weight.medium,
  },
  priceRow: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    paddingTop:     spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  priceLabel: {
    color:    colors.textSub,
    fontSize: font.size.sm,
  },
  price: {
    color:      colors.text,
    fontSize:   font.size.md,
    fontWeight: font.weight.bold,
  },
});
