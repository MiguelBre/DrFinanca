import { Tabs } from 'expo-router/js-tabs';

import { Icone, type NomeIcone } from '@/components/ui';
import { useCores } from '@/lib/tema';

const ABAS: { nome: string; titulo: string; icone: NomeIcone }[] = [
  { nome: 'index', titulo: 'Início', icone: 'view-dashboard' },
  { nome: 'orcamento', titulo: 'Orçamento', icone: 'wallet' },
  { nome: 'transacoes', titulo: 'Transações', icone: 'swap-vertical' },
  { nome: 'contas', titulo: 'Contas', icone: 'calendar-clock' },
  { nome: 'relatorios', titulo: 'Relatórios', icone: 'chart-pie' },
  { nome: 'perfil', titulo: 'Perfil', icone: 'account-circle' },
];

export default function Abas() {
  const Cores = useCores();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Cores.primaria,
        tabBarInactiveTintColor: Cores.textoSecundario,
        tabBarStyle: { backgroundColor: Cores.superficie, borderTopColor: Cores.borda },
        // 6 abas: rótulo menor para caber em telas estreitas
        tabBarLabelStyle: { fontSize: 10 },
      }}>
      {ABAS.map((a) => (
        <Tabs.Screen
          key={a.nome}
          name={a.nome}
          options={{
            title: a.titulo,
            tabBarIcon: ({ color }) => <Icone nome={a.icone} cor={String(color)} tamanho={24} />,
          }}
        />
      ))}
    </Tabs>
  );
}
