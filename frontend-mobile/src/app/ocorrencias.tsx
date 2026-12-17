import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';

import { Text } from '../components/Texto';
import { Banner, CabecalhoPagina, Chip } from '../components/ui';
import { bboxAoRedor, useAreaAtual } from '../hooks/useAreaAtual';
import { mensagemDeErro } from '../services/http';
import { ocorrenciasApi } from '../services/ocorrencias';
import type { MarcadorMapa, TipoOcorrencia } from '../services/types';
import { colors, corDoTipo, radius } from '../theme';
import { dataCurta } from '../utils/formatar';
import { PERIODOS } from '../utils/mapa';

/** Lista de ocorrências publicadas (protótipo: OccurrenceList), com busca, tipo e período. */
export default function ListaOcorrencias() {
  const { area, pronta } = useAreaAtual();
  const [itens, setItens] = useState<MarcadorMapa[]>([]);
  const [tipos, setTipos] = useState<TipoOcorrencia[]>([]);
  const [tipoId, setTipoId] = useState<number | undefined>();
  const [dias, setDias] = useState<number | null>(null);
  const [busca, setBusca] = useState('');
  const [truncado, setTruncado] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    ocorrenciasApi.tipos().then(setTipos).catch(() => undefined);
  }, []);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const r = await ocorrenciasApi.mapa(
        bboxAoRedor(area.latitude, area.longitude, 0.5),
        { tipoId, dataInicio: dias ? new Date(Date.now() - dias * 86400000).toISOString() : undefined },
        500,
      );
      setItens(r.itens);
      setTruncado(r.truncado);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setCarregando(false);
    }
  }, [area.latitude, area.longitude, tipoId, dias]);

  useEffect(() => {
    if (pronta) carregar();
  }, [pronta, carregar]);

  const termo = busca.trim().toLowerCase();
  const filtrados = useMemo(
    () =>
      [...itens]
        .filter((m) => !termo || m.titulo.toLowerCase().includes(termo) || m.tipoNome.toLowerCase().includes(termo))
        .sort((a, b) => new Date(b.dataOcorrencia ?? 0).getTime() - new Date(a.dataOcorrencia ?? 0).getTime()),
    [itens, termo],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <CabecalhoPagina
        titulo="Ocorrências"
        subtitulo={`${filtrados.length} publicada${filtrados.length === 1 ? '' : 's'} na região`}
        aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
      />
      <View style={{ padding: 14, paddingBottom: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 12, height: 44 }}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Buscar por título ou tipo"
            placeholderTextColor="#94A3B8"
            style={{ flex: 1, marginLeft: 8, color: colors.text, paddingVertical: 0, fontFamily: 'DMSans_400Regular' }}
          />
          {!!busca && (
            <Pressable onPress={() => setBusca('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          <Chip label="Todos os tipos" ativo={!tipoId} onPress={() => setTipoId(undefined)} />
          {tipos.map((t) => (
            <Chip key={t.id} label={t.nome} ativo={tipoId === t.id} onPress={() => setTipoId(t.id)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {PERIODOS.map((p) => (
            <Chip key={p.label} label={p.label} ativo={dias === p.dias} onPress={() => setDias(p.dias)} />
          ))}
        </ScrollView>
      </View>
      {!!erro && <View style={{ paddingHorizontal: 14 }}><Banner tipo="erro" texto={erro} /></View>}
      <FlatList
        data={filtrados}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
        ListEmptyComponent={
          carregando ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
          ) : (
            <Text style={{ color: colors.muted, textAlign: 'center', padding: 30 }}>Nenhuma ocorrência encontrada com esses filtros.</Text>
          )
        }
        ListFooterComponent={
          truncado ? <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>Mostrando as 500 ocorrências mais relevantes da área. Use os filtros para refinar.</Text> : undefined
        }
        renderItem={({ item: m }) => (
          <Pressable
            onPress={() => router.push(`/ocorrencia/${m.id}`)}
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 13, marginBottom: 10 }}
          >
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: corDoTipo(m.tipoId, m.tipoNome), alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontWeight: '800' }}>{m.tipoNome.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }} numberOfLines={1}>{m.titulo}</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{m.tipoNome} · {dataCurta(m.dataOcorrencia)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        )}
      />
    </View>
  );
}
