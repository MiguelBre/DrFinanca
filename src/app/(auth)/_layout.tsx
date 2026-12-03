import { Stack } from 'expo-router';

import { useCores } from '@/lib/tema';

export const unstable_settings = { anchor: 'entrar' };

export default function AuthLayout() {
  const Cores = useCores();
  return (
    <Stack
      screenOptions={{
        headerTintColor: Cores.primaria,
        headerStyle: { backgroundColor: Cores.fundo },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: Cores.fundo },
        headerBackTitle: 'Voltar',
      }}>
      <Stack.Screen name="entrar" options={{ headerShown: false }} />
      <Stack.Screen name="cadastro" options={{ title: 'Criar conta' }} />
      <Stack.Screen name="recuperar-senha" options={{ title: 'Recuperar senha' }} />
      <Stack.Screen name="confirmar-email" options={{ title: 'Confirmar e-mail' }} />
    </Stack>
  );
}
