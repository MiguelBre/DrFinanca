import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { registrarCategoriasProprias } from './categorias';
import { listarCategoriasProprias } from './db';

/**
 * Mantém as categorias criadas pelo usuário registradas em `categorias.ts`
 * (assim `categoria(id)` funciona em qualquer lugar) e avisa a interface quando mudam.
 */
interface EstadoCategorias {
  pronto: boolean;
  versao: number;
  recarregar: () => Promise<void>;
}

const Contexto = createContext<EstadoCategorias>({ pronto: false, versao: 0, recarregar: async () => {} });

export function ProvedorCategorias({ children }: { children: ReactNode }) {
  const [pronto, setPronto] = useState(false);
  const [versao, setVersao] = useState(0);

  const recarregar = useCallback(async () => {
    try {
      registrarCategoriasProprias(await listarCategoriasProprias());
    } catch (e) {
      console.warn('Falha ao carregar categorias próprias', e);
    } finally {
      setVersao((v) => v + 1);
      setPronto(true);
    }
  }, []);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  return <Contexto.Provider value={{ pronto, versao, recarregar }}>{children}</Contexto.Provider>;
}

export function useCategorias() {
  return useContext(Contexto);
}
