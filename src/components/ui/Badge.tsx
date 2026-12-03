import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space, type BadgeColor } from '@/theme/tokens';

interface BadgeProps {
  label: string;
  color?: BadgeColor;
  size?: 'sm' | 'md';
  dot?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function Badge({
  label,
  color = 'gray',
  size = 'sm',
  dot = false,
  icon,
  style,
}: BadgeProps) {
  const { theme } = useDaystackTheme();
  const palette = theme.utility[color] ?? theme.utility.gray;

  return (
    <View
      style={[
        styles.base,
        size === 'md' ? styles.md : styles.sm,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: palette.text }]} /> : null}
      {icon}
      <Text
        numberOfLines={1}
        style={[
          size === 'md' ? styles.textMd : styles.textSm,
          { color: palette.text, flexShrink: 1 },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: Radius.full,
    borderWidth: 1,
    gap: Space.xs,
  },
  sm: {
    height: 22,
    paddingHorizontal: Space.md,
  },
  md: {
    height: 26,
    paddingHorizontal: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: Radius.full,
  },
  textSm: {
    fontSize: 11,
    fontWeight: '600',
  },
  textMd: {
    fontSize: 12,
    fontWeight: '600',
  },
});
