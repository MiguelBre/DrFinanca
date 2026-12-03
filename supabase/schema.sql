-- =====================================================================
-- Doutor Finança — esquema do banco (Supabase / PostgreSQL)
-- Como usar: Supabase > SQL Editor > New query > colar tudo > Run.
-- Histórico de mudanças em supabase/migrations/ (este arquivo já inclui todas).
-- O script pode ser executado mais de uma vez (idempotente).
-- Valores monetários SEMPRE em centavos (bigint) — RNF005.
-- O sinal é definido pelo TIPO (receita/despesa); o valor é sempre > 0 (RN003).
-- =====================================================================

-- Categorias fixas (RF/resposta 27): o usuário não cria categorias,
-- apenas troca a categoria de uma transação.
do $$ begin
  if not exists (select 1 from pg_type where typname = 'categoria_t') then
    create domain categoria_t as text check (value in (
      'salario','renda_extra','outras_receitas',
      'moradia','contas_consumo','alimentacao','transporte','saude','educacao',
      'lazer','compras','assinaturas','financiamento','impostos_taxas',
      'perdas','outros'
    ));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Perfil do usuário (1:1 com auth.users)
-- ---------------------------------------------------------------------
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  saldo_inicial_centavos bigint not null default 0,
  saldo_inicial_data date,
  relatorio_mensal_auto boolean not null default false,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Fontes de renda (RN001) — cadastro à parte, valor LÍQUIDO, mensal
-- ---------------------------------------------------------------------
create table if not exists public.fontes_renda (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  descricao text not null,
  valor_centavos bigint not null check (valor_centavos > 0),
  dia_recebimento smallint not null check (dia_recebimento between 1 and 31),
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Despesas recorrentes definidas pelo usuário (ex.: aluguel, conta de luz)
-- Geram "contas" pendentes mês a mês (materializadas pelo app).
-- ---------------------------------------------------------------------
create table if not exists public.recorrencias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  descricao text not null,
  valor_centavos bigint not null check (valor_centavos > 0),
  categoria categoria_t not null default 'outros',
  dia_vencimento smallint not null check (dia_vencimento between 1 and 31),
  inicio date not null default current_date,
  fim date,
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Financiamentos — o sistema calcula as parcelas (Price ou SAC)
-- ---------------------------------------------------------------------
create table if not exists public.financiamentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  descricao text not null,
  valor_financiado_centavos bigint not null check (valor_financiado_centavos > 0),
  taxa_juros numeric(9,6) not null check (taxa_juros >= 0),       -- em %, ex.: 1.99
  taxa_periodo text not null check (taxa_periodo in ('mensal','anual')),
  num_parcelas int not null check (num_parcelas between 1 and 600),
  sistema text not null default 'price' check (sistema in ('price','sac')),
  primeiro_vencimento date not null,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Contas a pagar (RN002: vencimento obrigatório; status pendente/paga)
-- Só vira transação quando é paga (resposta 10).
-- ---------------------------------------------------------------------
create table if not exists public.contas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  descricao text not null,
  valor_centavos bigint not null check (valor_centavos > 0),
  categoria categoria_t not null default 'outros',
  vencimento date not null,
  status text not null default 'pendente' check (status in ('pendente','paga')),
  pago_em date,
  recorrencia_id uuid references public.recorrencias(id) on delete set null,
  financiamento_id uuid references public.financiamentos(id) on delete cascade,
  parcela_numero int,
  juros_centavos bigint,
  amortizacao_centavos bigint,
  criado_em timestamptz not null default now()
);
create unique index if not exists contas_recorrencia_venc_uq
  on public.contas(recorrencia_id, vencimento) where recorrencia_id is not null;
create index if not exists contas_user_venc_idx on public.contas(user_id, vencimento);

-- ---------------------------------------------------------------------
-- Transações (histórico — RF005). Regime de caixa: data do pagamento.
-- ---------------------------------------------------------------------
create table if not exists public.transacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('receita','despesa')),
  valor_centavos bigint not null check (valor_centavos > 0),
  categoria categoria_t not null default 'outros',
  descricao text not null default '',
  data date not null,
  origem text not null default 'manual' check (origem in ('manual','csv','ofx','conta','renda')),
  conta_id uuid references public.contas(id) on delete set null,
  fitid text,                          -- id único do OFX (deduplicação)
  categoria_auto boolean not null default false, -- categoria sugerida automaticamente
  criado_em timestamptz not null default now()
);
create index if not exists transacoes_user_data_idx on public.transacoes(user_id, data);
create index if not exists transacoes_user_fitid_idx on public.transacoes(user_id, fitid);

