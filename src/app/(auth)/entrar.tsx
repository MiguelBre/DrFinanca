import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Aviso, Botao, Campo, Corpo, Icone, Tela, Titulo } from '@/components/ui';
import { Espaco } from '@/constants/theme';
import { useCores } from '@/lib/tema';
import { supabase, traduzirErro } from '@/lib/supabase';

export default function Entrar() {
  const Cores = useCores();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [naoConfirmado, setNaoConfirmado] = useState(false);

  async function entrar() {
    setErro(null);
    setNaoConfirmado(false);
    if (!email.trim() || !senha) return setErro('Informe e-mail e senha.');
    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha });
    setCarregando(false);
    if (error) {
      // quem se cadastrou mas não digitou o código: oferece confirmar agora
      setNaoConfirmado(/email not confirmed/i.test(error.message));
      setErro(traduzirErro(error));
    }
    // sucesso: o ProvedorAuth troca a sessão e a navegação protegida leva ao app
  }

  return (
    <Tela bordas={['top', 'bottom']}>
      <View style={{ alignItems: 'center', marginTop: Espaco.xxl, marginBottom: Espaco.xl, gap: Espaco.sm }}>
        <View
          style={{
            width: 76,
            height: 76,
            borderRadius: 38,
            backgroundColor: Cores.primariaClara,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icone nome="stethoscope" tamanho={42} cor={Cores.primaria} />
        </View>
        <Titulo>Doutor Finança</Titulo>
        <Corpo style={{ color: Cores.textoSecundario, textAlign: 'center' }}>
          Cuide da saúde do seu dinheiro: contas, vencimentos e projeções em um só lugar.
        </Corpo>
      </View>

      {erro && !naoConfirmado && <Aviso tipo="perigo">{erro}</Aviso>}
      {naoConfirmado && (
        <Aviso tipo="alerta" titulo="E-mail ainda não confirmado" icone="email-alert" fixo>
          <Corpo>Vamos enviar um código de verificação para o seu e-mail. Confirme para entrar.</Corpo>
          <Botao
            titulo="Confirmar com código"
            variante="secundario"
            style={{ marginTop: Espaco.sm, minHeight: 38 }}
            aoTocar={() => router.push({ pathname: '/confirmar-email', params: { email: email.trim().toLowerCase(), enviar: '1' } })}
          />
        </Aviso>
      )}

      <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="voce@exemplo.com" />
      <Campo rotulo="Senha" value={senha} onChangeText={setSenha} secureTextEntry autoComplete="password" placeholder="••••••••" onSubmitEditing={entrar} />

      <Botao titulo="Entrar" aoTocar={entrar} carregando={carregando} />
      <Botao titulo="Esqueci minha senha" variante="texto" aoTocar={() => router.push('/recuperar-senha')} />
      <Botao titulo="Criar conta" variante="secundario" aoTocar={() => router.push('/cadastro')} />
    </Tela>
  );
}
