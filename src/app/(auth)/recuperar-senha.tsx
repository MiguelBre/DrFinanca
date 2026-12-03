import { useEffect, useState } from 'react';

import { Aviso, Botao, Campo, Tela } from '@/components/ui';
import { supabase, traduzirErro } from '@/lib/supabase';

/**
 * Recuperação de senha por CÓDIGO (6 a 10 dígitos, conforme o Supabase) digitado no app (o app conduz o fluxo;
 * sem link nem página externa). E-mail enviado pelo SMTP próprio (Gmail do app) com o modelo
 * "Reset Password" exibindo {{ .Token }} — ver docs/CONFIGURACAO_SUPABASE.md §4.
 */
export default function RecuperarSenha() {
  const [etapa, setEtapa] = useState<'email' | 'codigo'>('email');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [espera, setEspera] = useState(0); // segundos até poder reenviar (mínimo do Supabase: 60 s)

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  async function enviarCodigo() {
    setErro(null);
    if (!email.trim()) return setErro('Informe seu e-mail.');
    setCarregando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    setCarregando(false);
    if (error) return setErro(traduzirErro(error));
    setEtapa('codigo');
    setEspera(60);
  }

  async function redefinir() {
    setErro(null);
    if (!/^\d{6,10}$/.test(codigo)) return setErro('Digite o código completo que chegou no e-mail.');
    if (senha.length < 8) return setErro('A senha deve ter pelo menos 8 caracteres.');
    if (senha !== confirmacao) return setErro('As senhas não conferem.');
    setCarregando(true);
    const v = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: codigo.trim(), type: 'recovery' });
    if (v.error) {
      setCarregando(false);
      return setErro(traduzirErro(v.error));
    }
    const u = await supabase.auth.updateUser({ password: senha });
    setCarregando(false);
    if (u.error) return setErro(traduzirErro(u.error));
    // sessão já está ativa — a navegação protegida leva ao app
  }

  return (
    <Tela bordas={['bottom']}>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      {etapa === 'email' ? (
        <>
          <Aviso tipo="info">Informe o e-mail da conta. Enviaremos um código para você criar uma nova senha.</Aviso>
          <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <Botao titulo="Enviar código" aoTocar={enviarCodigo} carregando={carregando} />
        </>
      ) : (
        <>
          <Aviso tipo="info">{`Se existir uma conta com ${email}, você receberá em instantes um código de verificação (confira também o spam).`}</Aviso>
          <Campo
            rotulo="Código de verificação"
            value={codigo}
            onChangeText={(t) => setCodigo(t.replace(/\D/g, '').slice(0, 10))}
            keyboardType="number-pad"
            maxLength={10}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            placeholder="Código do e-mail"
            style={{ fontSize: 24, letterSpacing: 8, textAlign: 'center' }}
          />
          <Campo rotulo="Nova senha" value={senha} onChangeText={setSenha} secureTextEntry ajuda="Mínimo de 8 caracteres." />
          <Campo rotulo="Confirmar nova senha" value={confirmacao} onChangeText={setConfirmacao} secureTextEntry />
          <Botao titulo="Redefinir senha" aoTocar={redefinir} carregando={carregando} />
          <Botao
            titulo={espera > 0 ? `Reenviar código (${espera} s)` : 'Reenviar código'}
            variante="texto"
            desabilitado={espera > 0}
            aoTocar={enviarCodigo}
          />
        </>
      )}
    </Tela>
  );
}
