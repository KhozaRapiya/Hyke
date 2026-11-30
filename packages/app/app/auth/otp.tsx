/**
 * OTP verification screen.
 *
 * Shows the 6-digit code entry. In dev mode the code arrives as a URL param
 * (_otp) so testers can fill it in without a real SMS.
 * On success: stores JWT → navigates to tabs.
 */

import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { verifyOtp } from '@/api/client';
import { useAuthStore } from '@/store/auth';
import { HykeButton } from '@/components/HykeButton';
import { colors, spacing, font, radius } from '@/theme';

const CODE_LENGTH = 6;

export default function OtpScreen() {
  const { phone, _otp } = useLocalSearchParams<{ phone: string; userId: string; _otp?: string }>();
  const router   = useRouter();
  const signIn   = useAuthStore((s) => s.signIn);

  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [err,    setErr]    = useState('');
  const inputs = useRef<(TextInput | null)[]>([]);

  // Dev helper: pre-fill from URL param
  useEffect(() => {
    if (_otp && _otp.length === CODE_LENGTH) {
      setDigits(_otp.split(''));
    }
  }, [_otp]);

  const { mutate, isPending } = useMutation({
    mutationFn: () => verifyOtp(phone, digits.join('')),
    onSuccess: async ({ token, user }) => {
      await signIn(token, user);
      router.replace(user.role === 'driver' ? '/(tabs)/driver' : '/(tabs)/rider');
    },
    onError: (e) => setErr(e instanceof Error ? e.message : 'Invalid code — try again'),
  });

  function handleDigit(value: string, index: number) {
    if (!/^\d*$/.test(value)) return;
    const next = [...digits];
    next[index] = value.slice(-1);
    setDigits(next);
    setErr('');
    if (value && index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
  }

  function handleKeyDown(e: { nativeEvent: { key: string } }, index: number) {
    if (e.nativeEvent.key === 'Backspace' && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  }

  const isComplete = digits.every((d) => d !== '');

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.container}>
        <Text style={styles.heading}>Enter the code</Text>
        <Text style={styles.sub}>
          {_otp
            ? <>Sent to <Text style={styles.phone}>{phone}</Text></>
            : <>Check your SMS at <Text style={styles.phone}>{phone}</Text> for the code</>
          }
        </Text>

        {/* 6-digit boxes */}
        <View style={styles.boxes}>
          {digits.map((d, i) => (
            <Pressable key={i} onPress={() => inputs.current[i]?.focus()}>
              <TextInput
                ref={(el) => { inputs.current[i] = el; }}
                style={[styles.box, err ? styles.boxError : d ? styles.boxFilled : null]}
                value={d}
                onChangeText={(v) => handleDigit(v, i)}
                onKeyPress={(e) => handleKeyDown(e, i)}
                keyboardType="number-pad"
                maxLength={1}
                selectTextOnFocus
                caretHidden
              />
            </Pressable>
          ))}
        </View>

        {err ? <Text style={styles.error}>{err}</Text> : null}

        <HykeButton
          label="Verify"
          loading={isPending}
          disabled={!isComplete}
          onPress={() => mutate()}
          style={styles.cta}
        />

        <Text style={styles.resend}>
          Didn't receive a code?{' '}
          <Text
            style={styles.resendLink}
            onPress={() => router.back()}
          >
            Resend
          </Text>
        </Text>

        {/* Dev aid: show OTP inline */}
        {!!_otp && (
          <View style={styles.devBadge}>
            <Text style={styles.devText}>Dev — code: {_otp}</Text>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex:    1,
    padding: spacing.lg,
    gap:     spacing.lg,
    justifyContent: 'center',
  },
  heading: {
    color:      colors.text,
    fontSize:   font.size.xl,
    fontWeight: font.weight.bold,
  },
  sub: {
    color:    colors.textSub,
    fontSize: font.size.base,
  },
  phone: {
    color:      colors.text,
    fontWeight: font.weight.semibold,
  },
  boxes: {
    flexDirection:  'row',
    gap:            spacing.sm,
    justifyContent: 'center',
  },
  box: {
    width:           52,
    height:          64,
    borderRadius:    radius.md,
    borderWidth:     1.5,
    borderColor:     colors.border,
    backgroundColor: colors.surfaceHigh,
    color:           colors.text,
    fontSize:        font.size.xxl,
    fontWeight:      font.weight.bold,
    textAlign:       'center',
  },
  boxFilled: {
    borderColor: colors.primary,
  },
  boxError: {
    borderColor: colors.error,
  },
  error: {
    color:    colors.error,
    fontSize: font.size.sm,
    textAlign:'center',
  },
  cta: {
    marginTop: spacing.sm,
  },
  resend: {
    color:    colors.textSub,
    fontSize: font.size.sm,
    textAlign:'center',
  },
  resendLink: {
    color:      colors.primary,
    fontWeight: font.weight.medium,
  },
  devBadge: {
    backgroundColor: colors.warning + '22',
    borderRadius:    radius.sm,
    padding:         spacing.sm,
    borderWidth:     1,
    borderColor:     colors.warning + '55',
    alignSelf:       'center',
  },
  devText: {
    color:    colors.warning,
    fontSize: font.size.xs,
    fontWeight: font.weight.medium,
  },
});
