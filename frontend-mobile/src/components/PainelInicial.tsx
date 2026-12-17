import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { useAuth } from '../context/AuthContext';
import { bboxAoRedor, useAreaAtual } from '../hooks/useAreaAtual';
import { mensagemDeErro } from '../services/http';
import { notificacoesApi } from '../services/notificacoes';
import { ocorrenciasApi } from '../services/ocorrencias';
import type { MarcadorMapa, PontoCalor } from '../services/types';
import { colors, corDoTipo, radius, shadow } from '../theme';
import { dataCurta } from '../utils/formatar';
import { nomeDaRegiao, saudacao } from '../utils/regiao';
import { Text } from './Texto';
import { Avatar, Badge, ModalLoginObrigatorio } from './ui';

type Periodo = '24h' | '7d' | '30d' | 'geral';
const PERIODOS: { id: Periodo; rotulo: string; dias: number | null }[] = [
  { id: '24h', rotulo: '24 h', dias: 1 },
  { id: '7d', rotulo: '7 dias', dias: 7 },
  { id: '30d', rotulo: '30 dias', dias: 30 },
  { id: 'geral', rotulo: 'Geral', dias: null },
];
const desde = (dias: number | null) => (dias ? new Date(Date.now() - dias * 86400000).toISOString() : undefined);

interface Totais {
  total: number;
  h24: number;
  d7: number;
  d30: number;
}
interface Regiao {
  nome: string;
  quantidade: number;
  ponto: PontoCalor;
}

