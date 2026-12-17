import React from 'react';
import { Image, StyleProp, View, ViewStyle } from 'react-native';
import { Text } from './Texto';

/** Fundo do emblema original (azul-marinho). Mantém a identidade em qualquer cabeçalho, claro ou azul. */
export const FUNDO_EMBLEMA = '#030D21';

/**
 * Emblema oficial do UrbanSafe sobre o seu fundo original, com cantos arredondados proporcionais.
 * Usado no login, nos cabeçalhos de Gestor/Administrador e na tela de voz.
 */
export function Logo({ size = 64, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="UrbanSafe"
      style={[
        {
          width: size, height: size, borderRadius: size * 0.26, backgroundColor: FUNDO_EMBLEMA,
          alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
        },
        style,
      ]}
    >
      <Image source={require('../../assets/images/emblema.png')} style={{ width: size * 0.84, height: size * 0.84 }} resizeMode="contain" />
    </View>
  );
}

/** Emblema + nome, para telas de entrada. */
export function MarcaUrbanSafe({ size = 84, legenda }: { size?: number; legenda?: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Logo size={size} />
      <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800', marginTop: 12, letterSpacing: 0.3 }}>UrbanSafe</Text>
      {!!legenda && <Text style={{ color: '#D7E5FB', marginTop: 4 }}>{legenda}</Text>}
    </View>
  );
}
