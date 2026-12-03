import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Aviso, Botao, Campo, Corpo, Tela } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { excluirMinhaConta } from '@/lib/db';
import { cancelarTodas } from '@/lib/notificacoes';
import { supabase, traduzirErro } from '@/lib/supabase';

/**
 * Exclusão DEFINITIVA da conta (RF001 + LGPD — resposta 7).
 * Confirmação em três passos: ler o aviso, digitar EXCLUIR e informar a senha,
 * e por fim um alerta final.
 */
export default function ExcluirConta() {
  const { sessao } = useAuth();
  const [palavra, setPalavra] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  const liberado = palavra.trim().toUpperCase() === 'EXCLUIR' && senha.length > 0;

  async function confirmar() {
    setErro(null);
    const email = sessao?.user.email;
    if (!email) return;
    setExcluindo(true);
    // confere a senha antes de excluir
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    setExcluindo(false);
    if (error) return setErro('Senha incorreta.');

    Alert.alert('Última confirmação', 'Todos os seus dados serão apagados para sempre. Deseja continuar?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir para sempre',
        style: 'destructive',
        onPress: async () => {
          setExcluindo(true);
          try {
            await excluirMinhaConta();
            await cancelarTodas().catch(() => {});
            await AsyncStorage.clear().catch(() => {});
            await supabase.auth.signOut({ scope: 'local' });
          } catch (e) {
            setErro(traduzirErro(e));
            setExcluindo(false);
          }
        },
      },
    ]);
  }

  return (
    <Tela bordas={['bottom']}>
      <Aviso tipo="perigo" titulo="Esta ação é definitiva e não pode ser desfeita" fixo>
        Ao excluir sua conta, apagaremos permanentemente seu cadastro e TODOS os seus dados: transações, contas,
        financiamentos, fontes de renda, despesas recorrentes e relatórios. Os avisos agendados no celular também serão
        cancelados. Não é possível recuperar nada depois.
      </Aviso>
      <Corpo>
        Se quiser guardar alguma informação, anote ou exporte antes de continuar. Para confirmar, digite EXCLUIR e
        informe sua senha.
      </Corpo>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <Campo rotulo='Digite "EXCLUIR"' value={palavra} onChangeText={setPalavra} autoCapitalize="characters" />
      <Campo rotulo="Sua senha" value={senha} onChangeText={setSenha} secureTextEntry />
      <Botao titulo="Excluir minha conta definitivamente" variante="perigo" desabilitado={!liberado} carregando={excluindo} aoTocar={confirmar} />
    </Tela>
  );
}
