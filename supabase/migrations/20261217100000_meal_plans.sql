-- Ateriasuunnitelmat ja kauppalistat. Agentti ehdottaa, käyttäjä hyväksyy:
-- MCP:n lukijatili saa lisätä vain LUONNOKSIA (status 'luonnos'), ei muuttaa eikä poistaa mitään.
-- Hyväksyminen ja muokkaus kuuluvat vain omistajalle. Aja Supabasen SQL Editorissa
-- migraation 20261214100000_mcp_reader jälkeen.

begin;

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  title text not null check (length(trim(title)) between 1 and 100),
  servings integer not null check (servings between 1 and 20),
  budget numeric(10, 2) check (budget is null or budget > 0),
  status text not null default 'luonnos' check (status in ('luonnos', 'hyvaksytty')),
  -- Palvelimen laskema arvio ostohistoriasta; ilman hintaa jääneitä tuotteita ei lasketa mukaan
  estimated_total numeric(10, 2) not null default 0 check (estimated_total >= 0),
  unpriced_count integer not null default 0 check (unpriced_count >= 0),
  note text check (note is null or length(note) <= 2000)
);

create table public.meal_plan_meals (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.meal_plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position integer not null check (position >= 0),
  name text not null check (length(trim(name)) between 1 and 100),
  description text check (description is null or length(description) <= 1000)
);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.meal_plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position integer not null check (position >= 0),
  name text not null check (length(trim(name)) between 1 and 100),
  quantity numeric(10, 3) not null check (quantity > 0),
  unit text check (unit is null or length(unit) <= 20),
  est_price numeric(10, 2) check (est_price is null or est_price >= 0),
  checked boolean not null default false
);

create index meal_plans_user_idx on public.meal_plans (user_id, created_at desc);
create index meal_plan_meals_plan_idx on public.meal_plan_meals (plan_id);
create index shopping_items_plan_idx on public.shopping_items (plan_id);

alter table public.meal_plans enable row level security;
alter table public.meal_plan_meals enable row level security;
alter table public.shopping_items enable row level security;

grant select, insert, update, delete on public.meal_plans, public.meal_plan_meals, public.shopping_items
  to authenticated;

-- Omistaja: kaikki omiin riveihin; alirivit vain omaan suunnitelmaan
create policy "Omat ateriasuunnitelmat" on public.meal_plans
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Omat ateriat" on public.meal_plan_meals
  for all to authenticated using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.meal_plans p where p.id = plan_id and p.user_id = auth.uid())
  );

create policy "Omat kauppalistan rivit" on public.shopping_items
  for all to authenticated using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.meal_plans p where p.id = plan_id and p.user_id = auth.uid())
  );

-- Lukijatili: lukee omistajan suunnitelmat ja lisää vain luonnoksia
create policy "Lukija näkee suunnitelmat" on public.meal_plans
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

create policy "Lukija näkee ateriat" on public.meal_plan_meals
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

create policy "Lukija näkee kauppalistat" on public.shopping_items
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

create policy "Lukija lisää luonnoksen" on public.meal_plans
  for insert to authenticated
  with check (
    status = 'luonnos'
    and user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid())
  );

create policy "Lukija lisää luonnokseen ateriat" on public.meal_plan_meals
  for insert to authenticated
  with check (
    user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid())
    and exists (
      select 1 from public.meal_plans p
      where p.id = plan_id and p.user_id = meal_plan_meals.user_id and p.status = 'luonnos'
    )
  );

create policy "Lukija lisää luonnokseen kauppalistan rivejä" on public.shopping_items
  for insert to authenticated
  with check (
    user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid())
    and exists (
      select 1 from public.meal_plans p
      where p.id = plan_id and p.user_id = shopping_items.user_id and p.status = 'luonnos'
    )
  );

commit;
