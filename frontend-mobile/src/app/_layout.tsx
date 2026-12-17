import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, useFonts } from '@expo-google-fonts/dm-sans';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '../context/AuthContext';
import { colors } from '../theme';

function Raiz() {
  const { carregando } = useAuth();
  const [fontesOk] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold });
  if (carregando || !fontesOk) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  }
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="login" />
      <Stack.Screen name="cadastro" />
      <Stack.Screen name="esqueci-senha" />
      <Stack.Screen name="verificar-email" />
      <Stack.Screen name="gestor" />
      <Stack.Screen name="admin" />
      <Stack.Screen name="moderar/[id]" />
      <Stack.Screen name="voz" />
      <Stack.Screen name="ocorrencias" />
      <Stack.Screen name="ocorrencia/[id]" />
      <Stack.Screen name="notificacoes" />
      <Stack.Screen name="calor" />
    </Stack>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Raiz />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
