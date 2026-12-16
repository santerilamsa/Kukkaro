-- MCP-palvelimen lukijatili: erillinen käyttäjä, joka saa vain LUKEA omistajan tilitiedot.
-- Kirjoitusoikeutta ei anneta, joten lukutila pitää, vaikka palvelimen koodissa olisi virhe.
-- Aja tämä Supabasen SQL Editorissa. Olemassa oleviin riveihin ja sääntöihin ei kosketa.
--
-- Aja tämän jälkeen erikseen (luo lukijakäyttäjä ensin: Authentication → Add user):
--   insert into public.mcp_readers (reader_id, owner_id)
--   select r.id, o.id from auth.users r, auth.users o
--   where r.email = 'LUKIJAN SÄHKÖPOSTI' and o.email = 'OMA SÄHKÖPOSTI';

begin;

create table public.mcp_readers (
  reader_id uuid not null references auth.users (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (reader_id, owner_id),
  check (reader_id <> owner_id)
);

alter table public.mcp_readers enable row level security;

-- Rivejä lisätään vain SQL Editorissa. Rekisteröityminen on auki, joten käyttäjä
-- ei saa voida merkitä itseään kenenkään lukijaksi.
revoke all on public.mcp_readers from anon, authenticated;
grant select on public.mcp_readers to authenticated;

create policy "Näe omat lukuoikeudet" on public.mcp_readers
  for select to authenticated using (reader_id = auth.uid());

create policy "Lukija näkee menokategoriat" on public.spending_categories
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

create policy "Lukija näkee tuonnit" on public.bank_imports
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

create policy "Lukija näkee tilitapahtumat" on public.bank_transactions
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

create policy "Lukija näkee viikkoraportit" on public.weekly_reports
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

commit;
