-- Tiliotteen tuonti: menokategoriat, tuonnit, tilitapahtumat ja omat luokittelusäännöt.
-- Vain uusia tauluja; kuitteihin liittyviin tauluihin ei kosketa.
-- Aja tämä Supabasen SQL Editorissa ENNEN kuin julkaiset tauluja käyttävän sovellusversion.

begin;

-- Menokategoriat (eri asia kuin kuittien tuoteryhmät). user_id = null = yhteinen oletus.
create table public.spending_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  name text not null,
  kind text not null default 'expense' check (kind in ('expense', 'income', 'transfer')),
  created_at timestamptz not null default now(),
  unique nulls not distinct (user_id, name)
);

-- Samat nimet kuin DEFAULT_CATEGORIES tiedostossa src/lib/bank/categorize.ts
insert into public.spending_categories (user_id, name, kind) values
  (null, 'Ruoka', 'expense'),
  (null, 'Asuminen', 'expense'),
  (null, 'Liikenne', 'expense'),
  (null, 'Viihde', 'expense'),
  (null, 'Tilaukset', 'expense'),
  (null, 'Terveys', 'expense'),
  (null, 'Ostokset', 'expense'),
  (null, 'Muut menot', 'expense'),
  (null, 'Tulot', 'income'),
  (null, 'Omat siirrot', 'transfer');

create table public.bank_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  bank text not null check (bank in ('spankki')),
  imported_at timestamptz not null default now(),
  row_count integer not null,               -- tapahtumia tiedostossa
  added_count integer not null default 0    -- joista uusia
);

create table public.bank_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  import_id uuid not null references public.bank_imports (id) on delete cascade,
  bank text not null check (bank in ('spankki')),
  archive_id text not null,                 -- pankin arkistointitunnus
  booked_on date not null,
  paid_on date not null,
  amount numeric(12, 2) not null,           -- negatiivinen = meno
  counterparty text not null,
  message text,
  tx_type text,
  category_id uuid references public.spending_categories (id) on delete set null,
  category_source text check (category_source in ('own', 'builtin', 'manual')),
  created_at timestamptz not null default now(),
  unique (user_id, bank, archive_id)        -- sama tapahtuma tallentuu vain kerran
);

create index bank_transactions_user_date_idx on public.bank_transactions (user_id, paid_on);

create table public.category_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  keyword text not null check (length(trim(keyword)) > 0),
  category_id uuid not null references public.spending_categories (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, keyword)
);

-- Rivitason suojaus: jokainen näkee ja muokkaa vain omia tietojaan.
-- Viiteavaimet eivät noudata RLS:ää, joten viitattujen rivien omistus tarkistetaan erikseen.
alter table public.spending_categories enable row level security;
alter table public.bank_imports enable row level security;
alter table public.bank_transactions enable row level security;
alter table public.category_rules enable row level security;

create policy "Näe oletus- ja omat menokategoriat" on public.spending_categories
  for select to authenticated using (user_id is null or user_id = auth.uid());
create policy "Hallitse omia menokategorioita" on public.spending_categories
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Omat tuonnit" on public.bank_imports
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Omat tilitapahtumat" on public.bank_transactions
  for all to authenticated using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.bank_imports i where i.id = import_id and i.user_id = auth.uid())
    and (category_id is null or exists (
      select 1 from public.spending_categories c
      where c.id = category_id and (c.user_id is null or c.user_id = auth.uid())
    ))
  );

create policy "Omat luokittelusäännöt" on public.category_rules
  for all to authenticated using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.spending_categories c
      where c.id = category_id and (c.user_id is null or c.user_id = auth.uid())
    )
  );

grant select, insert, update, delete on
  public.spending_categories, public.bank_imports, public.bank_transactions, public.category_rules
  to authenticated;

-- Tiliotteen tallennus yhtenä tapahtumana. Jo tallennetut tapahtumat ohitetaan,
-- eikä niiden (ehkä käsin korjattua) kategoriaa muuteta.
create function public.import_bank_transactions(p_bank text, p_rows jsonb)
returns jsonb
language plpgsql
security invoker          -- rivitason suojaus (RLS) on voimassa
set search_path = ''
as $$
declare
  v_import uuid;
  v_total integer := jsonb_array_length(p_rows);
  v_added integer;
begin
  insert into public.bank_imports (bank, row_count)
  values (p_bank, v_total)
  returning id into v_import;

  insert into public.bank_transactions
    (import_id, bank, archive_id, booked_on, paid_on, amount, counterparty, message, tx_type,
     category_id, category_source)
  select v_import, p_bank, r.archive_id, r.booked_on, r.paid_on, r.amount, r.counterparty, r.message, r.tx_type,
         r.category_id, r.category_source
  from jsonb_to_recordset(p_rows) as r(
    archive_id text,
    booked_on date,
    paid_on date,
    amount numeric,
    counterparty text,
    message text,
    tx_type text,
    category_id uuid,
    category_source text
  )
  on conflict (user_id, bank, archive_id) do nothing;

  get diagnostics v_added = row_count;

  -- Pelkkiä vanhoja tapahtumia sisältänyttä tuontia ei jätetä historiaan
  if v_added = 0 then
    delete from public.bank_imports where id = v_import;
  else
    update public.bank_imports set added_count = v_added where id = v_import;
  end if;

  return jsonb_build_object('added', v_added, 'skipped', v_total - v_added);
end;
$$;

revoke execute on function public.import_bank_transactions(text, jsonb) from public, anon;
grant execute on function public.import_bank_transactions(text, jsonb) to authenticated;

commit;
