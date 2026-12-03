import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const chave = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** false enquanto o arquivo .env.local não estiver preenchido. */
export const supabaseConfigurado = url.startsWith('https://') && chave.length > 20;

export const supabase = createClient(
  supabaseConfigurado ? url : 'https://placeholder.supabase.co',
  supabaseConfigurado ? chave : 'placeholder-anon-key-placeholder',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// Renova o token só com o app em primeiro plano (recomendação do Supabase para RN).
AppState.addEventListener('change', (estado) => {
  if (!supabaseConfigurado) return;
  if (estado === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

/** Traduz mensagens comuns do Supabase Auth para português. */
export function traduzirErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  const mapa: [RegExp, string][] = [
    [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
    [/email not confirmed/i, 'E-mail ainda não confirmado. Verifique sua caixa de entrada.'],
    [/user already registered/i, 'Já existe uma conta com este e-mail.'],
    [/password should be at least/i, 'A senha deve ter pelo menos 8 caracteres.'],
    [/token has expired or is invalid/i, 'Código inválido ou expirado.'],
    [/rate limit|too many requests|security purposes/i, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'],
    [/network request failed|fetch failed/i, 'Sem conexão com a internet.'],
    [/unable to validate email address/i, 'E-mail inválido.'],
    [/new password should be different/i, 'A nova senha deve ser diferente da anterior.'],
    [/error sending .*email/i, 'Não foi possível enviar o e-mail com o código agora. Tente de novo em alguns minutos.'],
  ];
  for (const [re, pt] of mapa) if (re.test(msg)) return pt;
  return msg;
}