/** Painel inicial (protótipo: Dashboard) com dados reais da API pública do mapa. */
export default function PainelInicial() {
  const { usuario, logado } = useAuth();
  const { area, pronta, pedirLocalizacao } = useAreaAtual();
  const [totais, setTotais] = useState<Totais | null>(null);
  const [marcadores, setMarcadores] = useState<MarcadorMapa[]>([]);
  const [periodo, setPeriodo] = useState<Periodo>('7d');
  const [regioes, setRegioes] = useState<Regiao[]>([]);
  const [todas, setTodas] = useState(false);
  const [naoLidas, setNaoLidas] = useState(0);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [exigeLogin, setExigeLogin] = useState<string | null>(null);

  const bbox = useMemo(() => bboxAoRedor(area.latitude, area.longitude, 0.2), [area.latitude, area.longitude]);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const celula = 0.05;
      const [t, h24, d7, d30, m] = await Promise.all([
        ocorrenciasApi.calor(bbox, {}, celula),
        ocorrenciasApi.calor(bbox, { dataInicio: desde(1) }, celula),
        ocorrenciasApi.calor(bbox, { dataInicio: desde(7) }, celula),
        ocorrenciasApi.calor(bbox, { dataInicio: desde(30) }, celula),
        ocorrenciasApi.mapa(bbox, {}, 200),
      ]);
      setTotais({ total: t.totalOcorrencias, h24: h24.totalOcorrencias, d7: d7.totalOcorrencias, d30: d30.totalOcorrencias });
      setMarcadores(m.itens);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setCarregando(false);
    }
  }, [bbox]);

  useEffect(() => {
    if (pronta) carregar();
  }, [pronta, carregar]);

  // Regiões com mais relatos no período escolhido (células mais densas do mapa de calor).
  useEffect(() => {
    if (!pronta) return;
    let vivo = true;
    (async () => {
      try {
        const dias = PERIODOS.find((p) => p.id === periodo)?.dias ?? null;
        const c = await ocorrenciasApi.calor(bbox, { dataInicio: desde(dias) }, 0.01);
        const top = [...c.pontos].sort((a, b) => b.quantidade - a.quantidade).slice(0, 8);
        const nomes = await Promise.all(top.map((p) => nomeDaRegiao(p.latitude, p.longitude)));
        if (vivo) setRegioes(top.map((p, i) => ({ nome: nomes[i], quantidade: p.quantidade, ponto: p })));
      } catch {
        if (vivo) setRegioes([]);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [pronta, bbox, periodo]);

  // Contagem de avisos não lidos (só com login); atualiza ao voltar para a tela.
  useFocusEffect(
    useCallback(() => {
      if (!logado) {
        setNaoLidas(0);
        return;
      }
      notificacoesApi.contarNaoLidas().then(setNaoLidas).catch(() => undefined);
    }, [logado]),
  );

  const recentes = useMemo(
    () =>
      [...marcadores]
        .sort((a, b) => new Date(b.dataOcorrencia ?? 0).getTime() - new Date(a.dataOcorrencia ?? 0).getTime())
        .slice(0, 5),
    [marcadores],
  );
  const visiveis = todas ? regioes : regioes.slice(0, 4);
  const primeiroNome = usuario?.nome?.split(' ')[0];

  const cards: { rotulo: string; valor: number | undefined; icone: keyof typeof Ionicons.glyphMap; fundo: string }[] = [
    { rotulo: 'Total de ocorrências', valor: totais?.total, icone: 'clipboard-outline', fundo: 'rgba(255,255,255,0.16)' },
    { rotulo: 'Últimas 24 h', valor: totais?.h24, icone: 'time-outline', fundo: 'rgba(255,255,255,0.16)' },
    { rotulo: 'Últimos 7 dias', valor: totais?.d7, icone: 'calendar-outline', fundo: 'rgba(245,158,11,0.32)' },
    { rotulo: 'Últimos 30 dias', valor: totais?.d30, icone: 'stats-chart-outline', fundo: 'rgba(34,197,94,0.30)' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregar} tintColor={colors.primary} />}
        contentContainerStyle={{ paddingBottom: 28 }}
      >
        <View style={s.topo}>
          <View style={s.topoLinha}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#BFDBFE', fontSize: 12, fontWeight: '500' }}>{logado ? saudacao() : 'Explore o UrbanSafe'}</Text>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '700' }} numberOfLines={1}>
                {primeiroNome ?? 'Visitante'}
              </Text>
            </View>
            <Pressable
              onPress={() => (logado ? router.push('/notificacoes') : setExigeLogin('Entre para ver os seus avisos e notificações.'))}
              accessibilityRole="button"
              accessibilityLabel="Notificações"
              style={s.sino}
            >
              <Ionicons name="notifications-outline" size={20} color="#fff" />
              {naoLidas > 0 && <View style={s.ponto} />}
            </Pressable>
            <Avatar nome={usuario?.nome} size={38} onPress={() => router.push('/(tabs)/perfil')} />
          </View>

          <View style={s.grade}>
            {cards.map((c) => (
              <View key={c.rotulo} style={[s.card, { backgroundColor: c.fundo }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name={c.icone} size={20} color="#fff" />
                  <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800', marginLeft: 8 }}>{c.valor ?? '—'}</Text>
                </View>
                <Text style={{ color: '#DBEAFE', fontSize: 11, fontWeight: '500', marginTop: 2 }}>{c.rotulo}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ padding: 18 }}>
          {!logado && (
            <View style={s.infoVisitante}>
              <Ionicons name="information-circle" size={20} color={colors.primary} style={{ marginTop: 1 }} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 14 }}>Você está utilizando o UrbanSafe como visitante.</Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                  Mapa, ocorrências, mapa de calor e rotas estão disponíveis sem cadastro.
                </Text>
              </View>
            </View>
          )}
          {!!erro && <Text style={{ color: colors.danger, marginBottom: 10, fontSize: 13 }}>{erro}</Text>}

          <View style={s.cartao}>
            <View style={s.buscaLinha}>
              <Pressable style={s.busca} onPress={() => router.navigate('/(tabs)/mapa')}>
                <Ionicons name="search" size={18} color={colors.muted} />
                <Text style={{ color: '#94A3B8', marginLeft: 8, fontSize: 14 }}>Buscar endereço ou região</Text>
              </Pressable>
              <Pressable style={s.localizar} onPress={() => pedirLocalizacao()} accessibilityLabel="Centralizar na localização atual">
                <Ionicons name="navigate" size={20} color={colors.primary} />
              </Pressable>
            </View>
            <View style={{ height: 210 }}>
              {pronta ? (
                <MapView
                  key={`${area.latitude.toFixed(3)}${area.longitude.toFixed(3)}`}
                  style={StyleSheet.absoluteFill}
                  initialRegion={{ latitude: area.latitude, longitude: area.longitude, latitudeDelta: 0.06, longitudeDelta: 0.06 }}
                  scrollEnabled={false}
                  zoomEnabled={false}
                  rotateEnabled={false}
                  pitchEnabled={false}
                  showsUserLocation={area.doGps}
                  onPress={() => router.navigate('/(tabs)/mapa')}
                >
                  {marcadores.slice(0, 60).map((m) => (
                    <Marker
                      key={m.id}
                      coordinate={{ latitude: m.latitude, longitude: m.longitude }}
                      pinColor={corDoTipo(m.tipoId, m.tipoNome)}
                      onPress={() => router.push(`/ocorrencia/${m.id}`)}
                    />
                  ))}
                </MapView>
              ) : (
                <ActivityIndicator style={{ flex: 1 }} color={colors.primary} />
              )}
              <View style={s.selo}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#334155' }}>{marcadores.length} relatos na área</Text>
              </View>
            </View>
            <View style={s.acoes}>
              <Pressable
                style={[s.acao, { backgroundColor: colors.primary }]}
                onPress={() => (logado ? router.push('/(tabs)/denunciar') : setExigeLogin('Entre para registrar uma ocorrência.'))}
              >
                <Ionicons name="add" size={18} color="#fff" />
                <Text style={{ color: '#fff', fontWeight: '700', marginLeft: 6 }}>Registrar ocorrência</Text>
              </Pressable>
              <Pressable style={[s.acao, { borderWidth: 1, borderColor: '#BFDBFE' }]} onPress={() => router.navigate('/(tabs)/rotas')}>
                <Ionicons name="git-compare-outline" size={18} color={colors.primary} />
                <Text style={{ color: colors.primary, fontWeight: '700', marginLeft: 6 }}>Comparar rotas</Text>
              </Pressable>
            </View>
          </View>

          <View style={s.atalhos}>
            {[
              { rotulo: 'Mapa de calor', icone: 'flame-outline' as const, ir: () => router.push('/calor') },
              { rotulo: 'Lista', icone: 'list-outline' as const, ir: () => router.push('/ocorrencias') },
              { rotulo: 'Mapa', icone: 'map-outline' as const, ir: () => router.navigate('/(tabs)/mapa') },
            ].map((a) => (
              <Pressable key={a.rotulo} style={s.atalho} onPress={a.ir}>
                <Ionicons name={a.icone} size={22} color={colors.primary} />
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 12, marginTop: 4 }}>{a.rotulo}</Text>
              </Pressable>
            ))}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 10 }}>
            <Text style={s.secao}>Regiões com mais relatos</Text>
          </View>
          <View style={{ flexDirection: 'row', marginBottom: 10 }}>
            {PERIODOS.map((p) => (
              <Pressable key={p.id} onPress={() => setPeriodo(p.id)} style={[s.chip, periodo === p.id && s.chipAtivo]}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: periodo === p.id ? '#fff' : colors.muted }}>{p.rotulo}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.lista}>
            {visiveis.length === 0 && <Text style={{ color: colors.muted, padding: 16, textAlign: 'center' }}>Nenhum relato neste período.</Text>}
            {visiveis.map((r, i) => (
              <Pressable
                key={`${r.ponto.latitude}${r.ponto.longitude}`}
                onPress={() => router.push('/calor')}
                style={[s.linha, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
              >
                <View style={s.posicao}>
                  <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>{i + 1}</Text>
                </View>
                <Text style={{ flex: 1, color: colors.text, fontWeight: '600' }} numberOfLines={1}>{r.nome}</Text>
                <Badge texto={`${r.quantidade} ${r.quantidade === 1 ? 'relato' : 'relatos'}`} cor={colors.primary} />
              </Pressable>
            ))}
          </View>
          {regioes.length > 4 && (
            <Pressable onPress={() => setTodas((v) => !v)} style={{ alignSelf: 'center', paddingVertical: 10 }}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>{todas ? 'Ver menos' : 'Ver todas as regiões'}</Text>
            </Pressable>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18, marginBottom: 10 }}>
            <Text style={[s.secao, { flex: 1 }]}>Atividade recente</Text>
            <Pressable onPress={() => router.push('/ocorrencias')}>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>Ver lista</Text>
            </Pressable>
          </View>
          <View style={s.lista}>
            {recentes.length === 0 && <Text style={{ color: colors.muted, padding: 16, textAlign: 'center' }}>Nenhuma ocorrência publicada nesta área.</Text>}
            {recentes.map((m, i) => (
              <Pressable
                key={m.id}
                onPress={() => router.push(`/ocorrencia/${m.id}`)}
                style={[s.linha, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
              >
                <View style={[s.pino, { backgroundColor: corDoTipo(m.tipoId, m.tipoNome) }]}>
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{m.tipoNome.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }} numberOfLines={1}>{m.titulo}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{m.tipoNome} · {dataCurta(m.dataOcorrencia)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </Pressable>
            ))}
          </View>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 14, lineHeight: 16 }}>
            Os números refletem apenas relatos publicados na região de {area.doGps ? 'sua localização' : 'Recife (padrão)'} e não representam a probabilidade real de crime.
          </Text>
        </View>
      </ScrollView>
      <ModalLoginObrigatorio visivel={!!exigeLogin} aoFechar={() => setExigeLogin(null)} mensagem={exigeLogin ?? undefined} />
    </View>
  );
}

const s = StyleSheet.create({
  topo: { backgroundColor: colors.primary, paddingHorizontal: 18, paddingTop: 54, paddingBottom: 18, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  topoLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  sino: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  ponto: { position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: '#F87171' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: '48%', flexGrow: 1, borderRadius: radius.lg, padding: 12 },
  infoVisitante: { flexDirection: 'row', backgroundColor: colors.primaryLight, borderWidth: 1, borderColor: '#BFDBFE', borderRadius: radius.lg, padding: 12, marginBottom: 16 },
  cartao: { backgroundColor: '#fff', borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', ...shadow, shadowOpacity: 0.05 },
  buscaLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  busca: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 12, height: 44 },
  localizar: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  selo: { position: 'absolute', top: 10, left: 10, backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  acoes: { flexDirection: 'row', gap: 8, padding: 12 },
  acao: { flex: 1, height: 46, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  atalhos: { flexDirection: 'row', gap: 10, marginTop: 14 },
  atalho: { flex: 1, backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: 'center', paddingVertical: 14 },
  secao: { fontSize: 17, fontWeight: '800', color: colors.text },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: '#E2E8F0', marginRight: 8 },
  chipAtivo: { backgroundColor: colors.primary },
  lista: { backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', padding: 13 },
  posicao: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  pino: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
