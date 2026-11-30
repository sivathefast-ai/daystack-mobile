import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';

export type ButtonHierarchy =
  | 'primary'
  | 'secondary-gray'
  | 'secondary-color'
  | 'destructive'
  | 'ghost';

interface ButtonProps {
  label: string;
  onPress: () => void;
  hierarchy?: ButtonHierarchy;
  size?: 'sm' | 'md' | 'lg';
  iconLeading?: React.ReactNode;
  iconTrailing?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  hierarchy = 'primary',
  size = 'md',
  iconLeading,
  iconTrailing,
  disabled = false,
  loading = false,
  fullWidth = false,
  style,
}: ButtonProps) {
  const { theme } = useDaystackTheme();

  const colors = (() => {
    switch (hierarchy) {
      case 'primary':
        return {
          bg: theme.bgBrandSolid,
          border: theme.bgBrandSolid,
          text: theme.textWhite,
        };
      case 'secondary-color':
        return {
          bg: theme.utility.brand.bg,
          border: theme.utility.brand.border,
          text: theme.utility.brand.text,
        };
      case 'destructive':
        return {
          bg: theme.utility.error.bg,
          border: theme.utility.error.border,
          text: theme.utility.error.text,
        };
      case 'ghost':
        return {
          bg: 'transparent',
          border: 'transparent',
          text: theme.textSecondary,
        };
      case 'secondary-gray':
      default:
        return {
          bg: theme.bgPrimary,
          border: theme.borderPrimary,
          text: theme.textSecondary,
        };
    }
  })();

  const heightStyle =
    size === 'sm' ? styles.sm : size === 'lg' ? styles.lg : styles.md;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        heightStyle,
        fullWidth && styles.fullWidth,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          opacity: disabled ? 0.5 : pressed ? 0.82 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.text} />
      ) : (
        <>
          {iconLeading}
          <Text
            numberOfLines={1}
            style={[
              size === 'sm' ? styles.textSm : styles.textMd,
              { color: colors.text },
            ]}
          >
            {label}
          </Text>
          {iconTrailing}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: Space.sm,
  },
  fullWidth: {
    width: '100%',
  },
  sm: {
    height: 36,
    paddingHorizontal: Space.lg,
  },
  md: {
    height: 42,
    paddingHorizontal: Space.xl,
  },
  lg: {
    height: 48,
    paddingHorizontal: Space['2xl'],
  },
  textSm: {
    fontSize: 13,
    fontWeight: '600',
  },
  textMd: {
    fontSize: 14,
    fontWeight: '600',
  },
});
