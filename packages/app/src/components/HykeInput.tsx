import React from 'react';
import {
  TextInput,
  View,
  Text,
  StyleSheet,
  type TextInputProps,
} from 'react-native';
import { colors, radius, font, spacing } from '@/theme';

interface Props extends TextInputProps {
  label?:   string;
  error?:   string;
  prefix?:  string;
}

export function HykeInput({ label, error, prefix, style, ...rest }: Props) {
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.row, error ? styles.rowError : null]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[styles.input, style]}
          {...rest}
        />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  label: {
    color:      colors.textSub,
    fontSize:   font.size.sm,
    fontWeight: font.weight.medium,
    marginBottom: 2,
  },
  row: {
    flexDirection:   'row',
    alignItems:      'center',
    backgroundColor: colors.surfaceHigh,
    borderRadius:    radius.md,
    borderWidth:     1,
    borderColor:     colors.border,
    paddingHorizontal: spacing.md,
    height:          52,
  },
  rowError: {
    borderColor: colors.error,
  },
  prefix: {
    color:       colors.textSub,
    fontSize:    font.size.base,
    marginRight: spacing.xs,
  },
  input: {
    flex:       1,
    color:      colors.text,
    fontSize:   font.size.base,
    fontWeight: font.weight.regular,
  },
  error: {
    color:    colors.error,
    fontSize: font.size.xs,
    marginTop: 2,
  },
});
