import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Espaco } from '@/constants/theme';
import { ProvedorTema, useCores, useTema } from '@/lib/tema';
import { ProvedorAuth, useAuth } from '@/lib/auth';
import { supabaseConfigurado } from '@/lib/supabase';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Navegacao() {
  const { sessao, carregando } = useAuth();

  useEffect(() => {
    if (!carregando) SplashScreen.hideAsync().catch(() => {});
  }, [carregando]);

  if (!supabaseConfigurado) return <FaltaConfiguracao />;
  if (carregando) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* redirectTo explícito: sem ele, abrir "/" deslogado cai em "unmatched route" */}
      <Stack.Protected guard={!!sessao} redirectTo="/entrar">
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!sessao} redirectTo="/">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

function FaltaConfiguracao() {
  const Cores = useCores();
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: Espaco.xl, backgroundColor: Cores.fundo, gap: Espaco.md }}>
      <Text style={{ fontSize: 22, fontWeight: '800', color: Cores.texto }}>Configuração pendente</Text>
      <Text style={{ color: Cores.texto, fontSize: 15 }}>
        Crie o arquivo <Text style={{ fontWeight: '700' }}>.env.local</Text> na raiz do projeto com as variáveis
        EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY (veja o .env.example) e reinicie o
        <Text style={{ fontWeight: '700' }}> npx expo start</Text>.
      </Text>
    </View>
  );
}

/** Ícones da barra de status (hora, bateria) claros no tema escuro e escuros no tema claro. */
function BarraDeStatus() {
  const { esquema } = useTema();
  return <StatusBar style={esquema === 'escuro' ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ProvedorTema>
        <ProvedorAuth>
          <BarraDeStatus />
          <Navegacao />
        </ProvedorAuth>
      </ProvedorTema>
    </SafeAreaProvider>
  );
}
