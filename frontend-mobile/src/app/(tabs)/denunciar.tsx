import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '../../components/Texto';
import { Banner, Button, CabecalhoPagina, Chip, Field, RequerLogin } from '../../components/ui';
import { REGIAO_PADRAO } from '../../config/api';
import { mensagemDeErro } from '../../services/http';
import { ocorrenciasApi } from '../../services/ocorrencias';
import type { TipoOcorrencia } from '../../services/types';
import { colors, corDoTipo, radius } from '../../theme';
import { lerDataHoraBR } from '../../utils/formatar';

type Quando = 'agora' | '1h' | '3h' | 'ontem' | 'outra';
const QUANDO: { id: Quando; rotulo: string }[] = [
  { id: 'agora', rotulo: 'Agora' },
  { id: '1h', rotulo: 'Há 1 hora' },
  { id: '3h', rotulo: 'Há 3 horas' },
  { id: 'ontem', rotulo: 'Ontem' },
  { id: 'outra', rotulo: 'Outra data' },
];

type Coord = { latitude: number; longitude: number };

export default function Denunciar() {
  return (
    <RequerLogin mensagem="Para registrar uma ocorrência é necessário ter uma conta. Você pode continuar consultando o mapa como visitante.">
      <Formulario />
    </RequerLogin>
  );
}

