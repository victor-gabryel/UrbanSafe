import * as Location from 'expo-location';
import { Redirect, router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { Text } from '../components/Texto';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '../components/Logo';
import { BackLink, Banner, Button, Card, Chip, Field } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { emergenciaApi } from '../services/emergencia';
import { mensagemDeErro } from '../services/http';
import { ocorrenciasApi } from '../services/ocorrencias';
import type { ChamadoEmergencia, ConfiguracaoVoz, TipoOcorrencia } from '../services/types';
import { colors } from '../theme';
import { dataHora } from '../utils/formatar';
import { contemPalavraSecreta } from '../utils/voz';

/**
 * O reconhecimento de fala depende de um módulo nativo (expo-speech-recognition) que NÃO existe no Expo Go.
 * Se o módulo estiver instalado (development build), a escuta é real; caso contrário a tela oferece o modo de
 * teste, que simula a fala digitando-a. Em ambos os casos o áudio nunca é enviado ao servidor: só o resultado
 * (palavra reconhecida + localização) vira um acionamento.
 */
function carregarReconhecimento(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-speech-recognition').ExpoSpeechRecognitionModule ?? null;
  } catch {
    return null;
  }
}

export default function Voz() {
  const { logado } = useAuth();
  const [config, setConfig] = useState<ConfiguracaoVoz | null>(null);
  const [palavra, setPalavra] = useState('');
  const [ativo, setAtivo] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'erro' | 'ok' | 'info'; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [fala, setFala] = useState('');
  const [chamado, setChamado] = useState<ChamadoEmergencia | null>(null);
  const [tipos, setTipos] = useState<TipoOcorrencia[]>([]);
  const [descricao, setDescricao] = useState('');
  const [processando, setProcessando] = useState(false);
  const modulo = useRef(carregarReconhecimento()).current;
  const palavraRef = useRef('');
  const subs = useRef<{ remove: () => void }[]>([]);

  const carregar = useCallback(async () => {
    try {
      const c = await emergenciaApi.configuracao();
      setConfig(c);
      setPalavra(c.palavraChave ?? '');
      setAtivo(c.ativo);
      palavraRef.current = c.palavraChave ?? '';
      setTipos((await ocorrenciasApi.tipos()).filter((t) => t.ativo));
    } catch (e) {
      setMsg({ tipo: 'erro', texto: mensagemDeErro(e) });
    }
  }, []);

  useEffect(() => {
    if (logado) carregar();
    return () => {
      subs.current.forEach((s) => s.remove());
      modulo?.stop?.();
    };
  }, [logado, carregar, modulo]);

  if (!logado) return <Redirect href="/login" />;

  async function salvar() {
    setMsg(null);
    if (palavra.trim().length < 3) return setMsg({ tipo: 'erro', texto: 'A palavra secreta deve ter ao menos 3 caracteres.' });
    setSalvando(true);
    try {
      const c = await emergenciaApi.salvarConfiguracao(palavra.trim(), ativo);
      setConfig(c);
      palavraRef.current = c.palavraChave ?? '';
      setMsg({ tipo: 'ok', texto: ativo ? 'Denúncia por voz ativada.' : 'Palavra salva. O recurso está desativado.' });
    } catch (e) {
      setMsg({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setSalvando(false);
    }
  }

  async function disparar() {
    setProcessando(true);
    setMsg(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error('Permissão de localização negada: sem ela o alerta não pode ser enviado.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const c = await emergenciaApi.acionarPorVoz(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy ?? undefined);
      setChamado(c);
    } catch (e) {
      setMsg({ tipo: 'erro', texto: e instanceof Error && !('response' in e) ? e.message : mensagemDeErro(e) });
    } finally {
      setProcessando(false);
    }
  }

  function aoReconhecer(texto: string) {
    setFala(texto);
    if (contemPalavraSecreta(texto, palavraRef.current)) {
      modulo?.stop?.();
      setOuvindo(false);
      disparar();
    }
  }

  async function iniciarEscuta() {
    setMsg(null);
    if (!modulo) return;
    const perm = await modulo.requestPermissionsAsync();
    if (!perm.granted) return setMsg({ tipo: 'erro', texto: 'Permissão de microfone/reconhecimento de fala negada.' });
    subs.current.forEach((s) => s.remove());
    subs.current = [
      modulo.addListener('result', (ev: { results?: { transcript: string }[] }) => aoReconhecer(ev.results?.[0]?.transcript ?? '')),
      modulo.addListener('error', () => setOuvindo(false)),
      modulo.addListener('end', () => setOuvindo(false)),
    ];
    // Reconhecimento no aparelho quando disponível: o áudio não precisa sair do dispositivo.
    modulo.start({ lang: 'pt-BR', interimResults: true, continuous: true, requiresOnDeviceRecognition: false });
    setOuvindo(true);
  }

  function pararEscuta() {
    modulo?.stop?.();
    setOuvindo(false);
  }

  async function acao(fn: () => Promise<ChamadoEmergencia>, ok: string) {
    if (!chamado) return;
    setProcessando(true);
    try {
      setChamado(await fn());
      setMsg({ tipo: 'ok', texto: ok });
    } catch (e) {
      setMsg({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setProcessando(false);
    }
  }

  const pronto = !!config?.ativo;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: colors.primary }}>
        <View style={{ padding: 18, paddingBottom: 20, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <BackLink label="Voltar" onPress={() => router.back()} color="#fff" />
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 4 }}>Denúncia por voz</Text>
            <Text style={{ color: '#D7E5FB' }}>Diga a palavra secreta para sinalizar uma emergência.</Text>
          </View>
          <Logo size={44} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Banner
          tipo="info"
          texto="Este recurso NÃO substitui o 190 (Polícia Militar) ou o 192 (SAMU). Reconhecer a palavra não significa que uma autoridade recebeu o chamado."
        />
        {msg && <Banner tipo={msg.tipo} texto={msg.texto} />}

        {!chamado && (
          <>
            <Card style={{ marginBottom: 14 }}>
              <Text style={{ fontWeight: '800', color: colors.text, marginBottom: 6 }}>1. Palavra secreta</Text>
              <Field label="Palavra ou frase curta (só você conhece)" value={palavra} onChangeText={setPalavra} autoCapitalize="none" />
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                <Switch value={ativo} onValueChange={setAtivo} />
                <Text style={{ marginLeft: 8, color: colors.text }}>Ativar denúncia por voz</Text>
              </View>
              <Button title="Salvar" onPress={salvar} loading={salvando} />
            </Card>

            <Card style={{ marginBottom: 14 }}>
              <Text style={{ fontWeight: '800', color: colors.text, marginBottom: 6 }}>2. Escuta</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 10 }}>
                O reconhecimento acontece no aparelho. Nenhum áudio é enviado ou guardado: só a localização e o acionamento.
                O alerta público tem localização aproximada, é anônimo, não tem texto livre e some em 24 horas.
              </Text>
              {modulo ? (
                ouvindo ? (
                  <Button title="Parar de ouvir" variant="outline" onPress={pararEscuta} />
                ) : (
                  <Button title="Começar a ouvir" onPress={iniciarEscuta} disabled={!pronto || processando} />
                )
              ) : (
                <>
                  <Banner
                    tipo="info"
                    texto="Reconhecimento de voz indisponível neste build (Expo Go não inclui o módulo nativo). Use o modo de teste abaixo ou gere um development build com expo-speech-recognition."
                  />
                  <Field label="Modo de teste: digite o que seria dito" value={fala} onChangeText={setFala} autoCapitalize="none" />
                  <Button title="Simular fala" onPress={() => aoReconhecer(fala)} disabled={!pronto || processando} loading={processando} />
                </>
              )}
              {!pronto && <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>Salve e ative a palavra secreta para usar a escuta.</Text>}
              {ouvindo && !!fala && <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>Ouvido: {fala}</Text>}
            </Card>
          </>
        )}

        {chamado && (
          <Card>
            <Text style={{ fontWeight: '800', color: colors.text, fontSize: 16 }}>Chamado #{chamado.id} — {chamado.status}</Text>
            <Text style={{ color: colors.muted, marginTop: 4, fontSize: 12 }}>Acionado em {dataHora(chamado.dataAcionamento)}</Text>
            <Text style={{ color: colors.text, marginTop: 8 }}>{chamado.aviso}</Text>

            {(chamado.status === 'ACIONADA' || chamado.status === 'RECEBIDA') && (
              <>
                <Text style={{ fontWeight: '700', color: colors.text, marginTop: 14, marginBottom: 6 }}>Quando for seguro, informe o tipo (opcional)</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {tipos.map((t) => (
                    <Chip
                      key={t.id}
                      label={t.nome}
                      ativo={chamado.tipoOcorrenciaId === t.id}
                      onPress={() => acao(() => emergenciaApi.complementar(chamado.id, { tipoOcorrenciaId: t.id }), 'Tipo informado.')}
                    />
                  ))}
                </View>
                <Field label="Descrição (fica só no seu chamado, não no mapa)" value={descricao} onChangeText={setDescricao} multiline />
                <Button
                  title="Salvar descrição"
                  variant="outline"
                  disabled={!descricao.trim() || processando}
                  onPress={() => acao(() => emergenciaApi.complementar(chamado.id, { descricao: descricao.trim() }), 'Descrição salva.')}
                />
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <Button title="Cancelar acionamento" variant="outline" style={{ flex: 1 }} disabled={processando}
                    onPress={() => acao(() => emergenciaApi.cancelar(chamado.id), 'Acionamento cancelado e marcador retirado do mapa.')} />
                  <Button title="Estou seguro(a)" style={{ flex: 1 }} disabled={processando}
                    onPress={() => acao(() => emergenciaApi.encerrar(chamado.id), 'Chamado encerrado e marcador retirado do mapa.')} />
                </View>
              </>
            )}
            {(chamado.status === 'CANCELADA' || chamado.status === 'ENCERRADA') && (
              <Button title="Novo acionamento" variant="outline" style={{ marginTop: 12 }} onPress={() => { setChamado(null); setFala(''); setMsg(null); }} />
            )}
          </Card>
        )}
      </ScrollView>
    </View>
  );
}
