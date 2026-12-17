import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { Text } from '../../components/Texto';
import { Badge, Banner, Button, CabecalhoPagina, Field } from '../../components/ui';
import { REGIAO_PADRAO } from '../../config/api';
import { useAuth } from '../../context/AuthContext';
import { mensagemDeErro } from '../../services/http';
import { rotasApi } from '../../services/rotas';
import type { PerfilDeslocamento, PontoRota, RotaCalculada, RotaResumo } from '../../services/types';
import { colors, radius } from '../../theme';
import { dataCurta, formatarDistancia, formatarDuracao } from '../../utils/formatar';

const MODOS: { id: PerfilDeslocamento; label: string; icone: keyof typeof Ionicons.glyphMap; mapas: 'walking' | 'bicycling' }[] = [
  { id: 'A_PE', label: 'A pé', icone: 'walk-outline', mapas: 'walking' },
  { id: 'BICICLETA', label: 'Bicicleta', icone: 'bicycle-outline', mapas: 'bicycling' },
];

async function geocodificar(texto: string): Promise<PontoRota | null> {
  const r = await Location.geocodeAsync(texto.trim());
  return r.length === 0 ? null : { latitude: r[0].latitude, longitude: r[0].longitude, rotulo: texto.trim() };
}

async function minhaLocalizacao(): Promise<PontoRota> {
  let perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new Error('Permissão de localização negada. Informe a origem manualmente.');
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { latitude: pos.coords.latitude, longitude: pos.coords.longitude, rotulo: 'Minha localização' };
}

/** Faixas do indicador informativo de exposição (0–100). Não é garantia de segurança. */
function faixaExposicao(indice: number | null): { cor: string; rotulo: string } {
  if (indice === null) return { cor: colors.muted, rotulo: 'Sem dados' };
  if (indice < 34) return { cor: colors.success, rotulo: 'Baixa' };
  if (indice < 67) return { cor: '#D97706', rotulo: 'Média' };
  return { cor: colors.danger, rotulo: 'Alta' };
}

