import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { traduzirErro } from './supabase';

/**
 * Carrega dados sempre que a tela ganha foco, quando `chave` muda
 * (ex.: o período escolhido) ou quando `recarregar()` é chamado.
 */
export function useDados<T>(carregar: () => Promise<T>, chave = '') {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [versao, setVersao] = useState(0);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      setAtualizando(true);
      carregar()
        .then((d) => {
          if (!ativo) return;
          setDados(d);
          setErro(null);
        })
        .catch((e) => ativo && setErro(traduzirErro(e)))
        .finally(() => ativo && setAtualizando(false));
      return () => {
        ativo = false;
      };
      // `carregar` muda a cada render; o que importa é `chave` e `versao`.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chave, versao]),
  );

  return { dados, erro, atualizando, recarregar };
}
