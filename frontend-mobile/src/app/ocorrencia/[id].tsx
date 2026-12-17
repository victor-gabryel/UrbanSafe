import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { Text } from '../../components/Texto';
import { Badge, BarraRelevancia, Banner, Button, CabecalhoPagina, Card, SeveridadeBadge, StatusBadge } from '../../components/ui';
import { API_URL } from '../../config/api';
import { useAuth } from '../../context/AuthContext';
import { gestaoApi } from '../../services/gestao';
import { mensagemDeErro } from '../../services/http';
import type { EventoHistorico, Midia, OcorrenciaDetalhe, Relevancia } from '../../services/types';
import { tokenStorage } from '../../services/tokenStorage';
import { colors, corDoTipo, radius } from '../../theme';
import { dataCurta, dataHora } from '../../utils/formatar';
import { ehEquipe } from '../../utils/perfil';

/** Detalhe da ocorrência (protótipo: OccurrenceDetail) com dados reais: mídias, histórico, mapa e ações por perfil. */
export default function DetalheOcorrencia() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { usuario, logado } = useAuth();
  const [o, setO] = useState<OcorrenciaDetalhe | null>(null);
  const [midias, setMidias] = useState<Midia[]>([]);
  const [historico, setHistorico] = useState<EventoHistorico[]>([]);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    const n = Number(id);
    if (!Number.isFinite(n)) {
      setErro('Ocorrência inválida.');
      setCarregando(false);
      return;
    }
    (async () => {
      try {
        const d = await gestaoApi.detalhe(n);
        setO(d);
        // Mídias e histórico dependem de permissão: falha silenciosa (não é erro da tela).
        const [m, h] = await Promise.allSettled([gestaoApi.midias(n), logado ? gestaoApi.historico(n) : Promise.reject()]);
        if (m.status === 'fulfilled') setMidias(m.value);
        if (h.status === 'fulfilled') setHistorico(h.value);
      } catch (e) {
        setErro(mensagemDeErro(e));
      } finally {
        setCarregando(false);
      }
    })();
  }, [id, logado]);

  const voltar = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const autor = !!o && !!usuario && o.autorId === usuario.id;
  const equipe = ehEquipe(usuario);
  const headers = { Authorization: `Bearer ${tokenStorage.getAccess() ?? ''}` };

  function tracarRota() {
    if (!o) return;
    router.push({
      pathname: '/(tabs)/rotas',
      params: { destLat: String(o.latitude), destLon: String(o.longitude), destNome: o.endereco ?? o.titulo },
    });
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <CabecalhoPagina titulo="Detalhe da ocorrência" aoVoltar={voltar} />
      {carregando && <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />}
      {!!erro && (
        <View style={{ padding: 16 }}>
          <Banner tipo="erro" texto={erro} />
          <Button title="Voltar" variant="outline" onPress={voltar} />
        </View>
      )}
      {o && (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <Badge texto={o.tipo.nome} cor={corDoTipo(o.tipo.id, o.tipo.nome)} />
            {(autor || equipe || o.status !== 'PUBLICADA') && <StatusBadge status={o.status} />}
            {!!o.relevancia && <SeveridadeBadge relevancia={o.relevancia as Relevancia} />}
          </View>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>{o.titulo}</Text>
          <Text style={{ color: colors.muted, marginTop: 4, fontSize: 13 }}>
            {dataHora(o.dataOcorrencia ?? o.dataCadastro)}
            {o.anonimato ? ' · autoria oculta' : ''}
          </Text>

          <Card style={{ marginTop: 14 }}>
            <Text style={{ color: colors.text, lineHeight: 21 }}>{o.descricao}</Text>
            {!!o.relevancia && (
              <View style={{ marginTop: 14 }}>
                <BarraRelevancia relevancia={o.relevancia as Relevancia} />
              </View>
            )}
          </Card>

          <View style={s.mapa}>
            <MapView
              style={StyleSheet.absoluteFill}
              initialRegion={{ latitude: o.latitude, longitude: o.longitude, latitudeDelta: 0.008, longitudeDelta: 0.008 }}
              scrollEnabled={false}
              zoomEnabled={false}
              rotateEnabled={false}
              pitchEnabled={false}
            >
              <Marker coordinate={{ latitude: o.latitude, longitude: o.longitude }} pinColor={corDoTipo(o.tipo.id, o.tipo.nome)} />
            </MapView>
          </View>
          {!!o.endereco && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
              <Ionicons name="location-outline" size={16} color={colors.muted} />
              <Text style={{ color: colors.muted, marginLeft: 6, fontSize: 13, flex: 1 }}>{o.endereco}</Text>
            </View>
          )}

          {o.marcadorExpiraEm && o.status === 'PUBLICADA' && (
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 10 }}>
              Marcador {o.situacaoMarcador === 'EXPIRADO' ? 'expirado em' : 'válido até'} {dataCurta(o.marcadorExpiraEm)}.
            </Text>
          )}

          {midias.length > 0 && (
            <View style={{ marginTop: 16 }}>
              <Text style={s.secao}>Evidências</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {midias.map((m) =>
                  m.tipoConteudo?.startsWith('image/') ? (
                    <Image
                      key={m.id}
                      source={{ uri: `${API_URL}${m.arquivoUrl}`, headers }}
                      style={{ width: 96, height: 96, borderRadius: radius.md, marginRight: 8, marginBottom: 8, backgroundColor: colors.border }}
                    />
                  ) : (
                    <Badge key={m.id} texto={m.nomeArquivo} cor={colors.muted} />
                  ),
                )}
              </View>
            </View>
          )}

          {historico.length > 0 && (
            <View style={{ marginTop: 16 }}>
              <Text style={s.secao}>Histórico</Text>
              <Card>
                {historico.map((h, i) => (
                  <View key={h.id} style={{ paddingVertical: 8, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.border }}>
                    <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>{h.descricao ?? h.acao}</Text>
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>{dataHora(h.dataEvento)}</Text>
                  </View>
                ))}
              </Card>
            </View>
          )}

          <View style={{ marginTop: 18, gap: 10 }}>
            <Button title="Traçar rota até aqui" onPress={tracarRota} />
            {equipe && <Button title="Moderar esta ocorrência" variant="outline" onPress={() => router.push(`/moderar/${o.id}`)} />}
            {autor && !equipe && (
              <Button title="Gerenciar em Meus relatos" variant="outline" onPress={() => router.navigate('/(tabs)/relatos')} />
            )}
          </View>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 14, lineHeight: 16 }}>
            Relato registrado por usuário; a publicação não equivale a confirmação oficial do fato.
          </Text>
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  mapa: { height: 170, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  secao: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 8 },
});
