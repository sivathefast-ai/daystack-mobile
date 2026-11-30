import {
  CheckCircle2,
  Download,
  FileJson,
  Share2,
  Upload,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { confirmAction } from '@/lib/confirm';
import {
  applyLocalBackupJson,
  buildLocalBackupExport,
  inspectLocalBackupJson,
  type BackupScope,
} from '@/lib/local-backup';
import { useDaystackTheme } from '@/theme/ThemeProvider';
import { Palette, Radius, Space } from '@/theme/tokens';

interface LocalBackupModalProps {
  visible: boolean;
  initialTab?: 'export' | 'import';
  onImported: (message: string) => void;
  onClose: () => void;
}

const SCOPE_OPTIONS: { id: BackupScope; label: string }[] = [
  { id: 'all', label: 'All Data' },
  { id: 'finance', label: 'Expenses' },
  { id: 'notes', label: 'Notes' },
  { id: 'todo', label: 'To-Do & Hobbies' },
  { id: 'fitness', label: 'Fitness' },
];

function downloadWebJson(fileName: string, json: string) {
  if (typeof document === 'undefined') return;
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

function LocalBackupBody({
  initialTab,
  onImported,
  onClose,
}: {
  initialTab: 'export' | 'import';
  onImported: (message: string) => void;
  onClose: () => void;
}) {
  const { theme } = useDaystackTheme();
  const [tab, setTab] = useState<'export' | 'import'>(initialTab);
  const [scope, setScope] = useState<BackupScope>('all');
  const [showRawJson, setShowRawJson] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const exported = useMemo(() => buildLocalBackupExport(scope), [scope]);

  const inspection = useMemo(
    () => (importText.trim() ? inspectLocalBackupJson(importText) : null),
    [importText]
  );

  const handleShareOrDownload = async () => {
    setExportNotice(null);
    if (Platform.OS === 'web') {
      downloadWebJson(exported.fileName, exported.json);
      setExportNotice(`Downloaded ${exported.fileName}`);
      return;
    }
    try {
      await Share.share({
        title: exported.fileName,
        message: exported.json,
      });
      setExportNotice(`Shared ${exported.fileName}`);
    } catch {
      setShowRawJson(true);
      setExportNotice('Could not open Share sheet — copy the JSON below.');
    }
  };

  const handleCopyWeb = async () => {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(exported.json);
      setExportNotice('Copied JSON to clipboard.');
    } else {
      setShowRawJson(true);
    }
  };

  const handlePickWebFile = () => {
    if (typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const text = await file.text();
      setImportText(text);
      setImportError(null);
    };
    input.click();
  };

  const handleImport = () => {
    setImportError(null);
    const check = inspectLocalBackupJson(importText);
    if (!check.ok) {
      setImportError(check.error);
      return;
    }

    confirmAction(
      `Import ${check.detectedLabel}`,
      `This will replace your local data for: ${check.details}. Continue?`,
      'Import & Replace',
      () => {
        const res = applyLocalBackupJson(importText);
        if (!res.ok) {
          setImportError(res.error);
          return;
        }
        onImported(res.message);
        onClose();
      }
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.backdrop}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: theme.bgPrimary,
            borderTopColor: theme.borderSecondary,
          },
        ]}
      >
        {/* Header */}
        <View
          style={[styles.header, { borderBottomColor: theme.borderSecondary }]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <FileJson size={18} color={theme.fgBrandPrimary} />
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Local Data Backup
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={10}>
            <X size={20} color={theme.textSecondary} />
          </Pressable>
        </View>

        {/* Export / Import Tabs */}
        <View
          style={[
            styles.tabRow,
            {
              backgroundColor: theme.bgSecondary,
              borderBottomColor: theme.borderSecondary,
            },
          ]}
        >
          {(
            [
              { id: 'export', label: 'Export JSON', icon: Download },
              { id: 'import', label: 'Import JSON', icon: Upload },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setTab(t.id)}
                style={[
                  styles.tabBtn,
                  {
                    backgroundColor: active
                      ? theme.utility.brand.bg
                      : theme.bgPrimary,
                    borderColor: active
                      ? theme.utility.brand.border
                      : theme.borderSecondary,
                  },
                ]}
              >
                <Icon
                  size={14}
                  color={
                    active ? theme.utility.brand.text : theme.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.tabText,
                    {
                      color: active
                        ? theme.utility.brand.text
                        : theme.textSecondary,
                    },
                  ]}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {tab === 'export' ? (
            <View style={{ gap: Space.lg }}>
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Select Data to Export
                </Text>
                <View style={styles.wrapRow}>
                  {SCOPE_OPTIONS.map((opt) => {
                    const active = scope === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => {
                          setScope(opt.id);
                          setExportNotice(null);
                        }}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active
                              ? theme.utility.brand.bg
                              : theme.bgSecondary,
                            borderColor: active
                              ? theme.utility.brand.border
                              : theme.borderSecondary,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            {
                              color: active
                                ? theme.utility.brand.text
                                : theme.textSecondary,
                            },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View
                style={[
                  styles.infoBox,
                  {
                    backgroundColor: theme.bgSecondary,
                    borderColor: theme.borderSecondary,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text style={[styles.infoTitle, { color: theme.textPrimary }]}>
                    {exported.fileName}
                  </Text>
                  <Badge label={exported.kbSize} color="brand" size="sm" />
                </View>
                <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                  {exported.summary}
                </Text>
                <Text style={[styles.tinyText, { color: theme.textQuaternary }]}>
                  Compatible with Daystack Desktop & Mobile backups.
                </Text>
              </View>

              <Button
                label={
                  Platform.OS === 'web'
                    ? 'Download .json File'
                    : 'Share / Save Backup JSON'
                }
                hierarchy="primary"
                onPress={() => void handleShareOrDownload()}
                iconLeading={
                  Platform.OS === 'web' ? (
                    <Download size={15} color={Palette.white} />
                  ) : (
                    <Share2 size={15} color={Palette.white} />
                  )
                }
              />

              <View style={styles.rowGap}>
                {Platform.OS === 'web' ? (
                  <Button
                    label="Copy JSON"
                    size="sm"
                    hierarchy="secondary-gray"
                    onPress={() => void handleCopyWeb()}
                    style={{ flex: 1 }}
                  />
                ) : null}
                <Button
                  label={showRawJson ? 'Hide Raw JSON' : 'View / Copy JSON Text'}
                  size="sm"
                  hierarchy="secondary-color"
                  onPress={() => setShowRawJson((v) => !v)}
                  style={{ flex: 1 }}
                />
              </View>

              {exportNotice ? (
                <View
                  style={[
                    styles.statusBox,
                    {
                      backgroundColor: theme.utility.success.bg,
                      borderColor: theme.utility.success.border,
                    },
                  ]}
                >
                  <CheckCircle2 size={14} color={theme.utility.success.text} />
                  <Text
                    style={[
                      styles.tinyText,
                      { color: theme.utility.success.text, flex: 1 },
                    ]}
                  >
                    {exportNotice}
                  </Text>
                </View>
              ) : null}

              {showRawJson ? (
                <View style={styles.fieldGroup}>
                  <Text
                    style={[styles.tinyText, { color: theme.textTertiary }]}
                  >
                    Tap inside and choose Select All → Copy:
                  </Text>
                  <TextInput
                    value={exported.json}
                    editable={false}
                    multiline
                    selectTextOnFocus
                    style={[
                      styles.jsonBox,
                      {
                        backgroundColor: theme.bgSecondary,
                        borderColor: theme.borderSecondary,
                        color: theme.textSecondary,
                      },
                    ]}
                  />
                </View>
              ) : null}
            </View>
          ) : (
            <View style={{ gap: Space.lg }}>
              <Text style={[styles.tinyText, { color: theme.textTertiary }]}>
                Supports Full Daystack backups or individual Expense Tracker, Notes, and To-Do JSON exports from Desktop or Mobile.
              </Text>

              {Platform.OS === 'web' ? (
                <Button
                  label="Choose .json File"
                  size="sm"
                  hierarchy="secondary-color"
                  onPress={handlePickWebFile}
                  iconLeading={
                    <Upload size={14} color={theme.utility.brand.text} />
                  }
                />
              ) : null}

              <View style={styles.fieldGroup}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Paste Backup JSON
                  </Text>
                  {importText ? (
                    <Pressable
                      onPress={() => {
                        setImportText('');
                        setImportError(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.tinyText,
                          { color: theme.textErrorPrimary, fontWeight: '600' },
                        ]}
                      >
                        Clear
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <TextInput
                  placeholder='{"app": "utility-hub/daystack-backup", ...}'
                  placeholderTextColor={theme.textPlaceholder}
                  value={importText}
                  onChangeText={(t) => {
                    setImportText(t);
                    if (importError) setImportError(null);
                  }}
                  multiline
                  textAlignVertical="top"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.importInput,
                    {
                      backgroundColor: theme.bgSecondary,
                      borderColor: theme.borderSecondary,
                      color: theme.textPrimary,
                    },
                  ]}
                />
              </View>

              {inspection ? (
                inspection.ok ? (
                  <View
                    style={[
                      styles.statusBox,
                      {
                        backgroundColor: theme.utility.success.bg,
                        borderColor: theme.utility.success.border,
                      },
                    ]}
                  >
                    <CheckCircle2 size={15} color={theme.utility.success.text} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[
                          styles.infoTitle,
                          { color: theme.utility.success.text },
                        ]}
                      >
                        {inspection.detectedLabel}
                      </Text>
                      <Text
                        style={[
                          styles.tinyText,
                          { color: theme.utility.success.text },
                        ]}
                      >
                        {inspection.details}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text
                    style={[styles.errorText, { color: theme.textErrorPrimary }]}
                  >
                    {inspection.error}
                  </Text>
                )
              ) : null}

              {importError ? (
                <Text
                  style={[styles.errorText, { color: theme.textErrorPrimary }]}
                >
                  {importError}
                </Text>
              ) : null}

              <Button
                label="Import & Restore Data"
                hierarchy="primary"
                disabled={!inspection?.ok}
                onPress={handleImport}
                iconLeading={<Upload size={15} color={Palette.white} />}
              />
            </View>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

export function LocalBackupModal({
  visible,
  initialTab = 'export',
  onImported,
  onClose,
}: LocalBackupModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {visible ? (
        <LocalBackupBody
          key={initialTab}
          initialTab={initialTab}
          onImported={onImported}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 17, 29, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    borderTopWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xl,
    paddingVertical: Space.lg,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
    gap: Space.sm,
    paddingHorizontal: Space.xl,
    paddingVertical: Space.sm,
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingVertical: 8,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
  },
  body: {
    padding: Space.xl,
    paddingBottom: Space['3xl'],
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.xs,
  },
  chip: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  infoBox: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
    gap: 4,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  tinyText: {
    fontSize: 12,
    lineHeight: 17,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowGap: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Space.md,
  },
  jsonBox: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Space.md,
    maxHeight: 200,
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  importInput: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Space.md,
    minHeight: 150,
    maxHeight: 220,
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
