import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';

interface InputProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string;
  leadingIcon?: React.ReactNode;
}

export function Input({
  label,
  hint,
  error,
  leadingIcon,
  style,
  ...props
}: InputProps) {
  const { theme } = useDaystackTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? theme.borderError
    : focused
      ? theme.borderBrandSolid
      : theme.borderPrimary;

  return (
    <View style={styles.wrapper}>
      {label ? (
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          {label}
        </Text>
      ) : null}

      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: theme.bgPrimary,
            borderColor,
          },
        ]}
      >
        {leadingIcon ? <View style={styles.icon}>{leadingIcon}</View> : null}
        <TextInput
          placeholderTextColor={theme.textPlaceholder}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[
            styles.input,
            { color: theme.textPrimary },
            style,
          ]}
          {...props}
        />
      </View>

      {error ? (
        <Text style={[styles.hint, { color: theme.textErrorPrimary }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: theme.textQuaternary }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Space.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
    minHeight: 42,
    paddingHorizontal: Space.lg,
  },
  icon: {
    marginRight: Space.md,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: Space.md,
  },
  hint: {
    fontSize: 12,
  },
});
