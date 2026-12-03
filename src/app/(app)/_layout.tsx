import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { Carregando } from '@/components/ui';
import { useCores } from '@/lib/tema';
import { ProvedorCategorias, useCategorias } from '@/lib/categoriasContexto';
import { prepararNotificacoes } from '@/lib/notificacoes';
import { sincronizarTudo } from '@/lib/sincronizar';

export const unstable_settings = { anchor: '(abas)' };

export default function AppLayout() {
  return (
    <ProvedorCategorias>
      <Telas />
    </ProvedorCategorias>
  );
}

function Telas() {
  const Cores = useCores();
  const { pronto } = useCategorias();

  useEffect(() => {
    if (!pronto) return;
    prepararNotificacoes()
      .catch(() => false)
      .finally(() => sincronizarTudo());
  }, [pronto]);

  // as categorias próprias precisam estar registradas antes de qualquer tela usar categoria(id)
  if (!pronto) return <Carregando />;

  return (
    <Stack
      screenOptions={{
        headerTintColor: Cores.primaria,
        headerStyle: { backgroundColor: Cores.fundo },
        headerTitleStyle: { color: Cores.texto },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: Cores.fundo },
        headerBackTitle: 'Voltar',
      }}>
      <Stack.Screen name="(abas)" options={{ headerShown: false }} />
      <Stack.Screen name="transacao" options={{ title: 'Transação', presentation: 'modal' }} />
      <Stack.Screen name="conta" options={{ title: 'Conta a pagar', presentation: 'modal' }} />
      <Stack.Screen name="financiamento" options={{ title: 'Novo financiamento', presentation: 'modal' }} />
      <Stack.Screen name="fonte-renda" options={{ title: 'Fonte de renda', presentation: 'modal' }} />
      <Stack.Screen name="recorrencia" options={{ title: 'Despesa recorrente', presentation: 'modal' }} />
      <Stack.Screen name="importar" options={{ title: 'Importar extrato' }} />
      <Stack.Screen name="relatorio/[id]" options={{ title: 'Relatório' }} />
      <Stack.Screen name="excluir-conta" options={{ title: 'Excluir conta' }} />
      <Stack.Screen name="categorias" options={{ title: 'Categorias' }} />
      <Stack.Screen name="categoria" options={{ title: 'Categoria', presentation: 'modal' }} />
    </Stack>
  );
}
