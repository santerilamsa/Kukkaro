-- Agentin luokittelumerkinnän RLS-testi. Aja Supabasen SQL Editorissa migraation jälkeen.
-- Kaikki perutaan lopussa (rollback), joten tietokantaan ei jää mitään.
-- Tarvitsee vähintään kaksi käyttäjää. Läpi, jos ajo päättyy ilman virhettä.

begin;

do $$
declare
  a uuid;
  b uuid;
  food uuid;
  run uuid := gen_random_uuid();
  changed integer;
  rows jsonb := '[{"archive_id": "AGENTTI-1", "booked_on": "2026-12-01", "paid_on": "2026-12-01",
                   "amount": -1.50, "counterparty": "TESTIKAUPPA"}]';
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id <> a order by created_at limit 1;
  assert b is not null, 'Testi tarvitsee kaksi käyttäjää';
  select id into food from public.spending_categories where user_id is null and name = 'Ruoka';

  -- Käyttäjä A tuo tapahtuman ja agentti luokittelee sen
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.import_bank_transactions('spankki', rows);

  update public.bank_transactions
  set category_id = food, category_source = 'agent', agent_run_id = run, agent_changed_at = now()
  where archive_id = 'AGENTTI-1' and category_id is null;
  get diagnostics changed = row_count;
  assert changed = 1, 'Agentin luokittelu ei tallentunut';

  begin
    update public.bank_transactions set category_source = 'keksitty' where archive_id = 'AGENTTI-1';
    assert false, 'Tuntematon luokittelun lähde hyväksyttiin';
  exception
    when check_violation then null; -- odotettu
  end;

  -- Käyttäjä B ei voi perua eikä muuttaa A:n ajoa
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);

  update public.bank_transactions
  set category_id = null, category_source = null, agent_run_id = null, agent_changed_at = null
  where agent_run_id = run;
  get diagnostics changed = row_count;
  assert changed = 0, 'B pystyi perumaan A:n ajon';

  -- A:n tiedot ovat ennallaan
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  assert exists (
    select 1 from public.bank_transactions
    where archive_id = 'AGENTTI-1' and category_source = 'agent' and agent_run_id = run
  ), 'A:n luokittelu muuttui';
end;
$$;

rollback;
