import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from './Texto';
import { SafeAreaView } from 'react-native-safe-area-context';

import { API_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/auth';
import { mensagemDeErro } from '../services/http';
import { colors, radius } from '../theme';
import AvisosUsuario from './AvisosUsuario';
import MinhasOcorrencias from './MinhasOcorrencias';
import { Banner, Button, Field } from './ui';

/** Conta do usuário logado (nome, minhas ocorrências, sair). Usado pelos perfis Usuário, Gestor e Administrador. */
export default function PerfilConta() {
  const { usuario, sair, atualizarUsuario } = useAuth();
  const [nome, setNome] = useState(usuario?.nome ?? '');
  const [editando, setEditando] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'erro' | 'ok'; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    setMsg(null);
    if (nome.trim().length < 3) return setMsg({ tipo: 'erro', texto: 'Informe um nome válido.' });
    setSalvando(true);
    try {
      atualizarUsuario(await authApi.atualizarNome(nome.trim()));
      setEditando(false);
      setMsg({ tipo: 'ok', texto: 'Nome atualizado.' });
    } catch (e) {
      setMsg({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setSalvando(false);
    }
  }

  async function sairAgora() {
    await sair();
    router.replace('/login');
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: colors.primary }}>
        <View style={{ padding: 18, paddingBottom: 22, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="person" size={26} color="#fff" />
          </View>
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }} numberOfLines={1}>{usuario?.nome}</Text>
            <Text style={{ color: '#D7E5FB' }} numberOfLines={1}>{usuario?.email} · {usuario?.perfil}</Text>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {msg && <Banner tipo={msg.tipo} texto={msg.texto} />}

        <View style={{ backgroundColor: '#fff', borderRadius: radius.md, padding: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 14 }}>
          {editando ? (
            <>
              <Field label="Nome" value={nome} onChangeText={setNome} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button title="Salvar" onPress={salvar} loading={salvando} style={{ flex: 1 }} />
                <Button title="Cancelar" variant="outline" onPress={() => { setEditando(false); setNome(usuario?.nome ?? ''); }} style={{ flex: 1 }} />
              </View>
            </>
          ) : (
            <Button title="Editar nome" variant="outline" onPress={() => setEditando(true)} />
          )}
        </View>

        <Button title="Ver todas as notificações" variant="outline" onPress={() => router.push('/notificacoes')} style={{ marginBottom: 14 }} />
        <AvisosUsuario />

        <Text style={{ fontWeight: '800', color: colors.text, fontSize: 16, marginBottom: 8 }}>Denúncia por voz</Text>
        <View style={{ marginBottom: 14 }}>
          <Button title="Configurar e usar denúncia por voz" variant="outline" onPress={() => router.push('/voz')} />
        </View>

        <Text style={{ fontWeight: '800', color: colors.text, fontSize: 16, marginBottom: 8 }}>Minhas ocorrências</Text>
        <MinhasOcorrencias />

        <Button title="Sair da conta" variant="outline" onPress={sairAgora} />
        <Text style={{ color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 16 }}>Servidor: {API_URL}</Text>
      </ScrollView>
    </View>
  );
}
