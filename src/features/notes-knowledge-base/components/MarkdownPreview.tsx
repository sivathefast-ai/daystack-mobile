import { Check, Square } from 'lucide-react-native';
import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Radius, Space, type BadgeColor } from '@/theme/tokens';
import {
  parseMarkdownBlocks,
  type CalloutKind,
} from '../utils/markdown';

interface MarkdownPreviewProps {
  content: string;
  onToggleChecklist?: (lineIndex: number) => void;
  onPressWikiLink?: (targetTitle: string) => void;
}

const CALLOUT_COLORS: Record<CalloutKind, BadgeColor> = {
  NOTE: 'blue',
  TIP: 'success',
  IMPORTANT: 'brand',
  WARNING: 'warning',
  CAUTION: 'error',
};

const INLINE_TOKEN_RE =
  /(\[\[[^[\]]+?\]\]|\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|~~[^~\n]+?~~|`[^`\n]+?`)/g;

function InlineMarkdownText({
  text,
  style,
  onPressWikiLink,
}: {
  text: string;
  style?: object;
  onPressWikiLink?: (targetTitle: string) => void;
}) {
  const { theme } = useDaystackTheme();
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let keyIdx = 0;

  const regex = new RegExp(INLINE_TOKEN_RE.source, 'g');
  let match = regex.exec(text);
  while (match !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    keyIdx += 1;

    if (token.startsWith('[[') && token.endsWith(']]')) {
      const inner = token.slice(2, -2);
      const [rawTarget, alias] = inner.split('|');
      const target = rawTarget.trim();
      const label = alias?.trim() || target;
      parts.push(
        <Text
          key={`wiki-${keyIdx}`}
          onPress={() => onPressWikiLink?.(target)}
          style={[
            styles.wikiLink,
            {
              color: theme.fgBrandPrimary,
              backgroundColor: theme.utility.brand.bg,
            },
          ]}
        >
          {label}
        </Text>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <Text key={`b-${keyIdx}`} style={styles.bold}>
          {token.slice(2, -2)}
        </Text>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <Text key={`i-${keyIdx}`} style={styles.italic}>
          {token.slice(1, -1)}
        </Text>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      parts.push(
        <Text key={`s-${keyIdx}`} style={styles.strike}>
          {token.slice(2, -2)}
        </Text>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <Text
          key={`c-${keyIdx}`}
          style={[
            styles.inlineCode,
            {
              backgroundColor: theme.bgTertiary,
              color: theme.textPrimary,
            },
          ]}
        >
          {token.slice(1, -1)}
        </Text>
      );
    } else {
      parts.push(token);
    }

    lastIndex = match.index + token.length;
    match = regex.exec(text);
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return (
    <Text style={[{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }, style]}>
      {parts.length > 0 ? parts : text}
    </Text>
  );
}

export function MarkdownPreview({
  content,
  onToggleChecklist,
  onPressWikiLink,
}: MarkdownPreviewProps) {
  const { theme } = useDaystackTheme();
  const blocks = parseMarkdownBlocks(content);

  if (blocks.length === 0) {
    return (
      <Text style={[styles.empty, { color: theme.textQuaternary }]}>
        Nothing written yet. Switch to Write mode to start capturing ideas.
      </Text>
    );
  }

  return (
    <View style={styles.root}>
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading': {
            const headingStyle =
              block.level === 1
                ? styles.h1
                : block.level === 2
                  ? styles.h2
                  : styles.h3;
            return (
              <InlineMarkdownText
                key={idx}
                text={block.text}
                style={[headingStyle, { color: theme.textPrimary }]}
                onPressWikiLink={onPressWikiLink}
              />
            );
          }

          case 'paragraph':
            return (
              <InlineMarkdownText
                key={idx}
                text={block.text}
                onPressWikiLink={onPressWikiLink}
              />
            );

          case 'blockquote': {
            const toneColor = block.calloutKind
              ? CALLOUT_COLORS[block.calloutKind]
              : 'gray';
            const util = theme.utility[toneColor];
            return (
              <View
                key={idx}
                style={[
                  styles.quoteBox,
                  {
                    backgroundColor: block.calloutKind ? util.bg : theme.bgSecondary,
                    borderLeftColor: block.calloutKind
                      ? util.text
                      : theme.fgBrandPrimary,
                    borderColor: block.calloutKind
                      ? util.border
                      : theme.borderSecondary,
                  },
                ]}
              >
                {block.calloutKind ? (
                  <Text style={[styles.calloutLabel, { color: util.text }]}>
                    {block.calloutKind}
                  </Text>
                ) : null}
                {block.lines.map((line, lIdx) =>
                  line ? (
                    <InlineMarkdownText
                      key={lIdx}
                      text={line}
                      style={{
                        color: block.calloutKind
                          ? util.text
                          : theme.textSecondary,
                        fontSize: 14,
                        lineHeight: 20,
                      }}
                      onPressWikiLink={onPressWikiLink}
                    />
                  ) : null
                )}
              </View>
            );
          }

          case 'code':
            return (
              <View
                key={idx}
                style={[
                  styles.codeBlock,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                {block.language ? (
                  <Text
                    style={[styles.codeLang, { color: theme.textQuaternary }]}
                  >
                    {block.language.toUpperCase()}
                  </Text>
                ) : null}
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <Text style={[styles.codeText, { color: theme.textPrimary }]}>
                    {block.code}
                  </Text>
                </ScrollView>
              </View>
            );

          case 'checklist':
            return (
              <View key={idx} style={styles.listGroup}>
                {block.items.map((item) => (
                  <Pressable
                    key={item.lineIndex}
                    onPress={() => onToggleChecklist?.(item.lineIndex)}
                    style={styles.checklistRow}
                  >
                    {item.checked ? (
                      <View
                        style={[
                          styles.checkedBox,
                          {
                            backgroundColor: theme.bgBrandSolid,
                            borderColor: theme.bgBrandSolid,
                          },
                        ]}
                      >
                        <Check size={12} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : (
                      <Square size={18} color={theme.textQuaternary} />
                    )}
                    <InlineMarkdownText
                      text={item.text}
                      style={[
                        styles.listText,
                        item.checked && {
                          textDecorationLine: 'line-through',
                          color: theme.textQuaternary,
                        },
                      ]}
                      onPressWikiLink={onPressWikiLink}
                    />
                  </Pressable>
                ))}
              </View>
            );

          case 'ul':
            return (
              <View key={idx} style={styles.listGroup}>
                {block.items.map((item, i) => (
                  <View key={i} style={styles.bulletRow}>
                    <Text
                      style={[styles.bulletDot, { color: theme.fgBrandPrimary }]}
                    >
                      •
                    </Text>
                    <InlineMarkdownText
                      text={item}
                      style={styles.listText}
                      onPressWikiLink={onPressWikiLink}
                    />
                  </View>
                ))}
              </View>
            );

          case 'ol':
            return (
              <View key={idx} style={styles.listGroup}>
                {block.items.map((item, i) => (
                  <View key={i} style={styles.bulletRow}>
                    <Text
                      style={[
                        styles.olNum,
                        { color: theme.fgBrandPrimary },
                      ]}
                    >
                      {i + 1}.
                    </Text>
                    <InlineMarkdownText
                      text={item}
                      style={styles.listText}
                      onPressWikiLink={onPressWikiLink}
                    />
                  </View>
                ))}
              </View>
            );

          case 'table':
            return (
              <ScrollView
                key={idx}
                horizontal
                showsHorizontalScrollIndicator={false}
              >
                <View
                  style={[
                    styles.table,
                    { borderColor: theme.borderSecondary },
                  ]}
                >
                  <View
                    style={[
                      styles.tableRow,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderBottomColor: theme.borderSecondary,
                      },
                    ]}
                  >
                    {block.headers.map((h, hIdx) => (
                      <Text
                        key={hIdx}
                        style={[
                          styles.tableHeaderCell,
                          { color: theme.textPrimary },
                        ]}
                      >
                        {h}
                      </Text>
                    ))}
                  </View>
                  {block.rows.map((row, rIdx) => (
                    <View
                      key={rIdx}
                      style={[
                        styles.tableRow,
                        { borderBottomColor: theme.borderSecondary },
                      ]}
                    >
                      {block.headers.map((_, cIdx) => (
                        <Text
                          key={cIdx}
                          style={[
                            styles.tableCell,
                            { color: theme.textSecondary },
                          ]}
                        >
                          {row[cIdx] ?? ''}
                        </Text>
                      ))}
                    </View>
                  ))}
                </View>
              </ScrollView>
            );

          case 'hr':
            return (
              <View
                key={idx}
                style={[styles.hr, { backgroundColor: theme.borderSecondary }]}
              />
            );

          case 'image':
            return (
              <View
                key={idx}
                style={[
                  styles.imagePlaceholder,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <Text
                  style={[styles.codeLang, { color: theme.textTertiary }]}
                  numberOfLines={1}
                >
                  Image: {block.alt}
                </Text>
              </View>
            );

          default:
            return null;
        }
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.md,
  },
  empty: {
    fontSize: 14,
    fontStyle: 'italic',
    paddingVertical: Space.lg,
  },
  h1: {
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 28,
    marginTop: 4,
  },
  h2: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
    marginTop: 4,
  },
  h3: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    marginTop: 2,
  },
  bold: {
    fontWeight: '700',
  },
  italic: {
    fontStyle: 'italic',
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  inlineCode: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 13,
    paddingHorizontal: 5,
    borderRadius: 4,
  },
  wikiLink: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  quoteBox: {
    borderLeftWidth: 3,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    gap: 4,
  },
  calloutLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  codeBlock: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 4,
  },
  codeLang: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  codeText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 13,
    lineHeight: 19,
  },
  listGroup: {
    gap: 6,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 2,
  },
  checkedBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
  },
  olNum: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '700',
    minWidth: 18,
  },
  listText: {
    flex: 1,
  },
  table: {
    borderWidth: 1,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tableHeaderCell: {
    minWidth: 130,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    fontSize: 13,
    fontWeight: '700',
  },
  tableCell: {
    minWidth: 130,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    fontSize: 13,
  },
  hr: {
    height: 1,
    marginVertical: Space.sm,
  },
  imagePlaceholder: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Space.md,
  },
});
