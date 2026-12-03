import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Aviso, Botao, Campo, Corpo, Tela } from '@/components/ui';
import { supabase, traduzirErro } from '@/lib/supabase';
import { useCores } from '@/lib/tema';

/** Intervalo mínimo entre reenvios (o Supabase recusa pedidos mais rápidos que isso). */
const ESPERA_REENVIO_S = 60;
/** O Supabase permite códigos de 6 a 10 dígitos (configuração "Email OTP Length"). */
const CODIGO_VALIDO = /^\d{6,10}$/;

/**
 * Confirmação de e-mail por CÓDIGO digitado no app (decisão da equipe, 02/12/2026).
 * O tamanho do código vem do Supabase ("Email OTP Length", 6 a 10 dígitos): o app aceita qualquer um
 * nessa faixa e só confirma quando a pessoa toca em Confirmar (um código de 8 dígitos chegou a ser
 * cortado no 6º quando havia confirmação automática).
 * Usada logo após o cadastro e quando alguém tenta entrar sem ter confirmado (?enviar=1 manda um código novo).
 * O e-mail é enviado pelo SMTP próprio (Gmail do app), com o modelo "Confirm signup" exibindo {{ .Token }}.
 */
export default function ConfirmarEmail() {
  const Cores = useCores();
  const p = useLocalSearchParams<{ email?: string; enviar?: string }>();
  const email = (p.email ?? '').trim().toLowerCase();
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [espera, setEspera] = useState(p.enviar === '1' ? 0 : ESPERA_REENVIO_S);
  const enviouAoAbrir = useRef(false);

  // contagem regressiva do botão "Reenviar código"
  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  async function reenviar() {
    if (!email) return;
    setErro(null);
    setInfo(null);
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    if (error) return setErro(traduzirErro(error));
    setInfo(`Enviamos um novo código para ${email}.`);
    setEspera(ESPERA_REENVIO_S);
  }

  // vindo da tela de login com e-mail não confirmado: manda um código novo ao abrir
  useEffect(() => {
    if (p.enviar === '1' && !enviouAoAbrir.current) {
      enviouAoAbrir.current = true;
      reenviar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.enviar]);

  async function confirmar(valor = codigo) {
    setErro(null);
    if (!CODIGO_VALIDO.test(valor)) return setErro('Digite o código completo que chegou no e-mail.');
    setCarregando(true);
    const { error } = await supabase.auth.verifyOtp({ email, token: valor, type: 'signup' });
    setCarregando(false);
    if (error) setErro(traduzirErro(error));
    // sucesso: a sessão começa e a navegação protegida leva ao app
  }

  function mudarCodigo(t: string) {
    // só números; até 10 dígitos (máximo do Supabase). Sem confirmação automática.
    setCodigo(t.replace(/\D/g, '').slice(0, 10));
  }

  if (!email) {
    return (
      <Tela bordas={['bottom']}>
        <Aviso tipo="perigo">E-mail não informado. Volte e tente entrar ou se cadastrar de novo.</Aviso>
      </Tela>
    );
  }

  return (
    <Tela bordas={['bottom']}>
      <Aviso tipo="info" titulo="Confirme seu e-mail" icone="email-check" fixo>
        {`Enviamos um código de verificação para ${email}. Digite-o abaixo para ativar sua conta.`}
      </Aviso>
      {info && <Aviso tipo="info">{info}</Aviso>}
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <Campo
        rotulo="Código de verificação"
        value={codigo}
        onChangeText={mudarCodigo}
        keyboardType="number-pad"
        maxLength={10}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        placeholder="Código do e-mail"
        style={{ fontSize: 24, letterSpacing: 8, textAlign: 'center' }}
      />
      <Botao titulo="Confirmar" aoTocar={() => confirmar()} carregando={carregando} desabilitado={!CODIGO_VALIDO.test(codigo)} />
      <Botao
        titulo={espera > 0 ? `Reenviar código (${espera} s)` : 'Reenviar código'}
        variante="texto"
        desabilitado={espera > 0}
        aoTocar={reenviar}
      />
      <Corpo style={{ fontSize: 12, color: Cores.textoSecundario, textAlign: 'center' }}>
        Não achou? Confira a caixa de spam. O e-mail vem de “Doutor Finança” e o código vale por 1 hora.
      </Corpo>
    </Tela>
  );
}
