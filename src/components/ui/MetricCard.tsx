import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space } from '@/theme/tokens';
import { Card } from './Card';

interface MetricCardProps {
  label: string;
  value: string;
  supportingText?: string;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function MetricCard({
  label,
  value,
  supportingText,
  icon,
  footer,
  style,
}: MetricCardProps) {
  const { theme } = useDaystackTheme();

  return (
    <Card style={[styles.container, style]}>
      <View style={styles.headerRow}>
        <Text
          numberOfLines={1}
          style={[styles.label, { color: theme.textTertiary }]}
        >
          {label}
        </Text>
        {icon ? (
          <View
            style={[
              styles.iconBox,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderSecondary,
              },
            ]}
          >
            {icon}
          </View>
        ) : null}
      </View>

      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.value, { color: theme.textPrimary }]}
      >
        {value}
      </Text>

      {supportingText ? (
        <Text
          numberOfLines={2}
          style={[styles.supporting, { color: theme.textTertiary }]}
        >
          {supportingText}
        </Text>
      ) : null}

      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Space.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  supporting: {
    fontSize: 12,
    lineHeight: 16,
  },
  footer: {
    marginTop: Space.sm,
  },
});
