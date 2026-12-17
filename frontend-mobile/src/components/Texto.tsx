import React from 'react';
import { StyleSheet, Text as RNText, TextProps } from 'react-native';

import { fonts } from '../theme';

/**
 * Text do app: aplica a fonte DM Sans do protótipo. No Android/iOS a espessura vem da FAMÍLIA da fonte,
 * então convertemos `fontWeight` na família correspondente (e removemos o fontWeight para não duplicar).
 */
export function Text({ style, ...rest }: TextProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  const w = String(flat.fontWeight ?? '400');
  const familia =
    flat.fontFamily ??
    (w === '700' || w === '800' || w === '900' || w === 'bold' ? fonts.bold : w === '500' || w === '600' ? fonts.medium : fonts.regular);
  return <RNText {...rest} style={[flat, { fontFamily: familia, fontWeight: undefined }]} />;
}

export default Text;
