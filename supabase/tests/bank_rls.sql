-- Tiliotetaulujen RLS- ja tuontitesti. Aja Supabasen SQL Editorissa migraation jälkeen.
-- Kaikki perutaan lopussa (rollback), joten tietokantaan ei jää mitään.
-- Tarvitsee vähintään kaksi käyttäjää. Läpi, jos ajo päättyy ilman virhettä.

begin;

do $$
declare
  a uuid;
  b uuid;
  a_import uuid;
  result jsonb;
  rows jsonb := '[{"archive_id": "TESTI-1", "booked_on": "2026-12-01", "paid_on": "2026-11-30",
                   "amount": -1.50, "counterparty": "TESTIKAUPPA"}]';
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id <> a order by created_at limit 1;
  assert b is not null, 'Testi tarvitsee kaksi käyttäjää';

  -- Käyttäjä A tuo saman tiliotteen kahdesti
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  result := public.import_bank_transactions('spankki', rows);
  assert (result ->> 'added')::int = 1, 'Ensimmäisen tuonnin pitää lisätä tapahtuma';
  result := public.import_bank_transactions('spankki', rows);
  assert (result ->> 'added')::int = 0 and (result ->> 'skipped')::int = 1, 'Sama tapahtuma tallentui kahdesti';

  select import_id into a_import from public.bank_transactions where archive_id = 'TESTI-1';
  assert (select count(*) from public.spending_categories where user_id is null) = 10, 'Oletuskategoriat puuttuvat';

  -- Käyttäjä B ei näe eikä voi käyttää A:n tietoja
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);

  assert not exists (select 1 from public.bank_transactions where archive_id = 'TESTI-1'), 'B näkee A:n tapahtuman';
  assert not exists (select 1 from public.bank_imports where id = a_import), 'B näkee A:n tuonnin';

  begin
    insert into public.bank_transactions (import_id, bank, archive_id, booked_on, paid_on, amount, counterparty)
    values (a_import, 'spankki', 'TESTI-2', '2026-12-01', '2026-12-01', -1, 'TESTIKAUPPA');
    assert false, 'B pystyi lisäämään tapahtuman A:n tuontiin';
  exception
    when insufficient_privilege then null; -- odotettu: RLS esti
  end;
end;
$$;

rollback;
