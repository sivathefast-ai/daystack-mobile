import { Eye, EyeOff, Layers, Moon, Sparkles, Sun } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SmartEntryModal } from '@/components/smart-ai/SmartEntryModal';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  privacyMode?: boolean;
  onTogglePrivacy?: () => void;
  rightSlot?: React.ReactNode;
}

export function ScreenHeader({
  title,
  subtitle,
  privacyMode,
  onTogglePrivacy,
  rightSlot,
}: ScreenHeaderProps) {
  const { theme, isDark, themeMode, setThemeMode } = useDaystackTheme();
  const [aiModalOpen, setAiModalOpen] = useState(false);

  const cycleTheme = () => {
    if (themeMode === 'system') setThemeMode(isDark ? 'light' : 'dark');
    else setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  };

  return (
    <>
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.bgPrimary,
            borderBottomColor: theme.borderSecondary,
          },
        ]}
      >
        <View style={styles.leftRow}>
          <View style={[styles.logoBox, { backgroundColor: Palette.brand[600] }]}>
            <Layers size={18} color={Palette.white} />
          </View>
          <View style={styles.titles}>
            <Text numberOfLines={1} style={[styles.title, { color: theme.textPrimary }]}>
              {title}
            </Text>
            {subtitle ? (
              <Text numberOfLines={1} style={[styles.subtitle, { color: theme.textTertiary }]}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => setAiModalOpen(true)}
            accessibilityLabel="Open Smart AI Quick Log"
            style={[
              styles.aiPill,
              {
                backgroundColor: theme.utility.brand.bg,
                borderColor: theme.utility.brand.border,
              },
            ]}
          >
            <Sparkles size={13} color={theme.utility.brand.text} />
            <Text style={[styles.aiText, { color: theme.utility.brand.text }]}>
              AI Log
            </Text>
          </Pressable>

          {onTogglePrivacy ? (
            <Pressable
              onPress={onTogglePrivacy}
              accessibilityLabel="Toggle privacy mode"
              style={[
                styles.iconBtn,
                {
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.borderSecondary,
                },
              ]}
            >
              {privacyMode ? (
                <EyeOff size={16} color={theme.textSecondary} />
              ) : (
                <Eye size={16} color={theme.textSecondary} />
              )}
            </Pressable>
          ) : null}

          <Pressable
            onPress={cycleTheme}
            accessibilityLabel="Toggle theme"
            style={[
              styles.iconBtn,
              {
                backgroundColor: theme.bgSecondary,
                borderColor: theme.borderSecondary,
              },
            ]}
          >
            {isDark ? (
              <Sun size={16} color={theme.textSecondary} />
            ) : (
              <Moon size={16} color={theme.textSecondary} />
            )}
          </Pressable>

          {rightSlot}
        </View>
      </View>

      <SmartEntryModal
        visible={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderBottomWidth: 1,
    gap: Space.md,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    flex: 1,
  },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titles: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  aiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Space.md,
  },
  aiText: {
    fontSize: 12,
    fontWeight: '600',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
