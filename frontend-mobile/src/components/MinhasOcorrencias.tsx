import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, View } from 'react-native';
import { Text } from './Texto';

import { Banner, Button } from './ui';
import { API_URL } from '../config/api';
import { mensagemDeErro } from '../services/http';
import { marcadoresApi } from '../services/marcadores';
import { ocorrenciasApi } from '../services/ocorrencias';
import { tokenStorage } from '../services/tokenStorage';
import type { Midia, Ocorrencia, Renovacao } from '../services/types';
import { colors, radius } from '../theme';
import { dataCurta, dataHora } from '../utils/formatar';

const ROTULO_RENOVACAO = { PENDENTE: 'aguardando moderador', APLICADA: 'aprovada', REJEITADA: 'rejeitada' } as const;

function Resumo({ o }: { o: Ocorrencia }) {
  if (o.status !== 'PUBLICADA') return null;
  const sit = o.situacaoMarcador;
  let texto = '';
  let cor: string = colors.muted;
  if (sit === 'ATIVO') {
    texto = `Marcador ativo até ${dataCurta(o.marcadorExpiraEm)}.`;
    cor = colors.success;
  } else if (sit === 'ATIVO_JANELA_RENOVACAO') {
    texto = `Próximo do vencimento: vence em ${dataCurta(o.marcadorExpiraEm)}. É necessária uma nova confirmação da situação da região.`;
    cor = colors.warning;
  } else if (sit === 'EXPIRADO') {
    texto = `Marcador expirado em ${dataCurta(o.marcadorExpiraEm)}: deixou de aparecer no mapa. Registre uma nova ocorrência para confirmar a situação.`;
    cor = colors.danger;
  } else {
    texto = 'Marcador removido.';
  }
  return <Text style={{ color: cor, fontSize: 12, marginTop: 4, fontWeight: '600' }}>{texto}</Text>;
}

