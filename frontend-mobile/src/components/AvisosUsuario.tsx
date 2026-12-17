import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Texto';

import { mensagemDeErro } from '../services/http';
import { notificacoesApi } from '../services/notificacoes';
import type { Notificacao } from '../services/types';
import { colors, radius } from '../theme';
import { dataHora } from '../utils/formatar';

const ICONE: Record<Notificacao['tipo'], { nome: keyof typeof Ionicons.glyphMap; cor: string }> = {
  MARCADOR_PROXIMO_VENCIMENTO: { nome: 'time-outline', cor: colors.warning },
  MARCADOR_EXPIRADO: { nome: 'alert-circle-outline', cor: colors.danger },
  RENOVACAO_APROVADA: { nome: 'checkmark-circle-outline', cor: colors.success },
  RENOVACAO_REJEITADA: { nome: 'close-circle-outline', cor: colors.danger },
};

/** Avisos do próprio usuário (ex.: marcador próximo do vencimento). Some quando não há avisos. */
export default function AvisosUsuario({ aoAbrirOcorrencia }: { aoAbrirOcorrencia?: (id: number) => void }) {
  const [itens, setItens] = useState<Notificacao[] | null>(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    try {
      setItens((await notificacoesApi.listar(false, 1, 10)).itens);
      setErro('');
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function abrir(n: Notificacao) {
    if (!n.lida) {
      try {
        await notificacoesApi.marcarLida(n.id);
        setItens((atual) => atual?.map((x) => (x.id === n.id ? { ...x, lida: true } : x)) ?? null);
      } catch {
        /* marcar como lida é conveniência; não bloqueia */
      }
    }
    if (n.ocorrenciaId && aoAbrirOcorrencia) aoAbrirOcorrencia(n.ocorrenciaId);
  }

  async function todas() {
    try {
      await notificacoesApi.marcarTodasLidas();
      setItens((atual) => atual?.map((x) => ({ ...x, lida: true })) ?? null);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  if (erro) return <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 10 }}>Avisos indisponíveis: {erro}</Text>;
  if (!itens || itens.length === 0) return null;
  const naoLidas = itens.filter((n) => !n.lida).length;

  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Text style={{ fontWeight: '800', color: colors.text, fontSize: 16, flex: 1 }}>
          Avisos{naoLidas > 0 ? ` (${naoLidas} novo${naoLidas > 1 ? 's' : ''})` : ''}
        </Text>
        {naoLidas > 0 && (
          <Pressable onPress={todas} accessibilityRole="button">
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>Marcar todos como lidos</Text>
          </Pressable>
        )}
      </View>
      <View style={{ backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
        {itens.map((n, i) => (
          <Pressable
            key={n.id}
            onPress={() => abrir(n)}
            style={{
              flexDirection: 'row', padding: 14, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.border,
              backgroundColor: n.lida ? '#fff' : colors.primaryLight,
            }}
          >
            <Ionicons name={ICONE[n.tipo].nome} size={22} color={ICONE[n.tipo].cor} style={{ marginRight: 10, marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: n.lida ? '600' : '800', color: colors.text }}>{n.titulo}</Text>
              <Text style={{ color: colors.text, marginTop: 2, fontSize: 13 }}>{n.mensagem}</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{dataHora(n.criadaEm)}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
