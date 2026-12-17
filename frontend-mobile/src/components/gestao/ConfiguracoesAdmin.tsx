import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';

import { adminApi } from '../../services/admin';
import { mensagemDeErro } from '../../services/http';
import type { Configuracao } from '../../services/types';
import { colors } from '../../theme';
import { Text } from '../Texto';
import { Banner, Cabecalho, Card, Titulo } from '../ui';

const mb = (bytes: number) => `${(bytes / 1048576).toFixed(bytes % 1048576 === 0 ? 0 : 1)} MB`;
const km = (n: number) => `${n} km`;

/** Parâmetros operacionais do sistema (somente leitura, somente ADMINISTRADOR). */
export default function ConfiguracoesAdmin() {
  const [c, setC] = useState<Configuracao | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      setC(await adminApi.configuracoes());
      setErro('');
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const grupos: { titulo: string; itens: [string, string][] }[] = c
    ? [
        {
          titulo: 'Envio de mídias',
          itens: [
            ['Máximo por ocorrência', String(c.midiasMaxPorOcorrencia)],
            ['Imagem', mb(c.midiasMaxBytesImagem)],
            ['Vídeo', mb(c.midiasMaxBytesVideo)],
            ['Áudio', mb(c.midiasMaxBytesAudio)],
            ['Documento', mb(c.midiasMaxBytesDocumento)],
          ],
        },
        {
          titulo: 'Mapa e mapa de calor',
          itens: [
            ['Marcadores por consulta', String(c.mapaMaxMarcadores)],
            ['Lado máximo da área', `${c.mapaMaxLadoBboxGraus}°`],
            ['Células do mapa de calor', String(c.mapaCalorMaxCelulas)],
          ],
        },
        {
          titulo: 'Rotas e exposição',
          itens: [
            ['Distância máxima da rota', km(c.rotasDistanciaMaximaKm)],
            ['Raio de busca de ocorrências', `${c.rotasExposicaoDistanciaMetros} m`],
            ['Período considerado', `${c.rotasExposicaoPeriodoDias} dias`],
            ['Meia-vida do peso', `${c.rotasExposicaoMeiaVidaDias} dias`],
          ],
        },
        {
          titulo: 'Emergência e sessão',
          itens: [
            ['Marcador de alerta por voz', `${c.emergenciaDuracaoMarcadorHoras} h`],
            ['Token de acesso', `${c.jwtAccessExpiracaoMinutos} min`],
            ['Token de renovação', `${c.jwtRefreshExpiracaoDias} dias`],
          ],
        },
      ]
    : [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Cabecalho titulo="Configurações" subtitulo="Parâmetros vigentes do servidor (somente leitura)" icone="settings" />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={carregar} tintColor={colors.primary} />}
      >
        {!!erro && <Banner tipo="erro" texto={erro} />}
        {carregando && !c && <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />}
        {grupos.map((g) => (
          <View key={g.titulo}>
            <Titulo>{g.titulo}</Titulo>
            <Card>
              {g.itens.map(([rotulo, valor], i) => (
                <View
                  key={rotulo}
                  style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.border }}
                >
                  <Text style={{ color: colors.muted, flex: 1 }}>{rotulo}</Text>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>{valor}</Text>
                </View>
              ))}
            </Card>
          </View>
        ))}
        {c && (
          <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>
            Estes valores vêm das variáveis de ambiente do servidor e são alterados lá. A duração dos marcadores e o limite de renovações
            são configurados por tipo de ocorrência, na aba Tipos.
          </Text>
        )}
      </ScrollView>
    </View>
  );
}
