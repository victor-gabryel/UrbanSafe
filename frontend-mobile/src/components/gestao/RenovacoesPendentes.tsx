import React, { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Image, RefreshControl, ScrollView, Switch, View } from 'react-native';
import { Text } from '../Texto';

import { Banner, Button, Cabecalho, Card, Field, Vazio } from '../ui';
import { API_URL } from '../../config/api';
import { mensagemDeErro } from '../../services/http';
import { marcadoresApi } from '../../services/marcadores';
import { ocorrenciasApi } from '../../services/ocorrencias';
import { tokenStorage } from '../../services/tokenStorage';
import type { Midia, Ocorrencia, Renovacao } from '../../services/types';
import { colors, radius } from '../../theme';
import { dataCurta, dataHora } from '../../utils/formatar';

interface Linha {
  r: Renovacao;
  o: Ocorrencia | null;
  midias: Midia[];
}

function Cartao({ l, aoDecidir }: { l: Linha; aoDecidir: () => void }) {
  const [justificativa, setJustificativa] = useState('');
  const [excecao, setExcecao] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'erro' | 'ok'; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const headers = { Authorization: `Bearer ${tokenStorage.getAccess() ?? ''}` };

  async function decidir(aprovar: boolean) {
    setMsg(null);
    if (!aprovar && justificativa.trim().length < 3) return setMsg({ tipo: 'erro', texto: 'Informe a justificativa para rejeitar.' });
    setOcupado(true);
    try {
      await marcadoresApi.decidir(l.r.id, aprovar, justificativa.trim() || undefined, excecao || undefined);
      aoDecidir();
    } catch (e) {
      setMsg({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Card style={{ marginBottom: 12 }}>
      <Text style={{ fontWeight: '800', color: colors.text }}>{l.o?.titulo ?? `Ocorrência #${l.r.ocorrenciaId}`}</Text>
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
        {l.o?.tipo.nome ?? ''} · vence em {dataCurta(l.r.prazoAnterior)} · pedido em {dataHora(l.r.dataSolicitacao)}
      </Text>
      {l.o && (
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          Renovações já aprovadas: {l.o.totalRenovacoes ?? 0} de {l.o.maxRenovacoes ?? '—'}
        </Text>
      )}
      {!!l.r.observacao && <Text style={{ color: colors.text, marginTop: 6 }}>“{l.r.observacao}”</Text>}

      <Text style={{ fontWeight: '700', fontSize: 12, color: colors.text, marginTop: 10, marginBottom: 6 }}>Nova evidência enviada</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {l.midias.map((m) =>
          m.tipoConteudo?.startsWith('image/') ? (
            <Image
              key={m.id}
              source={{ uri: `${API_URL}${m.arquivoUrl}`, headers }}
              style={{ width: 96, height: 96, borderRadius: radius.sm, marginRight: 6, marginBottom: 6, backgroundColor: colors.border }}
            />
          ) : (
            <Text key={m.id} style={{ fontSize: 12, color: colors.muted, marginRight: 8 }}>{m.nomeArquivo}</Text>
          ),
        )}
        {l.midias.length === 0 && !l.r.ocorrenciaEvidenciaId && <Text style={{ color: colors.danger, fontSize: 12 }}>Nenhuma mídia carregada.</Text>}
      </View>
      {!!l.r.ocorrenciaEvidenciaId && (
        <Text style={{ fontSize: 12, color: colors.muted }}>Nova ocorrência de evidência: #{l.r.ocorrenciaEvidenciaId}</Text>
      )}

      {msg && <Banner tipo={msg.tipo} texto={msg.texto} />}
      <Field label="Justificativa (obrigatória ao rejeitar)" value={justificativa} onChangeText={setJustificativa} multiline />
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
        <Switch value={excecao} onValueChange={setExcecao} />
        <Text style={{ marginLeft: 8, color: colors.muted, fontSize: 12, flex: 1 }}>
          Aprovar como exceção ao limite de renovações (exige justificativa)
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Aprovar" onPress={() => decidir(true)} loading={ocupado} style={{ flex: 1 }} />
        <Button title="Rejeitar" variant="outline" onPress={() => decidir(false)} disabled={ocupado} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

/** Fila de renovações pendentes (GESTOR e ADMINISTRADOR), do vencimento mais próximo ao mais distante. */
export default function RenovacoesPendentes() {
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState('');
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const pagina = await marcadoresApi.pendentes(1, 30);
      const l = await Promise.all(
        pagina.itens.map(async (r): Promise<Linha> => {
          const [o, m] = await Promise.allSettled([ocorrenciasApi.detalhe(r.ocorrenciaId), marcadoresApi.midias(r.ocorrenciaId)]);
          const todas = m.status === 'fulfilled' ? m.value : [];
          return { r, o: o.status === 'fulfilled' ? o.value : null, midias: todas.filter((x) => r.midiaIds.includes(x.id)) };
        }),
      );
      setLinhas(l);
      setErro('');
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Cabecalho titulo="Renovações de marcadores" subtitulo="Confirme se a nova evidência comprova que a região continua perigosa." icone="time" />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={async () => { setAtualizando(true); await carregar(); setAtualizando(false); }} />}
      >
        {!!erro && <Banner tipo="erro" texto={erro} />}
        {linhas?.length === 0 && <Vazio texto="Nenhuma renovação aguardando análise." />}
        {linhas?.map((l) => <Cartao key={l.r.id} l={l} aoDecidir={carregar} />)}
      </ScrollView>
    </View>
  );
}
