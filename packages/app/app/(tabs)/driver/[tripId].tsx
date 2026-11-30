/**
 * Driver trip detail — view a rider's trip and submit an offer.
 *
 * Shows:
 *   • Trip route, date, seats wanted, rider's offer per seat
 *   • Make Offer form:  price/seat and seats available
 *   • List of the driver's existing offers on this trip (if any)
 *
 * One-round negotiation: driver can mark an offer as a counter-offer
 * if they want to propose different terms.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getOpenTrips, getOffersForTrip, makeOffer } from '@/api/client';
import { useAuthStore } from '@/store/auth';
import { OfferCard } from '@/components/OfferCard';
import { HykeInput } from '@/components/HykeInput';
import { HykeButton } from '@/components/HykeButton';
import { colors, spacing, font, radius, shadow } from '@/theme';

export default function DriverTripDetail() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const router     = useRouter();
  const qc         = useQueryClient();
  const { token, user } = useAuthStore();

  // Offer form state
  const [rands,     setRands]     = useState('');
  const [seats,     setSeats]     = useState('1');
  const [isCounter, setIsCounter] = useState(false);
  const [formErr,   setFormErr]   = useState('');

  // ── Fetch trip ─────────────────────────────────────────────────────────────
  const { data: trips, isLoading: tripsLoading } = useQuery({
    queryKey: ['trips', 'open'],
    queryFn:  () => getOpenTrips(token!),
    enabled:  !!token,
  });
  const trip = trips?.find((t) => t.id === tripId);

  // ── Fetch existing offers ──────────────────────────────────────────────────
  const { data: allOffers, isLoading: offersLoading, refetch } = useQuery({
    queryKey: ['trips', tripId, 'offers'],
    queryFn:  () => getOffersForTrip(token!, tripId),
    enabled:  !!token && !!tripId,
  });

  // Offers this driver already made on this trip
  const myOffers = allOffers?.filter((o) => o.driverId === user?.id) ?? [];
  const hasOpenOffer = myOffers.some((o) => o.status === 'pending');

  // ── Make offer ─────────────────────────────────────────────────────────────
  const { mutate: submitOffer, isPending } = useMutation({
    mutationFn: () => {
      const r = parseInt(rands, 10);
      const s = parseInt(seats, 10);
      return makeOffer(token!, tripId, {
        driverId:          user!.id,
        pricePerSeatCents: r * 100,
        seatsOffered:      s,
        isCounter,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['trips', tripId, 'offers'] });
      setRands('');
      setSeats('1');
      setIsCounter(false);
    },
    onError: (err) => setFormErr(err instanceof Error ? err.message : 'Something went wrong'),
  });

  function handleSubmit() {
    const r = parseInt(rands, 10);
    const s = parseInt(seats, 10);
    if (!rands || isNaN(r) || r < 1) { setFormErr('Enter a price per seat'); return; }
    if (!seats || isNaN(s) || s < 1) { setFormErr('Enter seats offered'); return; }
    setFormErr('');
    submitOffer();
  }

  // ── Format helpers ─────────────────────────────────────────────────────────
  function formatZAR(cents: number) { return `R ${(cents / 100).toFixed(0)}`; }
  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString('en-ZA', {
      weekday: 'short', month: 'short', day: 'numeric',
    });
  }
  function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
  }

  const seatsNum = parseInt(seats, 10) || 1;
  const randsNum = parseInt(rands, 10) || 0;

  if (tripsLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xxl }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Back bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>Make an offer</Text>
        <View style={{ width: 36 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Trip card ── */}
          {trip && (
            <View style={[styles.tripCard, shadow.card]}>
              {/* Route */}
              <View style={styles.routeRow}>
                <LinearGradient
                  colors={[colors.gradStart, colors.gradEnd]}
                  style={styles.dotGrad}
                />
                <View style={styles.routeText}>
                  <Text style={styles.city}>{trip.route.originCity}</Text>
                  <Ionicons name="arrow-forward" size={14} color={colors.textMuted} />
                  <Text style={styles.city}>{trip.route.destinationCity}</Text>
                </View>
              </View>

              {/* Meta row */}
              <View style={styles.metaRow}>
                <MetaChip icon="calendar-outline" label={formatDate(trip.route.departureAt)} />
                <MetaChip icon="time-outline"     label={formatTime(trip.route.departureAt)} />
                <MetaChip icon="people-outline"   label={`${trip.seatsWanted} seat${trip.seatsWanted > 1 ? 's' : ''} needed`} />
              </View>

              {/* Rider's offer band */}
              <View style={styles.riderOffer}>
                <Text style={styles.riderOfferLabel}>Rider's offer</Text>
                <Text style={styles.riderOfferPrice}>{formatZAR(trip.offerPerSeat.cents)}/seat</Text>
              </View>
            </View>
          )}

          {/* ── Make offer form ── */}
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Your offer</Text>

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <HykeInput
                  label="Price / seat (ZAR)"
                  prefix="R"
                  placeholder="300"
                  value={rands}
                  onChangeText={(v) => { setRands(v); setFormErr(''); }}
                  keyboardType="number-pad"
                  returnKeyType="done"
                />
              </View>
              <View style={{ flex: 1 }}>
                <HykeInput
                  label="Seats offered"
                  placeholder="1"
                  value={seats}
                  onChangeText={(v) => { setSeats(v); setFormErr(''); }}
                  keyboardType="number-pad"
                  returnKeyType="done"
                />
              </View>
            </View>

            {/* Counter-offer toggle */}
            <TouchableOpacity
              style={styles.counterToggle}
              onPress={() => setIsCounter((p) => !p)}
              activeOpacity={0.7}
            >
              <View style={[styles.checkbox, isCounter && styles.checkboxChecked]}>
                {isCounter && <Ionicons name="checkmark" size={12} color="#fff" />}
              </View>
              <View>
                <Text style={styles.counterLabel}>Mark as counter-offer</Text>
                <Text style={styles.counterSub}>Use if you're proposing different terms to the rider</Text>
              </View>
            </TouchableOpacity>

            {/* Total */}
            {randsNum > 0 && (
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Your total earning</Text>
                <Text style={styles.totalValue}>R {randsNum * seatsNum}</Text>
              </View>
            )}

            {formErr ? <Text style={styles.formErr}>{formErr}</Text> : null}

            <HykeButton
              label={hasOpenOffer ? 'Update offer' : 'Send offer'}
              loading={isPending}
              disabled={hasOpenOffer}
              onPress={handleSubmit}
            />

            {hasOpenOffer && (
              <Text style={styles.hasOffer}>
                You already have a pending offer — wait for the rider to respond.
              </Text>
            )}
          </View>

          {/* ── My offers on this trip ── */}
          {myOffers.length > 0 && (
            <View style={styles.myOffersSection}>
              <View style={styles.myOffersHeader}>
                <Text style={styles.myOffersTitle}>Your offers</Text>
                <TouchableOpacity onPress={() => void refetch()} hitSlop={8}>
                  <Ionicons name="refresh-outline" size={16} color={colors.textSub} />
                </TouchableOpacity>
              </View>
              {offersLoading && <ActivityIndicator color={colors.primary} />}
              {myOffers.map((o) => (
                <OfferCard key={o.id} offer={o} readonly />
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function MetaChip({ icon, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={metaStyles.chip}>
      <Ionicons name={icon} size={12} color={colors.textSub} />
      <Text style={metaStyles.label}>{label}</Text>
    </View>
  );
}

const metaStyles = StyleSheet.create({
  chip: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               4,
    backgroundColor:   colors.surfaceHigh,
    borderRadius:      radius.full,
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
  navTitle: {
    color:      colors.text,
    fontSize:   font.size.base,
    fontWeight: font.weight.semibold,
  },
  scroll: {
    padding:       spacing.md,
    gap:           spacing.md,
    paddingBottom: spacing.xxl,
  },

  // Trip card
  tripCard: {
    backgroundColor: colors.surface,
    borderRadius:    radius.xl,
    padding:         spacing.lg,
    gap:             spacing.md,
    borderWidth:     1,
    borderColor:     colors.border,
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
  metaRow: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           spacing.xs,
  },
  riderOffer: {
    flexDirection:   'row',
    justifyContent:  'space-between',
    alignItems:      'center',
    backgroundColor: colors.surfaceHigh,
    borderRadius:    radius.md,
    padding:         spacing.md,
  },
  riderOfferLabel: {
    color:    colors.textSub,
    fontSize: font.size.sm,
  },
  riderOfferPrice: {
    color:      colors.text,
    fontSize:   font.size.md,
    fontWeight: font.weight.bold,
  },

  // Form card
  formCard: {
    backgroundColor: colors.surface,
    borderRadius:    radius.xl,
    padding:         spacing.lg,
    gap:             spacing.md,
    borderWidth:     1,
    borderColor:     colors.border,
  },
  formTitle: {
    color:      colors.text,
    fontSize:   font.size.base,
    fontWeight: font.weight.semibold,
  },
  row: {
    flexDirection: 'row',
    gap:           spacing.sm,
  },
  counterToggle: {
    flexDirection: 'row',
    alignItems:    'flex-start',
    gap:           spacing.sm,
  },
  checkbox: {
    width:           22,
    height:          22,
    borderRadius:    radius.sm,
    borderWidth:     1.5,
    borderColor:     colors.border,
    alignItems:      'center',
    justifyContent:  'center',
    marginTop:       1,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor:     colors.primary,
  },
  counterLabel: {
    color:      colors.text,
    fontSize:   font.size.sm,
    fontWeight: font.weight.medium,
  },
  counterSub: {
    color:    colors.textMuted,
    fontSize: font.size.xs,
    marginTop: 2,
  },
  totalRow: {
    flexDirection:   'row',
    justifyContent:  'space-between',
    alignItems:      'center',
    backgroundColor: colors.primary + '18',
    borderRadius:    radius.md,
    padding:         spacing.md,
    borderWidth:     1,
    borderColor:     colors.primary + '44',
  },
  totalLabel: {
    color:    colors.textSub,
    fontSize: font.size.sm,
  },
  totalValue: {
    color:      colors.text,
    fontSize:   font.size.md,
    fontWeight: font.weight.bold,
  },
  formErr: {
    color:    colors.error,
    fontSize: font.size.sm,
    textAlign:'center',
  },
  hasOffer: {
    color:    colors.textSub,
    fontSize: font.size.xs,
    textAlign:'center',
  },

  // My offers section
  myOffersSection: {
    gap: spacing.sm,
  },
  myOffersHeader: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    marginBottom:    spacing.xs,
  },
  myOffersTitle: {
    color:      colors.textSub,
    fontSize:   font.size.xs,
    fontWeight: font.weight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
});
