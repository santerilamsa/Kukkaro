-- Viikkoraporttien RLS-testi. Aja Supabasen SQL Editorissa migraation jälkeen.
-- Kaikki perutaan lopussa (rollback), joten tietokantaan ei jää mitään.
-- Tarvitsee vähintään kaksi käyttäjää. Läpi, jos ajo päättyy ilman virhettä.

begin;

do $$
declare
  a uuid;
  b uuid;
  report uuid;
  changed integer;
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id <> a order by created_at limit 1;
  assert b is not null, 'Testi tarvitsee kaksi käyttäjää';

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.weekly_reports (covered_until, new_count, body)
  values ('2000-01-01T00:00:00Z', 1, 'Testiraportti')
  returning id into report;

  -- Käyttäjä B ei näe, poista eikä voi lisätä A:n nimissä
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  assert not exists (select 1 from public.weekly_reports where id = report), 'B näkee A:n raportin';
  delete from public.weekly_reports where id = report;
  get diagnostics changed = row_count;
  assert changed = 0, 'B pystyi poistamaan A:n raportin';

  begin
    insert into public.weekly_reports (user_id, covered_until, new_count, body)
    values (a, '2000-01-02T00:00:00Z', 1, 'Vieras raportti');
    assert false, 'B pystyi lisäämään raportin A:n nimiin';
  exception
    when insufficient_privilege then null; -- odotettu: RLS esti
  end;
end;
$$;

rollback;