-- ---------------------------------------------------------------------
-- Relatórios salvos na conta do usuário (RF007)
-- ---------------------------------------------------------------------
create table if not exists public.relatorios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo_periodo text not null check (tipo_periodo in ('semanal','mensal','anual')),
  inicio date not null,
  fim date not null,
  total_receitas_centavos bigint not null,
  total_despesas_centavos bigint not null,
  resultado_centavos bigint not null,
  qtd_transacoes int not null,
  por_categoria jsonb not null,  -- [{categoria, tipo, total_centavos}]
  agendado boolean not null default false,
  criado_em timestamptz not null default now()
);

-- =====================================================================
-- Segurança: cada usuário só enxerga os próprios dados (RLS) — RNF003
-- =====================================================================
alter table public.perfis         enable row level security;
alter table public.fontes_renda   enable row level security;
alter table public.recorrencias   enable row level security;
alter table public.financiamentos enable row level security;
alter table public.contas         enable row level security;
alter table public.transacoes     enable row level security;
alter table public.relatorios     enable row level security;

-- (select auth.uid()) é avaliado uma vez por consulta, não por linha (recomendação do Supabase)
drop policy if exists perfis_dono on public.perfis;
create policy perfis_dono on public.perfis
  for all using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['fontes_renda','recorrencias','financiamentos','contas','transacoes','relatorios'] loop
    execute format('drop policy if exists %I_dono on public.%I', t, t);
    execute format(
      'create policy %I_dono on public.%I for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t, t);
  end loop;
end $$;

-- Índices nas chaves estrangeiras
create index if not exists fontes_renda_user_idx    on public.fontes_renda(user_id);
create index if not exists recorrencias_user_idx    on public.recorrencias(user_id);
create index if not exists financiamentos_user_idx  on public.financiamentos(user_id);
create index if not exists relatorios_user_idx      on public.relatorios(user_id);
create index if not exists contas_financiamento_idx on public.contas(financiamento_id);
create index if not exists transacoes_conta_idx     on public.transacoes(conta_id);

-- =====================================================================
-- Funções
-- =====================================================================

-- Pagar uma conta: cria a transação e marca a conta como paga (atômico).
create or replace function public.pagar_conta(p_conta_id uuid, p_valor_centavos bigint, p_data date)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  c public.contas;
  t_id uuid;
begin
  select * into c from public.contas where id = p_conta_id and user_id = auth.uid() for update;
  if not found then raise exception 'Conta não encontrada'; end if;
  if c.status = 'paga' then raise exception 'Conta já está paga'; end if;
  if p_valor_centavos is null or p_valor_centavos <= 0 then raise exception 'Valor inválido'; end if;

  insert into public.transacoes (tipo, valor_centavos, categoria, descricao, data, origem, conta_id)
  values ('despesa', p_valor_centavos, c.categoria, c.descricao, p_data, 'conta', c.id)
  returning id into t_id;

  update public.contas set status = 'paga', pago_em = p_data, valor_centavos = p_valor_centavos
  where id = c.id;
  return t_id;
end $$;

-- Se a transação gerada por um pagamento for excluída, a conta volta a pendente.
create or replace function public.trg_transacao_excluida()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.conta_id is not null then
    update public.contas set status = 'pendente', pago_em = null where id = old.conta_id;
  end if;
  return old;
end $$;

drop trigger if exists transacao_excluida on public.transacoes;
create trigger transacao_excluida after delete on public.transacoes
  for each row execute function public.trg_transacao_excluida();

-- Exclusão definitiva da conta (LGPD — RF001/RNF004).
-- Apaga o usuário em auth.users; todas as tabelas caem por ON DELETE CASCADE.
-- SECURITY DEFINER é intencional (o usuário não tem acesso direto a auth.users);
-- a função só apaga o próprio usuário logado (auth.uid()). O aviso 0029 do
-- verificador do Supabase sobre esta função é esperado.
create or replace function public.excluir_minha_conta()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then raise exception 'Não autenticado'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;
grant execute on function public.pagar_conta(uuid, bigint, date) to authenticated;


-- #####################################################################
-- A partir daqui: migration 003 (orientação orçamentária). Mantida aqui para que
-- este arquivo continue criando o banco COMPLETO numa instalação nova.
-- #####################################################################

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

-- #####################################################################
-- Migration 004 (limite em porcentagem da renda principal)
-- #####################################################################
alter table public.limites add column if not exists percentual numeric(5,2);
alter table public.limites drop constraint if exists limites_percentual_check;
alter table public.limites add constraint limites_percentual_check
  check (percentual is null or (percentual >= 0 and percentual <= 100));
