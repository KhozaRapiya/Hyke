import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  type TouchableOpacityProps,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, font, spacing } from '@/theme';

interface Props extends TouchableOpacityProps {
  label:    string;
  loading?: boolean;
  variant?: 'primary' | 'outline' | 'ghost';
}

export function HykeButton({ label, loading, variant = 'primary', style, ...rest }: Props) {
  if (variant === 'primary') {
    return (
      <TouchableOpacity
        {...rest}
        activeOpacity={0.8}
        disabled={loading || rest.disabled}
        style={[styles.base, style]}
      >
        <LinearGradient
          colors={[colors.gradStart, colors.gradEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.labelPrimary}>{label}</Text>}
      </TouchableOpacity>
    );
  }

  if (variant === 'outline') {
    return (
      <TouchableOpacity
        {...rest}
        activeOpacity={0.7}
        disabled={loading || rest.disabled}
        style={[styles.base, styles.outline, style]}
      >
        {loading
          ? <ActivityIndicator color={colors.primary} />
          : <Text style={styles.labelOutline}>{label}</Text>}
      </TouchableOpacity>
    );
  }

  // ghost
  return (
    <TouchableOpacity
      {...rest}
      activeOpacity={0.6}
      disabled={loading || rest.disabled}
      style={[styles.ghost, style]}
    >
      <Text style={styles.labelGhost}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    height:         52,
    borderRadius:   radius.full,
    alignItems:     'center',
    justifyContent: 'center',
    overflow:       'hidden',
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth:     1.5,
    borderColor:     colors.primary,
  },
  ghost: {
    padding:        spacing.sm,
    alignItems:     'center',
    justifyContent: 'center',
  },
  labelPrimary: {
    color:      '#fff',
    fontSize:   font.size.base,
    fontWeight: font.weight.semibold,
    letterSpacing: 0.3,
  },
  labelOutline: {
    color:      colors.primary,
    fontSize:   font.size.base,
    fontWeight: font.weight.semibold,
  },
  labelGhost: {
    color:      colors.textSub,
    fontSize:   font.size.sm,
    fontWeight: font.weight.medium,
  },
});
