-- Viikkoraportit. covered_until kertoo, minkä tuontihetken tapahtumiin asti on raportoitu,
-- joten seuraava ajo käsittelee vain sen jälkeen tuodut.
-- Aja tämä Supabasen SQL Editorissa.

begin;

create table public.weekly_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  covered_until timestamptz not null,
  new_count integer not null check (new_count > 0),
  body text not null check (length(trim(body)) between 1 and 20000),
  unique (user_id, covered_until)            -- samaa tuontia ei raportoida kahdesti
);

alter table public.weekly_reports enable row level security;

create policy "Omat viikkoraportit" on public.weekly_reports
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Raporttia ei muokata jälkikäteen
grant select, insert, delete on public.weekly_reports to authenticated;

commit;
