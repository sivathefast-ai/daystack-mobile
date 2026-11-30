import React, { useState } from 'react';
import {
  TextInput,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
} from 'react-native';

interface DecimalNumberInputProps
  extends Omit<
    TextInputProps,
    'value' | 'onChangeText' | 'keyboardType' | 'style'
  > {
  value: number | undefined;
  onChangeValue: (next: number | undefined) => void;
  style?: StyleProp<TextStyle>;
  maxDecimals?: number;
}

function sanitizeDecimalText(raw: string, maxDecimals: number): string {
  const normalized = raw.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const dotIdx = normalized.indexOf('.');
  if (dotIdx === -1) return normalized;
  const intPart = normalized.slice(0, dotIdx);
  const decPart = normalized
    .slice(dotIdx + 1)
    .replace(/\./g, '')
    .slice(0, maxDecimals);
  return `${intPart}.${decPart}`;
}

export function DecimalNumberInput({
  value,
  onChangeValue,
  style,
  maxDecimals = 2,
  onFocus,
  onBlur,
  ...rest
}: DecimalNumberInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const externalText =
    value !== undefined && Number.isFinite(value) ? String(value) : '';

  const handleChangeText = (raw: string) => {
    const cleaned = sanitizeDecimalText(raw, maxDecimals);
    setDraft(cleaned);
    if (!cleaned) {
      onChangeValue(undefined);
      return;
    }
    if (cleaned === '.' || cleaned.endsWith('.')) {
      return;
    }
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) {
      onChangeValue(parsed);
    }
  };

  return (
    <TextInput
      keyboardType="decimal-pad"
      {...rest}
      value={focused ? draft : externalText}
      onFocus={(e) => {
        setDraft(externalText);
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        const trimmed = draft.trim();
        if (!trimmed || trimmed === '.') {
          onChangeValue(undefined);
        } else {
          const parsed = Number(trimmed);
          onChangeValue(Number.isFinite(parsed) ? parsed : undefined);
        }
        onBlur?.(e);
      }}
      onChangeText={handleChangeText}
      style={style}
    />
  );
}
