import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, spacing, radius, font, shadow } from '@/theme';
import type { ApiOffer } from '@/api/client';

interface Props {
  offer:        ApiOffer;
  onAccept?:    () => void;
  onDecline?:   () => void;
  accepting?:   boolean;
  declining?:   boolean;
  readonly?:    boolean;
}

function formatZAR(cents: number) {
  return `R ${(cents / 100).toFixed(0)}`;
}

function timeLeft(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'Expired';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${mins}m left`;
  return `${Math.floor(mins / 60)}h left`;
}

export function OfferCard({ offer, onAccept, onDecline, accepting, declining, readonly }: Props) {
  const statusColor = offer.status === 'pending'
    ? colors.warning
    : offer.status === 'accepted'
    ? colors.success
    : colors.textSub;

  return (
    <View style={[styles.card, shadow.card]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.price}>{formatZAR(offer.pricePerSeat.cents)}/seat</Text>
          <Text style={styles.meta}>
            {offer.seatsOffered} seat{offer.seatsOffered !== 1 ? 's' : ''}{offer.isCounter ? '  ·  Counter-offer' : ''}
          </Text>
        </View>
        <View style={styles.rightCol}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.status, { color: statusColor }]}>
            {offer.status.charAt(0).toUpperCase() + offer.status.slice(1)}
          </Text>
          <Text style={styles.expiry}>{timeLeft(offer.expiresAt)}</Text>
        </View>
      </View>

      {!readonly && offer.status === 'pending' && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.btn, styles.declineBtn]}
            onPress={onDecline}
            disabled={accepting || declining}
            activeOpacity={0.7}
          >
            <Text style={styles.declineTxt}>{declining ? 'Declining…' : 'Decline'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btn, styles.acceptBtn]}
            onPress={onAccept}
            disabled={accepting || declining}
            activeOpacity={0.8}
          >
            <Text style={styles.acceptTxt}>{accepting ? 'Accepting…' : 'Accept'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius:    radius.lg,
    padding:         spacing.md,
    borderWidth:     1,
    borderColor:     colors.border,
    gap:             spacing.md,
  },
  header: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    alignItems:     'flex-start',
  },
  price: {
    color:      colors.text,
    fontSize:   font.size.xl,
    fontWeight: font.weight.bold,
  },
  meta: {
    color:    colors.textSub,
    fontSize: font.size.sm,
    marginTop: 2,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap:        2,
  },
  statusDot: {
    width:        8,
    height:       8,
    borderRadius: radius.full,
  },
  status: {
    fontSize:   font.size.sm,
    fontWeight: font.weight.medium,
  },
  expiry: {
    color:    colors.textMuted,
    fontSize: font.size.xs,
  },
  actions: {
    flexDirection: 'row',
    gap:           spacing.sm,
  },
  btn: {
    flex:           1,
    height:         44,
    borderRadius:   radius.full,
    alignItems:     'center',
    justifyContent: 'center',
  },
  declineBtn: {
    borderWidth:  1,
    borderColor:  colors.border,
  },
  acceptBtn: {
    backgroundColor: colors.primary,
  },
  declineTxt: {
    color:      colors.textSub,
    fontWeight: font.weight.medium,
    fontSize:   font.size.sm,
  },
  acceptTxt: {
    color:      '#fff',
    fontWeight: font.weight.semibold,
    fontSize:   font.size.sm,
  },
});
