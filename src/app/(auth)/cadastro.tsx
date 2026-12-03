import { router } from 'expo-router';
import { useState } from 'react';

import { Aviso, Botao, Campo, Corpo, Tela } from '@/components/ui';
import { supabase, traduzirErro } from '@/lib/supabase';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Cadastro() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function cadastrar() {
    setErro(null);
    if (!nome.trim()) return setErro('Informe seu nome.');
    if (!EMAIL.test(email.trim())) return setErro('E-mail inválido.');
    if (senha.length < 8) return setErro('A senha deve ter pelo menos 8 caracteres.');
    if (senha !== confirmacao) return setErro('As senhas não conferem.');
    if (!aceite) return setErro('É preciso concordar com o uso dos dados para criar a conta.');
    setCarregando(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password: senha,
      options: { data: { nome: nome.trim() } },
    });
    setCarregando(false);
    if (error) return setErro(traduzirErro(error));
    // Confirmação de e-mail ligada: ainda não há sessão → tela do código de 6 dígitos.
    if (!data.session) router.replace({ pathname: '/confirmar-email', params: { email: email.trim().toLowerCase() } });
  }

  return (
    <Tela bordas={['bottom']}>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <Campo rotulo="Nome" value={nome} onChangeText={setNome} autoComplete="name" />
      <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Campo rotulo="Senha" value={senha} onChangeText={setSenha} secureTextEntry ajuda="Mínimo de 8 caracteres." autoComplete="new-password" />
      <Campo rotulo="Confirmar senha" value={confirmacao} onChangeText={setConfirmacao} secureTextEntry autoComplete="new-password" />
      <Botao
        titulo={aceite ? '☑  Concordo com o uso dos meus dados' : '☐  Concordo com o uso dos meus dados'}
        variante="texto"
        aoTocar={() => setAceite(!aceite)}
      />
      <Corpo style={{ fontSize: 12 }}>
        Seus dados financeiros são usados apenas para gerar seus relatórios, projeções e avisos. Eles não são
        compartilhados com terceiros e podem ser excluídos definitivamente a qualquer momento (LGPD).
      </Corpo>
      <Botao titulo="Criar conta" aoTocar={cadastrar} carregando={carregando} />
    </Tela>
  );
}
