-- =====================================================================
-- Migration 003 — Orientação orçamentária (sessão 2, 30/11/2026)
-- Aplicada via MCP no projeto wwfazuqicaafvyvhgzca.
-- (001 = schema inicial, 002 = ajustes de segurança/desempenho; ver supabase/schema.sql)
-- =====================================================================

-- 1) Categorias deixam de ser só fixas: o usuário pode criar as próprias.
--    A coluna "categoria" passa de domínio fixo para texto validado por gatilho.
alter table public.recorrencias alter column categoria type text;
alter table public.contas       alter column categoria type text;
alter table public.transacoes   alter column categoria type text;
drop domain if exists categoria_t;

create table if not exists public.categorias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  tipo text not null check (tipo in ('receita','despesa')),
  cor text not null default '#6C757D',
  icone text not null default 'tag',
  criado_em timestamptz not null default now()
);
create unique index if not exists categorias_user_nome_uq on public.categorias(user_id, lower(btrim(nome)));
alter table public.categorias enable row level security;
drop policy if exists categorias_dono on public.categorias;
create policy categorias_dono on public.categorias
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Categorias padrão (iguais a src/lib/categorias.ts)
create or replace function public.categorias_padrao()
returns text[] language sql immutable set search_path = public as $$
  select array['salario','renda_extra','outras_receitas',
               'moradia','contas_consumo','alimentacao','transporte','saude','educacao',
               'lazer','compras','assinaturas','financiamento','impostos_taxas',
               'perdas','investimento','outros'];
$$;

-- Uma categoria é válida se for padrão ou se for uma categoria própria do usuário.
create or replace function public.trg_validar_categoria()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.categoria = any (public.categorias_padrao()) then return new; end if;
  if exists (select 1 from public.categorias c where c.id::text = new.categoria and c.user_id = new.user_id) then
    return new;
  end if;
  raise exception 'Categoria inválida: %', new.categoria;
end $$;

-- 2) Limite por categoria de DESPESA (resposta 15: toda categoria tem limite; R$ 0 permitido)
create table if not exists public.limites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  categoria text not null,
  valor_centavos bigint not null check (valor_centavos >= 0),
  atualizado_em timestamptz not null default now(),
  unique (user_id, categoria)
);
alter table public.limites enable row level security;
drop policy if exists limites_dono on public.limites;
create policy limites_dono on public.limites
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['recorrencias','contas','transacoes','limites'] loop
    execute format('drop trigger if exists validar_categoria on public.%I', t);
    execute format(
      'create trigger validar_categoria before insert or update of categoria on public.%I
         for each row execute function public.trg_validar_categoria()', t);
  end loop;
end $$;

-- Excluir categoria própria (resposta 4): movimentações vão para "Outros"; o limite sai junto.
create or replace function public.excluir_categoria(p_id uuid)
returns void language plpgsql security invoker set search_path = public as $$
declare v text := p_id::text;
begin
  if not exists (select 1 from public.categorias where id = p_id and user_id = auth.uid()) then
    raise exception 'Categoria não encontrada';
  end if;
  update public.transacoes   set categoria = 'outros' where categoria = v and user_id = auth.uid();
  update public.contas       set categoria = 'outros' where categoria = v and user_id = auth.uid();
  update public.recorrencias set categoria = 'outros' where categoria = v and user_id = auth.uid();
  delete from public.limites where categoria = v and user_id = auth.uid();
  delete from public.categorias where id = p_id and user_id = auth.uid();
end $$;
grant execute on function public.excluir_categoria(uuid) to authenticated;

-- 3) Renda principal (resposta 9): define o ciclo de pagamento. No máximo uma por usuário.
alter table public.fontes_renda add column if not exists principal boolean not null default false;
create unique index if not exists fontes_renda_principal_uq on public.fontes_renda(user_id) where principal;

create or replace function public.definir_renda_principal(p_id uuid)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if not exists (select 1 from public.fontes_renda where id = p_id and user_id = auth.uid()) then
    raise exception 'Fonte de renda não encontrada';
  end if;
  update public.fontes_renda set principal = false where user_id = auth.uid() and principal and id <> p_id;
  update public.fontes_renda set principal = true  where id = p_id and user_id = auth.uid();
end $$;
grant execute on function public.definir_renda_principal(uuid) to authenticated;

-- Quem já tinha fontes de renda: a mais antiga vira a principal.
update public.fontes_renda f set principal = true
where f.id in (
  select distinct on (user_id) id from public.fontes_renda
  where user_id not in (select user_id from public.fontes_renda where principal)
  order by user_id, ativa desc, criado_em
);

-- 4) Relatório do ciclo (resposta 16: substitui o relatório mensal agendado)
alter table public.relatorios drop constraint if exists relatorios_tipo_periodo_check;
alter table public.relatorios add constraint relatorios_tipo_periodo_check
  check (tipo_periodo in ('semanal','mensal','anual','ciclo'));
alter table public.relatorios add column if not exists limites jsonb;  -- [{categoria, limite_centavos, gasto_centavos}]
alter table public.relatorios add column if not exists renda_centavos bigint;
