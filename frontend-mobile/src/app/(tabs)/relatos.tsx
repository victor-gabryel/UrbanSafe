import { router } from 'expo-router';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import AvisosUsuario from '../../components/AvisosUsuario';
import MinhasOcorrencias from '../../components/MinhasOcorrencias';
import { Text } from '../../components/Texto';
import { Button, CabecalhoPagina } from '../../components/ui';
import { colors } from '../../theme';

/** Aba "Relatos" (protótipo: DenunciasScreen): ocorrências do próprio usuário, renovação e avisos. */
export default function Relatos() {
  const [recarregar, setRecarregar] = useState(0);
  const [atualizando, setAtualizando] = useState(false);

  function atualizar() {
    setAtualizando(true);
    setRecarregar((n) => n + 1);
    setTimeout(() => setAtualizando(false), 600);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <CabecalhoPagina titulo="Meus relatos" subtitulo="Acompanhe o status, o prazo do marcador e as renovações." />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={atualizar} tintColor={colors.primary} />}
      >
        <AvisosUsuario aoAbrirOcorrencia={(id) => router.push(`/ocorrencia/${id}`)} />
        <Text style={{ fontWeight: '800', color: colors.text, fontSize: 16, marginBottom: 8 }}>Minhas ocorrências</Text>
        <MinhasOcorrencias recarregar={recarregar} />
        <Button title="Registrar nova ocorrência" onPress={() => router.push('/(tabs)/denunciar')} />
        <Button title="Denúncia por voz" variant="outline" onPress={() => router.push('/voz')} style={{ marginTop: 10 }} />
      </ScrollView>
    </View>
  );
}
