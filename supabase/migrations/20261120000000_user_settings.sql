-- Käyttäjäkohtaiset asetukset. Ensimmäisenä valinnainen kuukausibudjetti:
-- null = budjetti ei käytössä.
-- Aja tämä Supabasen SQL Editorissa.

create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  monthly_budget numeric(10, 2) check (monthly_budget is null or monthly_budget > 0),
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

create policy "Omat asetukset" on public.user_settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
