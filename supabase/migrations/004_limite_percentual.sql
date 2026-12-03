-- =====================================================================
-- Migration 004 — Limite em porcentagem da renda principal (sessão 2, 30/11/2026)
-- Aplicada via MCP no projeto wwfazuqicaafvyvhgzca.
--
-- percentual NULL     → limite em reais (valor_centavos)
-- percentual 0..100   → limite = percentual% da renda principal, recalculado sempre
--                       (se a renda mudar, o limite acompanha). valor_centavos guarda
--                       o valor calculado no momento em que foi salvo (só referência).
-- =====================================================================
alter table public.limites add column if not exists percentual numeric(5,2);
alter table public.limites drop constraint if exists limites_percentual_check;
alter table public.limites add constraint limites_percentual_check
  check (percentual is null or (percentual >= 0 and percentual <= 100));
