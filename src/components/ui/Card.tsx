import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: 'sm' | 'md' | 'lg';
}

export function Card({ children, style, padding = 'md' }: CardProps) {
  const { theme, isDark } = useDaystackTheme();
  const pad =
    padding === 'sm' ? Space.lg : padding === 'lg' ? Space['2xl'] : Space.xl;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.bgPrimary,
          borderColor: theme.borderSecondary,
          padding: pad,
          shadowColor: isDark ? '#000000' : '#101828',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
});
