/**
 * Phone number screen — first step of OTP auth.
 *
 * Accepts a South African mobile number, calls POST /auth/request-otp,
 * then navigates to the OTP screen passing the phone as a param.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useMutation } from '@tanstack/react-query';
import { requestOtp } from '@/api/client';
import { HykeInput } from '@/components/HykeInput';
import { HykeButton } from '@/components/HykeButton';
import { colors, spacing, font, radius } from '@/theme';

export default function PhoneScreen() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [role,  setRole]  = useState<'rider' | 'driver'>('rider');
  const [err,   setErr]   = useState('');

  const { mutate, isPending } = useMutation({
    mutationFn: () => requestOtp(normalise(phone), role),
    onSuccess: (data) => {
      router.push({
        pathname: '/auth/otp',
        params: {
          phone:  normalise(phone),
          userId: data.userId,
          // _otp is only present in non-production — omit when server doesn't send it
          ...(data.otp ? { _otp: data.otp } : {}),
        },
      });
    },
    onError: (e) => setErr(e instanceof Error ? e.message : 'Something went wrong'),
  });

  function normalise(raw: string) {
    // Convert 0XX → +27XX for South African numbers
    const digits = raw.replace(/\D/g, '');
    if (digits.startsWith('0') && digits.length === 10) return '+27' + digits.slice(1);
    if (digits.startsWith('27') && digits.length === 11) return '+' + digits;
    return raw.trim();
  }

  function validate() {
    const n = normalise(phone);
    if (!/^\+\d{10,14}$/.test(n)) {
      setErr('Enter a valid SA mobile number, e.g. 082 123 4567');
      return false;
    }
    setErr('');
    return true;
  }

  function handleContinue() {
    if (validate()) mutate();
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo / wordmark */}
        <View style={styles.header}>
          <LinearGradient
            colors={[colors.gradStart, colors.gradEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.logoGradient}
          >
            <Text style={styles.logoText}>HYKE</Text>
          </LinearGradient>
          <Text style={styles.tagline}>Intercity rides, your way</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <Text style={styles.heading}>Enter your number</Text>
          <Text style={styles.sub}>
            We'll send a one-time code to verify your phone.
          </Text>

          <HykeInput
            label="Mobile number"
            placeholder="082 123 4567"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={(t) => { setPhone(t); setErr(''); }}
            error={err}
            returnKeyType="done"
            onSubmitEditing={handleContinue}
          />

          {/* Role picker */}
          <View style={styles.roleRow}>
            {(['rider', 'driver'] as const).map((r) => (
              <RolePill
                key={r}
                label={r === 'rider' ? '🧳  Rider' : '🚗  Driver'}
                active={role === r}
                onPress={() => setRole(r)}
              />
            ))}
          </View>

          <HykeButton
            label="Continue"
            loading={isPending}
            onPress={handleContinue}
            style={styles.cta}
          />

          <Text style={styles.disclaimer}>
            By continuing you agree to our Terms of Service and Privacy Policy.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function RolePill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <View style={[styles.pill, active && styles.pillActive]}>
      {active && (
        <LinearGradient
          colors={[colors.gradStart, colors.gradEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      <Text
        style={[styles.pillText, active && styles.pillTextActive]}
        onPress={onPress}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow:        1,
    padding:         spacing.lg,
    justifyContent:  'center',
    gap:             spacing.xl,
  },
  header: {
    alignItems: 'center',
    gap:        spacing.sm,
  },
  logoGradient: {
    paddingHorizontal: spacing.lg,
    paddingVertical:   spacing.sm,
    borderRadius:      radius.md,
  },
  logoText: {
    color:         '#fff',
    fontSize:      font.size.hero,
    fontWeight:    font.weight.bold,
    letterSpacing: 8,
  },
  tagline: {
    color:    colors.textSub,
    fontSize: font.size.base,
  },
  form: {
    gap: spacing.md,
  },
  heading: {
    color:      colors.text,
    fontSize:   font.size.xl,
    fontWeight: font.weight.bold,
  },
  sub: {
    color:    colors.textSub,
    fontSize: font.size.base,
    lineHeight: 22,
  },
  roleRow: {
    flexDirection: 'row',
    gap:           spacing.sm,
  },
  pill: {
    flex:            1,
    height:          44,
    borderRadius:    radius.full,
    alignItems:      'center',
    justifyContent:  'center',
    overflow:        'hidden',
    backgroundColor: colors.surfaceHigh,
    borderWidth:     1,
    borderColor:     colors.border,
  },
  pillActive: {
    borderColor: 'transparent',
  },
  pillText: {
    color:      colors.textSub,
    fontSize:   font.size.sm,
    fontWeight: font.weight.medium,
  },
  pillTextActive: {
    color:      '#fff',
    fontWeight: font.weight.semibold,
  },
  cta: {
    marginTop: spacing.sm,
  },
  disclaimer: {
    color:    colors.textMuted,
    fontSize: font.size.xs,
    textAlign:'center',
    lineHeight: 18,
  },
});
