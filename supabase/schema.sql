-- Finanças do Casal – estrutura do banco (Supabase / PostgreSQL)
-- Como usar: Supabase > SQL Editor > New query > cole este arquivo inteiro > Run.
-- Pode rodar de novo sem problema: só cria o que ainda não existe.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tabelas
create table if not exists households (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  invite_code text not null unique,
  saldo_inicial numeric(12,2) not null default 0,
  saldo_inicio text not null default to_char(now(), 'YYYY-MM'),
  created_at timestamptz not null default now()
);

-- Cada pessoa participa de um único casal.
create table if not exists members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  household_id uuid not null references households(id) on delete cascade,
  nome text not null,
  created_at timestamptz not null default now()
);

create table if not exists categories (
  id uuid primary key,
  household_id uuid not null references households(id) on delete cascade,
  nome text not null,
  tipo text not null check (tipo in ('receita', 'despesa', 'investimento')),
  grupo text,
  meta numeric(12,2),
  ordem int not null default 0
);

create table if not exists payment_methods (
  id uuid primary key,
  household_id uuid not null references households(id) on delete cascade,
  nome text not null,
  tipo text not null check (tipo in ('credito', 'avista')),
  titular text,
  fechamento int check (fechamento between 1 and 31),
  vencimento int check (vencimento between 1 and 31),
  ordem int not null default 0
);

create table if not exists transactions (
  id uuid primary key,
  household_id uuid not null references households(id) on delete cascade,
  data date not null,
  valor numeric(12,2) not null check (valor >= 0),
  category_id uuid not null references categories(id) on delete restrict,
  payment_method_id uuid references payment_methods(id) on delete set null,
  descricao text not null default '',
  pessoa text not null,
  parcelas int not null default 1 check (parcelas between 1 and 48),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists transactions_household_data on transactions (household_id, data);

create table if not exists recurring_bills (
  id uuid primary key,
  household_id uuid not null references households(id) on delete cascade,
  nome text not null,
  category_id uuid not null references categories(id) on delete restrict,
  payment_method_id uuid references payment_methods(id) on delete set null,
  pessoa text not null,
  valor numeric(12,2) not null check (valor >= 0),
  dia int check (dia between 1 and 31),
  inicio text not null,
  fim text
);

create table if not exists recurring_overrides (
  recurring_id uuid not null references recurring_bills(id) on delete cascade,
  household_id uuid not null references households(id) on delete cascade,
  mes text not null,
  valor numeric(12,2) not null check (valor >= 0),
  primary key (recurring_id, mes)
);

-- ---------------------------------------------------------------- segurança
-- Cada pessoa só enxerga e altera os dados do próprio casal.
create or replace function my_household() returns uuid
language sql stable security definer set search_path = public as $$
  select household_id from members where user_id = auth.uid()
$$;

alter table households enable row level security;
alter table members enable row level security;
alter table categories enable row level security;
alter table payment_methods enable row level security;
alter table transactions enable row level security;
alter table recurring_bills enable row level security;
alter table recurring_overrides enable row level security;

drop policy if exists casal_le on households;
create policy casal_le on households for select using (id = my_household());
drop policy if exists casal_altera on households;
create policy casal_altera on households for update using (id = my_household()) with check (id = my_household());

drop policy if exists casal_membros on members;
create policy casal_membros on members for select using (household_id = my_household());

do $$
declare t text;
begin
  foreach t in array array['categories', 'payment_methods', 'transactions', 'recurring_bills', 'recurring_overrides'] loop
    execute format('drop policy if exists casal_tudo on %I', t);
    execute format('create policy casal_tudo on %I for all using (household_id = my_household()) with check (household_id = my_household())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- criar / entrar no casal
create or replace function create_household(p_nome text, p_meu_nome text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then raise exception 'Você já participa de um casal'; end if;
  insert into households (nome, invite_code)
  values (p_nome, upper(substr(md5(gen_random_uuid()::text), 1, 6)))
  returning id into hid;
  insert into members (user_id, household_id, nome) values (auth.uid(), hid, p_meu_nome);
  return hid;
end $$;

create or replace function join_household(p_code text, p_meu_nome text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then raise exception 'Você já participa de um casal'; end if;
  select id into hid from households where invite_code = upper(trim(p_code));
  if hid is null then raise exception 'Código de convite não encontrado'; end if;
  if (select count(*) from members where household_id = hid) >= 2 then raise exception 'Este casal já tem duas pessoas'; end if;
  insert into members (user_id, household_id, nome) values (auth.uid(), hid, p_meu_nome);
  return hid;
end $$;

grant execute on function create_household(text, text) to authenticated;
grant execute on function join_household(text, text) to authenticated;

-- ---------------------------------------------------------------- tempo real
-- Quando um lança, o celular do outro atualiza sozinho.
do $$
declare t text;
begin
  foreach t in array array['households', 'members', 'categories', 'payment_methods', 'transactions', 'recurring_bills', 'recurring_overrides'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;
