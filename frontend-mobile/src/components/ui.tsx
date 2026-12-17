import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Modal, Pressable, StyleProp, StyleSheet, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { Text } from './Texto';

import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';

import { colors, fonts, radius, shadow } from '../theme';
import type { Relevancia, StatusOcorrencia } from '../services/types';
import { COR_RELEVANCIA, COR_STATUS, PERCENTUAL_RELEVANCIA, ROTULO_RELEVANCIA, ROTULO_SEVERIDADE, ROTULO_STATUS } from '../utils/status';
import { Logo } from './Logo';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'link' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ title, onPress, variant = 'primary', loading, disabled, style }: ButtonProps) {
  const inativo = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={inativo}
      style={({ pressed }) => [
        styles.btn,
        variant === 'primary' && styles.btnPrimary,
        variant === 'outline' && styles.btnOutline,
        variant === 'link' && styles.btnLink,
        variant === 'danger' && styles.btnDanger,
        inativo && { opacity: 0.6 },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? '#fff' : colors.primary} />
      ) : (
        <Text
          style={[
            styles.btnText,
            variant === 'primary' ? { color: '#fff' } : variant === 'danger' ? { color: colors.danger } : { color: colors.primary },
            variant === 'link' && { fontWeight: '500' },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  error?: string;
}

export function Field({ label, error, style, ...rest }: FieldProps) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <TextInput
        placeholderTextColor="#98A4B8"
        style={[styles.input, !!error && { borderColor: colors.danger }, style]}
        {...rest}
      />
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

export function Banner({ tipo, texto }: { tipo: 'erro' | 'ok' | 'info'; texto: string }) {
  const cor = tipo === 'erro' ? colors.danger : tipo === 'ok' ? colors.success : colors.primary;
  const fundo = tipo === 'erro' ? '#FDECEC' : tipo === 'ok' ? '#E8F5E9' : colors.primaryLight;
  return (
    <View style={[styles.banner, { backgroundColor: fundo, borderColor: cor }]}>
      <Text style={{ color: cor, fontSize: 13, lineHeight: 18 }}>{texto}</Text>
    </View>
  );
}

export function BackLink({ label, onPress, color = colors.primary }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }} hitSlop={8}>
      <Ionicons name="chevron-back" size={18} color={color} />
      <Text style={{ color, fontWeight: '600', marginLeft: 2 }}>{label}</Text>
    </Pressable>
  );
}

/** Cabeçalho azul das telas de gestão (mesmo padrão do cabeçalho do Perfil). */
export function Cabecalho({ titulo, subtitulo, icone, children }: {
  titulo: string; subtitulo?: string; icone?: keyof typeof Ionicons.glyphMap; children?: React.ReactNode;
}) {
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: colors.primary }}>
      <View style={{ padding: 18, paddingBottom: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {icone && (
            <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
              <Ionicons name={icone} size={24} color="#fff" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }} numberOfLines={1}>{titulo}</Text>
            {!!subtitulo && <Text style={{ color: '#D7E5FB' }} numberOfLines={2}>{subtitulo}</Text>}
          </View>
          <Logo size={40} style={{ marginLeft: 10 }} />
        </View>
        {children}
      </View>
    </SafeAreaView>
  );
}

export function Chip({ label, ativo, onPress }: { label: string; ativo: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, marginRight: 8, marginBottom: 8,
        backgroundColor: ativo ? colors.primary : '#fff', borderWidth: 1, borderColor: ativo ? colors.primary : colors.border,
      }}
    >
      <Text style={{ color: ativo ? '#fff' : colors.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export function StatusBadge({ status }: { status: StatusOcorrencia }) {
  const c = COR_STATUS[status];
  return (
    <View style={{ backgroundColor: c.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color: c.fg, fontSize: 11, fontWeight: '800' }}>{ROTULO_STATUS[status].toUpperCase()}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 12 }, style]}>
      {children}
    </View>
  );
}

export function Vazio({ texto }: { texto: string }) {
  return <Text style={{ color: colors.muted, textAlign: 'center', padding: 24 }}>{texto}</Text>;
}

export function Titulo({ children }: { children: React.ReactNode }) {
  return <Text style={{ fontWeight: '800', color: colors.text, fontSize: 16, marginBottom: 8 }}>{children}</Text>;
}

/** Selo genérico (protótipo: Badge). */
export function Badge({ texto, cor, fundo }: { texto: string; cor: string; fundo?: string }) {
  return (
    <View style={{ backgroundColor: fundo ?? `${cor}1A`, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color: cor, fontSize: 11, fontWeight: '700' }}>{texto}</Text>
    </View>
  );
}

/** Gravidade do protótipo (grave/moderado/leve) a partir da relevância real do backend (ALTA/MEDIA/BAIXA). */
export function SeveridadeBadge({ relevancia }: { relevancia: Relevancia }) {
  return <Badge texto={ROTULO_SEVERIDADE[relevancia]} cor={COR_RELEVANCIA[relevancia]} />;
}