function Item({ o, aoMudar }: { o: Ocorrencia; aoMudar: () => void }) {
  const [aberto, setAberto] = useState(false);
  const [midias, setMidias] = useState<Midia[]>([]);
  const [historico, setHistorico] = useState<Renovacao[]>([]);
  const [msg, setMsg] = useState<{ tipo: 'erro' | 'ok'; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const headers = { Authorization: `Bearer ${tokenStorage.getAccess() ?? ''}` };

  const carregar = useCallback(async () => {
    const [m, h] = await Promise.allSettled([marcadoresApi.midias(o.id), marcadoresApi.historico(o.id)]);
    if (m.status === 'fulfilled') setMidias(m.value);
    if (h.status === 'fulfilled') setHistorico(h.value);
  }, [o.id]);

  useEffect(() => {
    if (aberto) carregar();
  }, [aberto, carregar]);

  const pendente = historico.some((r) => r.status === 'PENDENTE');
  const ativo = o.situacaoMarcador === 'ATIVO' || o.situacaoMarcador === 'ATIVO_JANELA_RENOVACAO';
  const limite = (o.totalRenovacoes ?? 0) >= (o.maxRenovacoes ?? Number.MAX_SAFE_INTEGER);
  const podeRenovar = o.status === 'PUBLICADA' && o.situacaoMarcador === 'ATIVO_JANELA_RENOVACAO' && !pendente && !limite;

  async function renovar() {
    setMsg(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return setMsg({ tipo: 'erro', texto: 'Permissão para acessar fotos negada.' });
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (r.canceled) return;
    const a = r.assets[0];
    setOcupado(true);
    try {
      // 1) envia a NOVA mídia como evidência; 2) pede a renovação anexando essa evidência.
      const midia = await marcadoresApi.enviarEvidencia(o.id, {
        uri: a.uri, name: a.fileName ?? `evidencia-${o.id}.jpg`, type: a.mimeType ?? 'image/jpeg',
      });
      await marcadoresApi.solicitar(o.id, { midiaIds: [midia.id] });
      setMsg({ tipo: 'ok', texto: 'Evidência enviada. A renovação aguarda a análise de um moderador; o prazo só muda se for aprovada.' });
      await carregar();
      aoMudar();
    } catch (e) {
      setMsg({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setOcupado(false);
    }
  }

  function remover() {
    Alert.alert('Remover marcador', 'O marcador deixa de aparecer no mapa. O histórico é preservado. Deseja continuar?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover', style: 'destructive',
        onPress: async () => {
          setOcupado(true);
          try {
            await marcadoresApi.removerMarcador(o.id);
            aoMudar();
          } catch (e) {
            setMsg({ tipo: 'erro', texto: mensagemDeErro(e) });
          } finally {
            setOcupado(false);
          }
        },
      },
    ]);
  }

  return (
    <View style={{ padding: 14 }}>
      <Text onPress={() => setAberto(!aberto)} style={{ fontWeight: '700', color: colors.text }}>
        {o.titulo}  <Text style={{ color: colors.primary, fontSize: 12 }}>{aberto ? 'ocultar' : 'detalhes'}</Text>
      </Text>
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
        {o.tipo.nome} · {dataCurta(o.dataOcorrencia ?? o.dataCadastro)} · {o.status}
      </Text>
      <Resumo o={o} />
      {aberto && (
        <View style={{ marginTop: 10 }}>
          {msg && <Banner tipo={msg.tipo} texto={msg.texto} />}
          {midias.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              {midias.map((m) =>
                m.tipoConteudo?.startsWith('image/') ? (
                  <Image
                    key={m.id}
                    source={{ uri: `${API_URL}${m.arquivoUrl}`, headers }}
                    style={{ width: 76, height: 76, borderRadius: radius.sm, marginRight: 6, marginBottom: 6, backgroundColor: colors.border }}
                  />
                ) : (
                  <Text key={m.id} style={{ fontSize: 12, color: colors.muted, marginRight: 8 }}>{m.nomeArquivo}</Text>
                ),
              )}
            </View>
          ) : (
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 8 }}>Sem mídias anexadas.</Text>
          )}

          {historico.length > 0 && (
            <View style={{ marginBottom: 8 }}>
              <Text style={{ fontWeight: '700', fontSize: 12, color: colors.text }}>Renovações</Text>
              {historico.map((r) => (
                <Text key={r.id} style={{ fontSize: 12, color: colors.muted }}>
                  {dataHora(r.dataSolicitacao)} · {ROTULO_RENOVACAO[r.status]}
                  {r.prazoNovo ? ` · novo prazo ${dataCurta(r.prazoNovo)}` : ''}
                  {r.justificativaDecisao ? ` · ${r.justificativaDecisao}` : ''}
                </Text>
              ))}
            </View>
          )}

          {podeRenovar && <Button title="Renovar com nova mídia" onPress={renovar} loading={ocupado} />}
          {o.status === 'PUBLICADA' && o.situacaoMarcador === 'ATIVO_JANELA_RENOVACAO' && pendente && (
            <Text style={{ color: colors.muted, fontSize: 12 }}>Há uma renovação aguardando análise.</Text>
          )}
          {o.status === 'PUBLICADA' && o.situacaoMarcador === 'ATIVO_JANELA_RENOVACAO' && limite && !pendente && (
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              O limite de renovações deste tipo foi atingido. Se a situação persistir, faça um novo registro.
            </Text>
          )}
          {ativo && <Button title="Remover marcador" variant="outline" onPress={remover} disabled={ocupado} style={{ marginTop: 8 }} />}
        </View>
      )}
    </View>
  );
}

/** "Minhas ocorrências": situação do marcador, mídias, renovação com nova evidência e remoção. */
export default function MinhasOcorrencias({ recarregar }: { recarregar?: number }) {
  const [itens, setItens] = useState<Ocorrencia[] | null>(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    try {
      setItens((await ocorrenciasApi.minhas()).itens);
      setErro('');
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar, recarregar]);

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: 14 }}>
      {!!erro && <Text style={{ padding: 16, color: colors.danger }}>{erro}</Text>}
      {itens === null && !erro && <Text style={{ padding: 16, color: colors.muted }}>Carregando…</Text>}
      {itens?.length === 0 && <Text style={{ padding: 16, color: colors.muted }}>Você ainda não registrou ocorrências.</Text>}
      {itens?.map((o, i) => (
        <View key={o.id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.border }}>
          <Item o={o} aoMudar={carregar} />
        </View>
      ))}
    </View>
  );
}
