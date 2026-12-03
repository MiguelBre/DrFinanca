import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { CoresClaro, CoresEscuro, type Paleta } from '@/constants/theme';

/**
 * Tema claro/escuro (sessão 4, 02/12/2026).
 * - Preferência: "automatico" (segue o celular — padrão), "claro" ou "escuro" (fixos).
 * - Fica salva NO APARELHO (AsyncStorage), não na conta.
 */
export type PreferenciaTema = 'automatico' | 'claro' | 'escuro';
export type EsquemaTema = 'claro' | 'escuro';

const CHAVE = 'drfinanca:tema';

interface EstadoTema {
  preferencia: PreferenciaTema;
  esquema: EsquemaTema;
  cores: Paleta;
  definirPreferencia: (p: PreferenciaTema) => void;
}

const Contexto = createContext<EstadoTema>({
  preferencia: 'automatico',
  esquema: 'claro',
  cores: CoresClaro,
  definirPreferencia: () => {},
});

export function ProvedorTema({ children }: { children: ReactNode }) {
  const doSistema = useColorScheme(); // 'light' | 'dark' | null
  const [preferencia, setPreferencia] = useState<PreferenciaTema>('automatico');

  useEffect(() => {
    AsyncStorage.getItem(CHAVE)
      .then((v) => {
        if (v === 'claro' || v === 'escuro' || v === 'automatico') setPreferencia(v);
      })
      .catch(() => {});
  }, []);

  const definirPreferencia = useCallback((p: PreferenciaTema) => {
    setPreferencia(p);
    AsyncStorage.setItem(CHAVE, p).catch(() => {});
  }, []);

  const esquema: EsquemaTema = preferencia === 'automatico' ? (doSistema === 'dark' ? 'escuro' : 'claro') : preferencia;
  const cores = esquema === 'escuro' ? CoresEscuro : CoresClaro;

  return <Contexto.Provider value={{ preferencia, esquema, cores, definirPreferencia }}>{children}</Contexto.Provider>;
}

export function useTema() {
  return useContext(Contexto);
}

/** Paleta do tema ativo. Use no lugar de importar as cores direto. */
export function useCores(): Paleta {
  return useContext(Contexto).cores;
}
