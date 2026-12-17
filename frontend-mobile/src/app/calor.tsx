import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import MapView, { Circle, Region } from 'react-native-maps';

import { Text } from '../components/Texto';
import { Badge, CabecalhoPagina, Chip } from '../components/ui';
import { REGIAO_PADRAO } from '../config/api';
import { useAreaAtual } from '../hooks/useAreaAtual';
import { mensagemDeErro } from '../services/http';
import { ocorrenciasApi } from '../services/ocorrencias';
import type { MapaCalor, TipoOcorrencia } from '../services/types';
import { colors, radius, shadow } from '../theme';
import { MAX_LADO_BBOX, PERIODOS, bboxDe, corCalor } from '../utils/mapa';
import { nomeDaRegiao } from '../utils/regiao';

/** Mapa de calor (protótipo: HeatMapScreen): densidade de relatos publicados, com filtros e ranking de áreas. */
export default function MapaDeCalor() {
  const { area, pronta } = useAreaAtual();
  const mapRef = useRef<MapView | null>(null);
  const regiaoRef = useRef<Region>(REGIAO_PADRAO);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reqId = useRef(0);
  const [calor, setCalor] = useState<MapaCalor | null>(null);
  const [tipos, setTipos] = useState<TipoOcorrencia[]>([]);
  const [tipoId, setTipoId] = useState<number | undefined>();
  const [dias, setDias] = useState<number | null>(30);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [areas, setAreas] = useState<{ nome: string; quantidade: number; latitude: number; longitude: number }[]>([]);

  const filtros = useMemo(
    () => ({ tipoId, dataInicio: dias ? new Date(Date.now() - dias * 86400000).toISOString() : undefined }),
    [tipoId, dias],
  );

  const carregar = useCallback(
    async (r: Region) => {
      const id = ++reqId.current;
      if (r.latitudeDelta > MAX_LADO_BBOX || r.longitudeDelta > MAX_LADO_BBOX) {
        setAviso('Aproxime o mapa para carregar o mapa de calor desta área.');
        setCalor(null);
        return;
      }
      setAviso('');
      setCarregando(true);
      setErro('');
      try {
        const celula = Math.min(0.05, Math.max(0.0005, r.latitudeDelta / 25));
        const c = await ocorrenciasApi.calor(bboxDe(r), filtros, Number(celula.toFixed(5)));
        if (id !== reqId.current) return;
        setCalor(c);
        const top = [...c.pontos].sort((a, b) => b.quantidade - a.quantidade).slice(0, 5);
        const nomes = await Promise.all(top.map((p) => nomeDaRegiao(p.latitude, p.longitude)));
        if (id === reqId.current) setAreas(top.map((p, i) => ({ nome: nomes[i], quantidade: p.quantidade, latitude: p.latitude, longitude: p.longitude })));
      } catch (e) {
        if (id === reqId.current) setErro(mensagemDeErro(e));
      } finally {
        if (id === reqId.current) setCarregando(false);
      }
    },
    [filtros],
  );

  const agendar = useCallback(
    (r: Region) => {
      regiaoRef.current = r;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => carregar(r), 450);
    },
    [carregar],
  );

  useEffect(() => {
    carregar(regiaoRef.current);
  }, [carregar]);

  useEffect(() => {
    ocorrenciasApi.tipos().then(setTipos).catch(() => undefined);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (pronta && area.doGps) {
      mapRef.current?.animateToRegion({ latitude: area.latitude, longitude: area.longitude, latitudeDelta: 0.06, longitudeDelta: 0.06 }, 500);
    }
  }, [pronta, area]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <CabecalhoPagina
        titulo="Mapa de calor"
        subtitulo={calor ? `${calor.totalOcorrencias} relato${calor.totalOcorrencias === 1 ? '' : 's'} na área visível` : 'Densidade de relatos publicados'}
        aoVoltar={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
      />
      <View style={{ backgroundColor: '#fff', paddingHorizontal: 12, paddingTop: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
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

      <View style={{ flex: 1 }}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={REGIAO_PADRAO}
          showsUserLocation={area.doGps}
          showsMyLocationButton={false}
          onRegionChangeComplete={agendar}
        >
          {calor?.pontos.map((p, i) => (
            <Circle
              key={`c${i}`}
              center={{ latitude: p.latitude, longitude: p.longitude }}
              radius={(calor.celulaGraus * 111320) / 1.4}
              strokeWidth={0}
              fillColor={corCalor(p.intensidade).replace('rgb', 'rgba').replace(')', `, ${0.25 + 0.4 * p.intensidade})`)}
            />
          ))}
        </MapView>
        {carregando && (
          <View style={s.loading}>
            <ActivityIndicator color={colors.primary} />
          </View>
        )}
        {!!aviso && <Text style={s.faixa}>{aviso}</Text>}
        {!!erro && <Text style={[s.faixa, { color: colors.danger }]}>{erro}</Text>}

        <View style={s.painel}>
          <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' }}>
            {[0, 0.25, 0.5, 0.75, 1].map((i) => (
              <View key={i} style={{ flex: 1, backgroundColor: corCalor(i) }} />
            ))}
          </View>
          <Text style={{ fontSize: 10, color: colors.muted, marginTop: 3 }}>Menos relatos → mais relatos</Text>
          {areas.length > 0 && (
            <View style={{ marginTop: 8 }}>
              <Text style={{ fontWeight: '800', color: colors.text, fontSize: 13, marginBottom: 4 }}>Áreas com mais relatos</Text>
              {areas.slice(0, 3).map((a) => (
                <Pressable
                  key={`${a.latitude}${a.longitude}`}
                  onPress={() => mapRef.current?.animateToRegion({ latitude: a.latitude, longitude: a.longitude, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 500)}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 5 }}
                >
                  <Ionicons name="locate-outline" size={16} color={colors.primary} />
                  <Text style={{ flex: 1, marginLeft: 6, color: colors.text, fontSize: 13 }} numberOfLines={1}>{a.nome}</Text>
                  <Badge texto={String(a.quantidade)} cor={colors.primary} />
                </Pressable>
              ))}
            </View>
          )}
          <Text style={{ fontSize: 10, color: colors.muted, marginTop: 6, lineHeight: 14 }}>
            {calor?.aviso ?? 'A densidade reflete apenas os relatos registrados; não representa a probabilidade real de crime.'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  loading: { position: 'absolute', top: 10, alignSelf: 'center', backgroundColor: '#fff', borderRadius: radius.pill, padding: 8, ...shadow },
  faixa: { position: 'absolute', top: 10, left: 12, right: 12, backgroundColor: '#fff', borderRadius: radius.md, padding: 10, color: colors.warning, fontSize: 12, textAlign: 'center', overflow: 'hidden' },
  painel: { position: 'absolute', left: 10, right: 10, bottom: 12, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, ...shadow },
});