/** Barra de relevância (protótipo: RelevanciaBar). A relevância do backend é uma classificação em 3 níveis. */
export function BarraRelevancia({ relevancia }: { relevancia: Relevancia }) {
  const pct = PERCENTUAL_RELEVANCIA[relevancia];
  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={{ fontSize: 11, color: colors.muted, fontWeight: '600' }}>Relevância</Text>
        <Text style={{ fontSize: 11, color: COR_RELEVANCIA[relevancia], fontWeight: '700' }}>{ROTULO_RELEVANCIA[relevancia]}</Text>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' }}>
        <View style={{ width: `${pct}%`, height: 6, borderRadius: 3, backgroundColor: COR_RELEVANCIA[relevancia] }} />
      </View>
    </View>
  );
}

/** Círculo com a inicial do nome (avatar do cabeçalho do painel). */
export function Avatar({ nome, size = 36, onPress }: { nome?: string | null; size?: number; onPress?: () => void }) {
  const inicial = nome?.trim() ? nome.trim().charAt(0).toUpperCase() : null;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel="Abrir perfil"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}
    >
      {inicial ? <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.4 }}>{inicial}</Text> : <Ionicons name="person-outline" size={size * 0.5} color="#fff" />}
    </Pressable>
  );
}

/** Cabeçalho de telas internas (protótipo: PageHeader + BackButton). */
export function CabecalhoPagina({ titulo, subtitulo, aoVoltar, direita }: {
  titulo: string; subtitulo?: string; aoVoltar?: () => void; direita?: React.ReactNode;
}) {
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: colors.primary }}>
      <View style={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 16 }}>
        {aoVoltar && <BackLink label="Voltar" onPress={aoVoltar} color="#fff" />}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }} numberOfLines={1}>{titulo}</Text>
            {!!subtitulo && <Text style={{ color: '#D7E5FB', marginTop: 2 }} numberOfLines={2}>{subtitulo}</Text>}
          </View>
          {direita}
        </View>
      </View>
    </SafeAreaView>
  );
}

/**
 * Modal de "login obrigatório" (protótipo: AuthRequiredModal). Aparece quando o visitante tenta uma ação
 * que exige conta (denunciar, ver relatos, notificações).
 */
export function ModalLoginObrigatorio({ visivel, aoFechar, mensagem }: { visivel: boolean; aoFechar: () => void; mensagem?: string }) {
  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={aoFechar}>
      <Pressable onPress={aoFechar} style={{ flex: 1, backgroundColor: 'rgba(15,27,45,0.55)', justifyContent: 'center', padding: 24 }}>
        <Pressable onPress={() => undefined} style={{ backgroundColor: '#fff', borderRadius: radius.xl, padding: 22, alignItems: 'center', ...shadow }}>
          <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="lock-closed" size={26} color={colors.primary} />
          </View>
          <Text style={{ fontSize: 19, fontWeight: '800', color: colors.text, marginTop: 12 }}>Entre para continuar</Text>
          <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 6, marginBottom: 16, lineHeight: 20 }}>
            {mensagem ?? 'Esta ação exige uma conta. Você pode continuar consultando o mapa como visitante.'}
          </Text>
          <Button title="Entrar" onPress={() => { aoFechar(); router.push('/login'); }} style={{ alignSelf: 'stretch' }} />
          <Button title="Criar conta" variant="outline" onPress={() => { aoFechar(); router.push('/cadastro'); }} style={{ alignSelf: 'stretch', marginTop: 10 }} />
          <Button title="Agora não" variant="link" onPress={aoFechar} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * Guarda de tela para ações que exigem conta. Visitante vê a mensagem e os botões de entrar/criar conta
 * (em vez de ser redirecionado sem explicação).
 */
export function RequerLogin({ mensagem, children }: { mensagem: string; children: React.ReactNode }) {
  const { logado } = useAuth();
  if (logado) return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <CabecalhoPagina titulo="Entre para continuar" aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} />
      <View style={{ padding: 20 }}>
        <View style={{ backgroundColor: '#fff', borderRadius: radius.xl, padding: 22, alignItems: 'center', borderWidth: 1, borderColor: colors.border }}>
          <Ionicons name="lock-closed" size={34} color={colors.primary} />
          <Text style={{ color: colors.muted, textAlign: 'center', marginVertical: 12, lineHeight: 20 }}>{mensagem}</Text>
          <Button title="Entrar" onPress={() => router.push('/login')} style={{ alignSelf: 'stretch' }} />
          <Button title="Criar conta" variant="outline" onPress={() => router.push('/cadastro')} style={{ alignSelf: 'stretch', marginTop: 10 }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { height: 50, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnPrimary: { backgroundColor: colors.primary },
  btnOutline: { borderWidth: 1.5, borderColor: colors.primary, backgroundColor: '#fff' },
  btnLink: { height: 40 },
  btnDanger: { borderWidth: 1.5, borderColor: colors.danger, backgroundColor: '#fff' },
  btnText: { fontSize: 15, fontWeight: '700' },
  label: { fontSize: 11, fontWeight: '700', color: colors.muted, marginBottom: 6, letterSpacing: 0.5 },
  input: {
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    fontSize: 15,
    color: colors.text,
    fontFamily: fonts.regular,
  },
  error: { color: colors.danger, fontSize: 12, marginTop: 4 },
  banner: { borderWidth: 1, borderRadius: radius.sm, padding: 12, marginBottom: 14 },
});
