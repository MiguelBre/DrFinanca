import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase, supabaseConfigurado } from './supabase';

interface EstadoAuth {
  sessao: Session | null;
  carregando: boolean;
}

const Contexto = createContext<EstadoAuth>({ sessao: null, carregando: true });

export function ProvedorAuth({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoAuth>({ sessao: null, carregando: supabaseConfigurado });

  useEffect(() => {
    if (!supabaseConfigurado) return;
    supabase.auth
      .getSession()
      .then(({ data }) => setEstado({ sessao: data.session, carregando: false }))
      .catch(() => setEstado({ sessao: null, carregando: false }));
    const { data } = supabase.auth.onAuthStateChange((_evento, sessao) => setEstado({ sessao, carregando: false }));
    return () => data.subscription.unsubscribe();
  }, []);

  return <Contexto.Provider value={estado}>{children}</Contexto.Provider>;
}

export function useAuth() {
  return useContext(Contexto);
}