/** Registro de ocorrência (protótipo: RegisterOccurrence) enviando para POST /api/ocorrencias. */
function Formulario() {
  const [tipos, setTipos] = useState<TipoOcorrencia[]>([]);
  const [tipoId, setTipoId] = useState<number | null>(null);
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [quando, setQuando] = useState<Quando>('agora');
  const [outraData, setOutraData] = useState('');
  const [endereco, setEndereco] = useState('');
  const [coord, setCoord] = useState<Coord | null>(null);
  const [anonimo, setAnonimo] = useState(false);
  const [foto, setFoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [loading, setLoading] = useState(false);
  const [locando, setLocando] = useState(false);
  const [mapaAberto, setMapaAberto] = useState(false);
  const [escolhido, setEscolhido] = useState<Coord | null>(null);

  useEffect(() => {
    ocorrenciasApi.tipos().then(setTipos).catch((e) => setErro(mensagemDeErro(e)));
  }, []);

  async function preencherEndereco(c: Coord) {
    try {
      const [a] = await Location.reverseGeocodeAsync(c);
      if (a) setEndereco([a.street, a.district ?? a.subregion, a.city].filter(Boolean).join(', '));
    } catch {
      /* endereço é opcional */
    }
  }

  async function usarLocalizacao() {
    setErro('');
    setLocando(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return setErro('Permissão de localização negada.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const c = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setCoord(c);
      if (!endereco) preencherEndereco(c);
    } catch {
      setErro('Não foi possível obter sua localização.');
    } finally {
      setLocando(false);
    }
  }

  function confirmarPontoNoMapa() {
    if (!escolhido) return;
    setCoord(escolhido);
    setMapaAberto(false);
    preencherEndereco(escolhido);
  }

  async function escolherFoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return setErro('Permissão para acessar fotos negada.');
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!r.canceled) setFoto(r.assets[0]);
  }

  function dataDoFato(): Date | null | 'invalida' {
    const agora = Date.now();
    if (quando === 'agora') return new Date(agora);
    if (quando === '1h') return new Date(agora - 3600000);
    if (quando === '3h') return new Date(agora - 3 * 3600000);
    if (quando === 'ontem') return new Date(agora - 86400000);
    if (!outraData.trim()) return null;
    const d = lerDataHoraBR(outraData);
    return d && d.getTime() <= agora ? d : 'invalida';
  }

  async function enviar() {
    setErro('');
    setSucesso('');
    if (!tipoId) return setErro('Escolha o tipo de ocorrência.');
    if (titulo.trim().length < 3) return setErro('Informe um título.');
    if (!descricao.trim()) return setErro('Descreva o que aconteceu.');
    if (!coord) return setErro('Defina o local: use sua localização atual ou escolha o ponto no mapa.');
    const data = dataDoFato();
    if (data === 'invalida') return setErro('Data inválida. Use dd/mm/aaaa hh:mm, sem datas futuras.');

    setLoading(true);
    try {
      const criada = await ocorrenciasApi.criar({
        tipoOcorrenciaId: tipoId,
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        latitude: coord.latitude,
        longitude: coord.longitude,
        endereco: endereco.trim() || undefined,
        dataOcorrencia: (data ?? new Date()).toISOString(),
        anonimato: anonimo,
      });

      let extra = '';
      if (foto) {
        try {
          await ocorrenciasApi.enviarMidia(criada.id, {
            uri: foto.uri,
            name: foto.fileName ?? `foto-${criada.id}.jpg`,
            type: foto.mimeType ?? 'image/jpeg',
          });
        } catch (e) {
          extra = ` A foto não pôde ser anexada: ${mensagemDeErro(e)}`;
        }
      }
      setSucesso(
        (criada.status === 'PENDENTE'
          ? 'Ocorrência enviada e aguardando moderação antes de aparecer no mapa.'
          : 'Ocorrência registrada e publicada.') + extra,
      );
      setTitulo('');
      setDescricao('');
      setEndereco('');
      setCoord(null);
      setFoto(null);
      setTipoId(null);
      setQuando('agora');
      setOutraData('');
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setLoading(false);
    }
  }

  const regiaoMapa = {
    latitude: (escolhido ?? coord)?.latitude ?? REGIAO_PADRAO.latitude,
    longitude: (escolhido ?? coord)?.longitude ?? REGIAO_PADRAO.longitude,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <CabecalhoPagina titulo="Registrar ocorrência" subtitulo="Ajude a comunidade relatando o que aconteceu." />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
          {!!erro && <Banner tipo="erro" texto={erro} />}
          {!!sucesso && (
            <View>
              <Banner tipo="ok" texto={sucesso} />
              <Button title="Ver meus relatos" variant="outline" onPress={() => router.navigate('/(tabs)/relatos')} style={{ marginBottom: 14 }} />
            </View>
          )}

          <Text style={sec}>TIPO DE OCORRÊNCIA</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 }}>
            {tipos.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setTipoId(t.id)}
                style={{
                  flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill,
                  marginRight: 8, marginBottom: 8, backgroundColor: tipoId === t.id ? colors.primary : '#fff', borderWidth: 1,
                  borderColor: tipoId === t.id ? colors.primary : colors.border,
                }}
              >
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tipoId === t.id ? '#fff' : corDoTipo(t.id, t.nome), marginRight: 6 }} />
                <Text style={{ color: tipoId === t.id ? '#fff' : colors.text, fontWeight: '600', fontSize: 13 }}>{t.nome}</Text>
              </Pressable>
            ))}
          </View>

          <Field label="Título" placeholder="Ex.: Celular furtado no ponto de ônibus" value={titulo} onChangeText={setTitulo} maxLength={150} />
          <Field
            label="Descrição"
            placeholder="Descreva de forma objetiva o que aconteceu"
            value={descricao}
            onChangeText={setDescricao}
            multiline
            style={{ height: 110, paddingTop: 12, textAlignVertical: 'top' }}
            maxLength={5000}
          />

          <Text style={sec}>QUANDO ACONTECEU</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {QUANDO.map((q) => (
              <Chip key={q.id} label={q.rotulo} ativo={quando === q.id} onPress={() => setQuando(q.id)} />
            ))}
          </View>
          {quando === 'outra' && (
            <Field label="Data e hora (dd/mm/aaaa hh:mm)" placeholder="24/09/2026 18:30" value={outraData} onChangeText={setOutraData} keyboardType="numbers-and-punctuation" />
          )}

          <Text style={[sec, { marginTop: 6 }]}>LOCAL</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <Button title={locando ? 'Obtendo…' : 'Minha localização'} variant="outline" onPress={usarLocalizacao} loading={locando} style={{ flex: 1 }} />
            <Button
              title="Escolher no mapa"
              variant="outline"
              onPress={() => {
                setEscolhido(coord);
                setMapaAberto(true);
              }}
              style={{ flex: 1 }}
            />
          </View>
          {coord && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Text style={{ color: colors.text, marginLeft: 6, fontSize: 13 }}>Local definido ({coord.latitude.toFixed(4)}, {coord.longitude.toFixed(4)})</Text>
            </View>
          )}
          <Field label="Endereço (opcional)" placeholder="Rua, bairro" value={endereco} onChangeText={setEndereco} maxLength={500} />

          <Text style={sec}>EVIDÊNCIA (OPCIONAL)</Text>
          <Pressable onPress={escolherFoto} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
            <Ionicons name="image-outline" size={22} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '600', marginLeft: 8 }}>{foto ? 'Trocar foto' : 'Anexar foto'}</Text>
          </Pressable>
          {foto && <Image source={{ uri: foto.uri }} style={{ width: '100%', height: 160, borderRadius: radius.md, marginBottom: 14 }} />}

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
            <Text style={{ color: colors.text, flex: 1 }}>Ocultar meu nome para outros usuários</Text>
            <Switch value={anonimo} onValueChange={setAnonimo} trackColor={{ true: colors.primary }} />
          </View>

          <Button title="Enviar ocorrência" onPress={enviar} loading={loading} />
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 12, lineHeight: 16 }}>
            Seu relato passa por moderação antes de aparecer no mapa. Em emergência, ligue 190.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={mapaAberto} animationType="slide" onRequestClose={() => setMapaAberto(false)}>
        <View style={{ flex: 1 }}>
          <CabecalhoPagina titulo="Escolher local" subtitulo="Toque no mapa para posicionar o ponto." aoVoltar={() => setMapaAberto(false)} />
          <MapView
            style={{ flex: 1 }}
            initialRegion={regiaoMapa}
            onPress={(e) => setEscolhido(e.nativeEvent.coordinate)}
          >
            {escolhido && (
              <Marker
                coordinate={escolhido}
                draggable
                onDragEnd={(e) => setEscolhido(e.nativeEvent.coordinate)}
              />
            )}
          </MapView>
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: '#fff', padding: 14 }}>
            <Button title="Confirmar local" onPress={confirmarPontoNoMapa} disabled={!escolhido} />
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const sec = { fontSize: 11, fontWeight: '700' as const, color: colors.muted, marginBottom: 8, letterSpacing: 0.5 };
