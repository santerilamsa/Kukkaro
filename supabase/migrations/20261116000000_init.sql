-- Ostostenseuranta: tietokannan perusrakenne
-- Aja tämä Supabasen SQL Editorissa tai komennolla `supabase db push`.

-- Tuoteryhmät. user_id = null tarkoittaa kaikille yhteistä oletusryhmää.
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

insert into public.categories (user_id, name) values
  (null, 'Liha'),
  (null, 'Kala'),
  (null, 'Maitotuotteet'),
  (null, 'Hedelmät ja vihannekset'),
  (null, 'Leipä ja viljatuotteet'),
  (null, 'Juomat'),
  (null, 'Pakasteet'),
  (null, 'Herkut'),
  (null, 'Kodintarvikkeet'),
  (null, 'Muut');

-- Kuitit
create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  store text,
  purchased_on date not null default current_date,
  total numeric(10, 2) not null default 0,       -- maksettu summa (alennukset vähennetty)
  image_path text,                               -- polku Storagessa (bucket "receipts")
  source text not null default 'manual' check (source in ('manual', 'image')),
  created_at timestamptz not null default now()
);

create index receipts_user_date_idx on public.receipts (user_id, purchased_on);

-- Kuitin tuoterivit
create table public.receipt_items (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.receipts (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  category_id uuid references public.categories (id) on delete set null,
  quantity numeric(10, 3) not null default 1,
  price numeric(10, 2) not null,                  -- maksettu hinta alennuksen jälkeen
  discount_amount numeric(10, 2) not null default 0 check (discount_amount >= 0),
  discount_percent numeric(5, 2),                 -- esim. 30 = -30 %
  created_at timestamptz not null default now()
);

create index receipt_items_receipt_idx on public.receipt_items (receipt_id);

-- Kuukausibudjetit (valinnainen, myöhemmin)
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month date not null check (extract(day from month) = 1),  -- kuukauden 1. päivä
  amount numeric(10, 2) not null check (amount >= 0),
  unique (user_id, month)
);

-- Rivitason suojaus: jokainen näkee ja muokkaa vain omia tietojaan
alter table public.categories enable row level security;
alter table public.receipts enable row level security;
alter table public.receipt_items enable row level security;
alter table public.budgets enable row level security;

create policy "Näe oletus- ja omat ryhmät" on public.categories
  for select using (user_id is null or user_id = auth.uid());
create policy "Hallitse omia ryhmiä" on public.categories
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Omat kuitit" on public.receipts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Omat tuoterivit" on public.receipt_items
  for all using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.receipts r where r.id = receipt_id and r.user_id = auth.uid())
  );

create policy "Omat budjetit" on public.budgets
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Kuukausiyhteenveto tuoteryhmittäin (security_invoker = noudattaa RLS:ää)
create view public.monthly_category_summary
with (security_invoker = true) as
select
  i.user_id,
  date_trunc('month', r.purchased_on)::date as month,
  coalesce(c.name, 'Muut') as category,
  sum(i.price) as spent,
  sum(i.discount_amount) as saved
from public.receipt_items i
join public.receipts r on r.id = i.receipt_id
left join public.categories c on c.id = i.category_id
group by i.user_id, month, coalesce(c.name, 'Muut');

-- Kuitin kuvat: yksityinen bucket, kukin käyttäjä omaan kansioonsa <user_id>/...
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

create policy "Lue omat kuittikuvat" on storage.objects
  for select using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Lisää omat kuittikuvat" on storage.objects
  for insert with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Poista omat kuittikuvat" on storage.objects
  for delete using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
