import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import { Text } from '../components/Texto';
import { Banner, CabecalhoPagina, RequerLogin } from '../components/ui';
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

/** Tela de notificações (protótipo: NotificationsScreen) com paginação e "marcar todas como lidas". */
export default function Notificacoes() {
  return (
    <RequerLogin mensagem="Entre para ver os seus avisos e notificações.">
      <Lista />
    </RequerLogin>
  );
}

function Lista() {
  const [itens, setItens] = useState<Notificacao[]>([]);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async (p: number, substituir: boolean) => {
    setCarregando(true);
    try {
      const r = await notificacoesApi.listar(false, p, 20);
      setItens((atual) => (substituir ? r.itens : [...atual, ...r.itens]));
      setPagina(r.pagina);
      setTotalPaginas(r.totalPaginas);
      setErro('');
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregar(1, true);
  }, [carregar]);

  async function abrir(n: Notificacao) {
    if (!n.lida) {
      try {
        await notificacoesApi.marcarLida(n.id);
        setItens((a) => a.map((x) => (x.id === n.id ? { ...x, lida: true } : x)));
      } catch {
        /* marcar como lida é conveniência */
      }
    }
    if (n.ocorrenciaId) router.push(`/ocorrencia/${n.ocorrenciaId}`);
  }

  async function marcarTodas() {
    try {
      await notificacoesApi.marcarTodasLidas();
      setItens((a) => a.map((x) => ({ ...x, lida: true })));
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  const naoLidas = itens.filter((n) => !n.lida).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <CabecalhoPagina
        titulo="Notificações"
        subtitulo={naoLidas > 0 ? `${naoLidas} não lida${naoLidas > 1 ? 's' : ''}` : 'Tudo em dia'}
        aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
        direita={
          naoLidas > 0 ? (
            <Pressable onPress={marcarTodas} accessibilityRole="button">
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Marcar todas</Text>
            </Pressable>
          ) : undefined
        }
      />
      <FlatList
        data={itens}
        keyExtractor={(n) => String(n.id)}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ListHeaderComponent={erro ? <Banner tipo="erro" texto={erro} /> : undefined}
        ListEmptyComponent={
          carregando ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
          ) : (
            <Text style={{ color: colors.muted, textAlign: 'center', padding: 30 }}>Você não tem notificações.</Text>
          )
        }
        renderItem={({ item: n }) => (
          <Pressable
            onPress={() => abrir(n)}
            style={{
              flexDirection: 'row', padding: 14, marginBottom: 10, borderRadius: radius.lg, borderWidth: 1,
              borderColor: n.lida ? colors.border : '#BFDBFE', backgroundColor: n.lida ? '#fff' : colors.primaryLight,
            }}
          >
            <Ionicons name={ICONE[n.tipo].nome} size={24} color={ICONE[n.tipo].cor} style={{ marginRight: 10, marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: n.lida ? '600' : '800', color: colors.text }}>{n.titulo}</Text>
              <Text style={{ color: colors.text, marginTop: 2, fontSize: 13, lineHeight: 18 }}>{n.mensagem}</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{dataHora(n.criadaEm)}</Text>
            </View>
          </Pressable>
        )}
        ListFooterComponent={
          pagina < totalPaginas ? (
            <Pressable onPress={() => carregar(pagina + 1, false)} style={{ alignSelf: 'center', padding: 12 }}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>{carregando ? 'Carregando…' : 'Carregar mais'}</Text>
            </Pressable>
          ) : undefined
        }
      />
    </View>
  );
}
