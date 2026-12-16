-- Lukijatilin RLS-testi. Aja Supabasen SQL Editorissa migraation jälkeen.
-- Kaikki perutaan lopussa (rollback), joten tietokantaan ei jää mitään.
-- Tarvitsee vähintään kaksi käyttäjää. Läpi, jos ajo päättyy ilman virhettä.

begin;

do $$
declare
  a uuid; -- omistaja
  b uuid; -- lukija
  tuonti uuid;
  tapahtuma uuid;
  changed integer;
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id <> a order by created_at limit 1;
  assert b is not null, 'Testi tarvitsee kaksi käyttäjää';
  delete from public.mcp_readers where reader_id = b and owner_id = a;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.bank_imports (bank, row_count) values ('spankki', 1) returning id into tuonti;
  insert into public.bank_transactions (import_id, bank, archive_id, booked_on, paid_on, amount, counterparty)
  values (tuonti, 'spankki', 'mcp-reader-testi', '2000-01-01', '2000-01-01', -1, 'TESTI')
  returning id into tapahtuma;

  -- Ilman lukuoikeutta B ei näe mitään eikä voi antaa oikeutta itselleen
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  assert not exists (select 1 from public.bank_transactions where id = tapahtuma), 'B näkee ilman oikeutta';
  begin
    insert into public.mcp_readers (reader_id, owner_id) values (b, a);
    assert false, 'B pystyi antamaan lukuoikeuden itselleen';
  exception
    when insufficient_privilege then null; -- odotettu
  end;

  reset role;
  insert into public.mcp_readers (reader_id, owner_id) values (b, a);
  set local role authenticated;

  -- Oikeudella B näkee, mutta ei muuta, poista eikä lisää
  assert exists (select 1 from public.bank_transactions where id = tapahtuma), 'Lukija ei näe tapahtumaa';
  assert exists (select 1 from public.bank_imports where id = tuonti), 'Lukija ei näe tuontia';
  update public.bank_transactions set counterparty = 'MUUTETTU' where id = tapahtuma;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi muuttamaan';
  delete from public.bank_transactions where id = tapahtuma;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi poistamaan';
  delete from public.bank_imports where id = tuonti;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi poistamaan tuonnin';

  begin
    insert into public.weekly_reports (user_id, covered_until, new_count, body)
    values (a, '2000-01-02T00:00:00Z', 1, 'Lukijan raportti');
    assert false, 'Lukija pystyi lisäämään raportin omistajan nimiin';
  exception
    when insufficient_privilege then null; -- odotettu
  end;
end;
$$;

rollback;