/** Rotas (protótipo: RoutesScreen): compara a pé x bicicleta com o indicador de exposição do backend. */
export default function Rotas() {
  const { logado } = useAuth();
  const params = useLocalSearchParams<{ destLat?: string; destLon?: string; destNome?: string }>();
  const mapRef = useRef<MapView | null>(null);
  const [origemTexto, setOrigemTexto] = useState('');
  const [destinoTexto, setDestinoTexto] = useState('');
  const [origemFixa, setOrigemFixa] = useState<PontoRota | null>(null);
  const [destinoFixo, setDestinoFixo] = useState<PontoRota | null>(null);
  const [erro, setErro] = useState('');
  const [loading, setLoading] = useState(false);
  const [rotas, setRotas] = useState<Partial<Record<PerfilDeslocamento, RotaCalculada>>>({});
  const [modo, setModo] = useState<PerfilDeslocamento>('A_PE');
  const [historico, setHistorico] = useState<RotaResumo[]>([]);

  // Destino vindo do detalhe de uma ocorrência ("Traçar rota até aqui").
  useEffect(() => {
    if (params.destLat && params.destLon) {
      const lat = Number(params.destLat);
      const lon = Number(params.destLon);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        const nome = params.destNome || 'Local da ocorrência';
        setDestinoFixo({ latitude: lat, longitude: lon, rotulo: nome });
        setDestinoTexto(nome);
        setRotas({});
      }
    }
  }, [params.destLat, params.destLon, params.destNome]);

  const carregarHistorico = useCallback(async () => {
    if (!logado) return setHistorico([]);
    try {
      setHistorico((await rotasApi.historico(1, 5)).itens);
    } catch {
      /* histórico é complementar */
    }
  }, [logado]);

  useEffect(() => {
    carregarHistorico();
  }, [carregarHistorico]);

  async function calcular() {
    setErro('');
    if (!destinoFixo && !destinoTexto.trim()) return setErro('Informe o endereço de destino.');
    setLoading(true);
    try {
      const origem = origemFixa ?? (origemTexto.trim() ? await geocodificar(origemTexto) : await minhaLocalizacao());
      if (!origem) return setErro('Origem não encontrada. Tente incluir bairro e cidade.');
      const destino = destinoFixo ?? (await geocodificar(destinoTexto));
      if (!destino) return setErro('Destino não encontrado. Tente incluir bairro e cidade.');

      const [a, b] = await Promise.allSettled(MODOS.map((m) => rotasApi.calcular(origem, destino, m.id)));
      const novas: Partial<Record<PerfilDeslocamento, RotaCalculada>> = {};
      if (a.status === 'fulfilled') novas.A_PE = a.value;
      if (b.status === 'fulfilled') novas.BICICLETA = b.value;
      if (!novas.A_PE && !novas.BICICLETA) {
        const motivo = a.status === 'rejected' ? a.reason : b.status === 'rejected' ? b.reason : null;
        throw motivo ?? new Error('Não foi possível calcular a rota.');
      }
      setRotas(novas);
      const escolhido: PerfilDeslocamento = novas[modo] ? modo : novas.A_PE ? 'A_PE' : 'BICICLETA';
      setModo(escolhido);
      ajustarMapa(novas[escolhido]);
      carregarHistorico();
    } catch (e) {
      setRotas({});
      setErro(mensagemDeErro(e));
    } finally {
      setLoading(false);
    }
  }

  function ajustarMapa(r?: RotaCalculada) {
    if (!r) return;
    const pontos = r.geometria.coordenadas.map(([lon, lat]) => ({ latitude: lat, longitude: lon }));
    setTimeout(() => mapRef.current?.fitToCoordinates(pontos, { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: true }), 300);
  }

  function trocar() {
    setOrigemTexto(destinoTexto);
    setDestinoTexto(origemTexto);
    setOrigemFixa(destinoFixo);
    setDestinoFixo(origemFixa);
    setRotas({});
  }

  function usarHistorico(h: RotaResumo) {
    setOrigemFixa({ latitude: Number(h.origemLatitude), longitude: Number(h.origemLongitude), rotulo: h.origem });
    setDestinoFixo({ latitude: Number(h.destinoLatitude), longitude: Number(h.destinoLongitude), rotulo: h.destino });
    setOrigemTexto(h.origem ?? 'Origem salva');
    setDestinoTexto(h.destino ?? 'Destino salvo');
    setRotas({});
  }

  function excluirHistorico(h: RotaResumo) {
    Alert.alert('Remover do histórico', 'Esta consulta será removida do seu histórico de rotas.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover', style: 'destructive',
        onPress: async () => {
          try {
            await rotasApi.excluir(h.id);
            setHistorico((a) => a.filter((x) => x.id !== h.id));
          } catch (e) {
            setErro(mensagemDeErro(e));
          }
        },
      },
    ]);
  }

  const rota = rotas[modo];
  const exp = rota?.exposicao;
  const linha = rota?.geometria.coordenadas.map(([lon, lat]) => ({ latitude: lat, longitude: lon })) ?? [];
  const calculadas = MODOS.filter((m) => rotas[m.id]);
  const menorExposicao = calculadas.length > 1
    ? calculadas.reduce((m, c) => ((rotas[c.id]?.exposicao.indice ?? 101) < (rotas[m.id]?.exposicao.indice ?? 101) ? c : m)).id
    : null;

  function abrirNoApp() {
    if (!rota) return;
    const m = MODOS.find((x) => x.id === modo)?.mapas ?? 'walking';
    const url =
      `https://www.google.com/maps/dir/?api=1&origin=${rota.origem.latitude},${rota.origem.longitude}` +
      `&destination=${rota.destino.latitude},${rota.destino.longitude}&travelmode=${m}`;
    Linking.openURL(url).catch(() => setErro('Não foi possível abrir o app de mapas.'));
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <CabecalhoPagina titulo="Comparar rotas" subtitulo="Compare o trajeto a pé e de bicicleta e veja a exposição a ocorrências registradas." />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
        {!!erro && <Banner tipo="erro" texto={erro} />}

        <View style={s.cartao}>
          <Field
            label="Origem"
            placeholder="Vazio = minha localização atual"
            value={origemTexto}
            onChangeText={(t) => { setOrigemTexto(t); setOrigemFixa(null); }}
          />
          <View style={{ alignItems: 'center', marginTop: -6, marginBottom: 8 }}>
            <Pressable onPress={trocar} style={s.trocar} accessibilityLabel="Inverter origem e destino">
              <Ionicons name="swap-vertical" size={18} color={colors.primary} />
            </Pressable>
          </View>
          <Field
            label="Destino"
            placeholder="Rua, bairro ou ponto de referência"
            value={destinoTexto}
            onChangeText={(t) => { setDestinoTexto(t); setDestinoFixo(null); }}
          />
          <Button title="Comparar rotas" onPress={calcular} loading={loading} />
        </View>

        {calculadas.length > 0 && rota && exp && (
          <View style={{ marginTop: 16 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {calculadas.map((m) => {
                const r = rotas[m.id]!;
                const f = faixaExposicao(r.exposicao.indice);
                const ativo = modo === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => { setModo(m.id); ajustarMapa(r); }}
                    style={[s.opcao, ativo && { borderColor: colors.primary, backgroundColor: colors.primaryLight }]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons name={m.icone} size={20} color={colors.primary} />
                      <Text style={{ marginLeft: 6, fontWeight: '800', color: colors.text }}>{m.label}</Text>
                    </View>
                    <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text, marginTop: 6 }}>{formatarDuracao(r.duracaoSegundos)}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>{formatarDistancia(r.distanciaMetros)}</Text>
                    <View style={{ marginTop: 8 }}>
                      <Badge texto={`Exposição ${f.rotulo.toLowerCase()}${r.exposicao.indice !== null ? ` · ${Math.round(r.exposicao.indice)}` : ''}`} cor={f.cor} />
                    </View>
                    {menorExposicao === m.id && (
                      <Text style={{ color: colors.success, fontSize: 11, fontWeight: '700', marginTop: 6 }}>Menor exposição</Text>
                    )}
                  </Pressable>
                );
              })}
            </View>

            <View style={s.mapa}>
              <MapView ref={mapRef} style={StyleSheet.absoluteFill} initialRegion={REGIAO_PADRAO}>
                <Polyline coordinates={linha} strokeColor={colors.primary} strokeWidth={5} />
                <Marker coordinate={{ latitude: rota.origem.latitude, longitude: rota.origem.longitude }} title="Origem" pinColor="green" />
                <Marker coordinate={{ latitude: rota.destino.latitude, longitude: rota.destino.longitude }} title="Destino" />
              </MapView>
            </View>

            <View style={s.cartao}>
              <Text style={{ color: colors.text, fontSize: 13, lineHeight: 18 }}>
                {exp.indice === null
                  ? exp.observacao ?? 'Indicador não calculado.'
                  : `${exp.ocorrenciasProximas} ocorrência(s) publicada(s) a até ${exp.distanciaBuscaMetros} m do percurso nos últimos ${exp.periodoDias} dias.`}
              </Text>
              <Text style={{ color: colors.muted, marginTop: 8, fontSize: 11, lineHeight: 16 }}>{exp.aviso}</Text>
            </View>
            <Button title="Abrir no app de mapas" variant="outline" onPress={abrirNoApp} />
          </View>
        )}

        {logado && historico.length > 0 && (
          <View style={{ marginTop: 22 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 8 }}>Consultas recentes</Text>
            <View style={s.lista}>
              {historico.map((h, i) => (
                <View key={h.id} style={[s.linha, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                  <Pressable style={{ flex: 1 }} onPress={() => usarHistorico(h)}>
                    <Text style={{ color: colors.text, fontWeight: '600' }} numberOfLines={1}>{h.origem ?? 'Origem'} → {h.destino ?? 'Destino'}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {dataCurta(h.dataCalculo)}{h.distancia ? ` · ${formatarDistancia(Number(h.distancia))}` : ''}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => excluirHistorico(h)} hitSlop={10} accessibilityLabel="Remover do histórico">
                    <Ionicons name="trash-outline" size={18} color={colors.muted} />
                  </Pressable>
                </View>
              ))}
            </View>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>Toque em uma consulta para reutilizar origem e destino.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  cartao: { backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 12 },
  trocar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  opcao: { flex: 1, backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, padding: 12 },
  mapa: { height: 240, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, marginVertical: 12 },
  lista: { backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', padding: 13, gap: 10 },
});
