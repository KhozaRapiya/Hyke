/**
 * Post Trip screen — rider creates a new trip request.
 *
 * Fields:
 *   • Origin city
 *   • Destination city
 *   • Departure date  (YYYY-MM-DD text input)
 *   • Departure time  (HH:MM text input)
 *   • Seats wanted (1-8)
 *   • Offer per seat in Rands (integer, stored as cents)
 *
 * On submit: POST /trips → navigate back to rider index.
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
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { postTrip } from '@/api/client';
import { useAuthStore } from '@/store/auth';
import { HykeInput } from '@/components/HykeInput';
import { HykeButton } from '@/components/HykeButton';
import { colors, spacing, font, radius } from '@/theme';

type Fields = {
  origin:      string;
  destination: string;
  date:        string; // YYYY-MM-DD
  time:        string; // HH:MM
  seats:       string;
  rands:       string; // price per seat in ZAR
};

type FieldErrors = Partial<Record<keyof Fields, string>>;

export default function PostTripScreen() {
  const router      = useRouter();
  const qc          = useQueryClient();
  const { token, user } = useAuthStore();

  const [f, setF] = useState<Fields>({
    origin:      '',
    destination: '',
    date:        '',
    time:        '',
    seats:       '1',
    rands:       '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  const patch = (key: keyof Fields) => (val: string) => {
    setF((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  // ── Seat stepper ──────────────────────────────────────────────────────────
  const seats = parseInt(f.seats, 10) || 1;
  const addSeat = () => seats < 8 && setF((p) => ({ ...p, seats: String(seats + 1) }));
  const subSeat = () => seats > 1 && setF((p) => ({ ...p, seats: String(seats - 1) }));

  // ── Validation ────────────────────────────────────────────────────────────
  function validate(): boolean {
    const e: FieldErrors = {};
    if (!f.origin.trim())                           e.origin = 'Enter origin city';
    if (!f.destination.trim())                      e.destination = 'Enter destination city';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date.trim()))  e.date = 'Use format YYYY-MM-DD';
    if (!/^\d{2}:\d{2}$/.test(f.time.trim()))        e.time = 'Use format HH:MM';
    const r = parseInt(f.rands, 10);
    if (!f.rands || isNaN(r) || r < 1)              e.rands = 'Enter a price (R per seat)';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  // ── Submit ────────────────────────────────────────────────────────────────
  const { mutate, isPending } = useMutation({
    mutationFn: () => {
      const departureAt = new Date(`${f.date.trim()}T${f.time.trim()}:00`).toISOString();
      return postTrip(token!, {
        riderId:            user!.id,
        originCity:         f.origin.trim(),
        destinationCity:    f.destination.trim(),
        departureAt,
        seatsWanted:        seats,
        offerPerSeatCents:  parseInt(f.rands, 10) * 100,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['trips'] });
      router.back();
    },
    onError: (err) => {
      setErrors({ origin: err instanceof Error ? err.message : 'Something went wrong' });
    },
  });

  function handleSubmit() {
    if (validate()) mutate();
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Back header */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Post a trip</Text>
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
          {/* Route section */}
          <SectionLabel text="Route" />
          <HykeInput
            label="From"
            placeholder="Cape Town"
            value={f.origin}
            onChangeText={patch('origin')}
            error={errors.origin}
            returnKeyType="next"
            autoCapitalize="words"
          />
          <HykeInput
            label="To"
            placeholder="Johannesburg"
            value={f.destination}
            onChangeText={patch('destination')}
            error={errors.destination}
            returnKeyType="next"
            autoCapitalize="words"
          />

          {/* When section */}
          <SectionLabel text="When" />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <HykeInput
                label="Date"
                placeholder="2025-02-14"
                value={f.date}
                onChangeText={patch('date')}
                error={errors.date}
                keyboardType="numbers-and-punctuation"
                returnKeyType="next"
                maxLength={10}
              />
            </View>
            <View style={{ flex: 1 }}>
              <HykeInput
                label="Time"
                placeholder="08:00"
                value={f.time}
                onChangeText={patch('time')}
                error={errors.time}
                keyboardType="numbers-and-punctuation"
                returnKeyType="next"
                maxLength={5}
              />
            </View>
          </View>

          {/* Seats section */}
          <SectionLabel text="Seats wanted" />
          <View style={styles.stepper}>
            <TouchableOpacity
              style={[styles.stepBtn, seats <= 1 && styles.stepBtnDisabled]}
              onPress={subSeat}
              disabled={seats <= 1}
            >
              <Ionicons name="remove" size={20} color={seats <= 1 ? colors.textMuted : colors.text} />
            </TouchableOpacity>
            <Text style={styles.stepValue}>{seats}</Text>
            <TouchableOpacity
              style={[styles.stepBtn, seats >= 8 && styles.stepBtnDisabled]}
              onPress={addSeat}
              disabled={seats >= 8}
            >
              <Ionicons name="add" size={20} color={seats >= 8 ? colors.textMuted : colors.text} />
            </TouchableOpacity>
          </View>

          {/* Price section */}
          <SectionLabel text="Your offer" />
          <HykeInput
            label="Per seat (ZAR)"
            placeholder="250"
            prefix="R"
            value={f.rands}
            onChangeText={patch('rands')}
            error={errors.rands}
            keyboardType="number-pad"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />

          {/* Summary pill */}
          {f.rands && parseInt(f.rands, 10) > 0 ? (
            <View style={styles.summary}>
              <Text style={styles.summaryText}>
                Total offer:{' '}
                <Text style={styles.summaryAmount}>
                  R {parseInt(f.rands, 10) * seats}
                </Text>
                {' '}for {seats} seat{seats > 1 ? 's' : ''}
              </Text>
            </View>
          ) : null}

          <HykeButton
            label="Post trip"
            loading={isPending}
            onPress={handleSubmit}
            style={styles.cta}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SectionLabel({ text }: { text: string }) {
  return <Text style={styles.section}>{text}</Text>;
}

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
  scroll: {
    padding:       spacing.lg,
    gap:           spacing.md,
    paddingBottom: spacing.xxl,
  },
  section: {
    color:      colors.textSub,
    fontSize:   font.size.xs,
    fontWeight: font.weight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop:  spacing.xs,
  },
  row: {
    flexDirection: 'row',
    gap:           spacing.sm,
  },
  stepper: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             spacing.md,
    backgroundColor: colors.surfaceHigh,
    borderRadius:    radius.md,
    padding:         spacing.sm,
    alignSelf:       'flex-start',
  },
  stepBtn: {
    width:           40,
    height:          40,
    borderRadius:    radius.md,
    backgroundColor: colors.surface,
    alignItems:      'center',
    justifyContent:  'center',
    borderWidth:     1,
    borderColor:     colors.border,
  },
  stepBtnDisabled: {
    opacity: 0.4,
  },
  stepValue: {
    color:      colors.text,
    fontSize:   font.size.xl,
    fontWeight: font.weight.bold,
    minWidth:   32,
    textAlign:  'center',
  },
  summary: {
    backgroundColor: colors.primary + '18',
    borderRadius:    radius.md,
    padding:         spacing.md,
    borderWidth:     1,
    borderColor:     colors.primary + '44',
  },
  summaryText: {
    color:    colors.textSub,
    fontSize: font.size.sm,
  },
  summaryAmount: {
    color:      colors.text,
    fontWeight: font.weight.semibold,
  },
  cta: {
    marginTop: spacing.md,
  },
});
