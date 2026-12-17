-- Lukijatilin RLS-testi kuiteille ja budjetille. Aja Supabasen SQL Editorissa migraation jälkeen.
-- Kaikki perutaan lopussa (rollback), joten tietokantaan ei jää mitään.
-- Tarvitsee vähintään kaksi käyttäjää. Läpi, jos ajo päättyy ilman virhettä.

begin;

do $$
declare
  a uuid; -- omistaja
  b uuid; -- lukija
  ryhma uuid;
  kuitti uuid;
  rivi uuid;
  changed integer;
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id <> a order by created_at limit 1;
  assert b is not null, 'Testi tarvitsee kaksi käyttäjää';
  delete from public.mcp_readers where reader_id = b and owner_id = a;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.categories (user_id, name) values (a, 'mcp-reader-testi') returning id into ryhma;
  insert into public.receipts (purchased_on, total) values ('2000-01-01', 1) returning id into kuitti;
  insert into public.receipt_items (receipt_id, name, category_id, price)
  values (kuitti, 'TESTI', ryhma, 1) returning id into rivi;
  insert into public.user_settings (user_id, monthly_budget) values (a, 123)
  on conflict (user_id) do update set monthly_budget = 123;

  -- Ilman lukuoikeutta B ei näe mitään
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  assert not exists (select 1 from public.receipts where id = kuitti), 'B näkee kuitin ilman oikeutta';
  assert not exists (select 1 from public.receipt_items where id = rivi), 'B näkee rivin ilman oikeutta';
  assert not exists (select 1 from public.categories where id = ryhma), 'B näkee ryhmän ilman oikeutta';
  assert not exists (select 1 from public.user_settings where user_id = a), 'B näkee budjetin ilman oikeutta';

  reset role;
  insert into public.mcp_readers (reader_id, owner_id) values (b, a);
  set local role authenticated;

  -- Oikeudella B näkee, mutta ei muuta, poista eikä lisää
  assert exists (select 1 from public.receipts where id = kuitti), 'Lukija ei näe kuittia';
  assert exists (select 1 from public.receipt_items where id = rivi), 'Lukija ei näe riviä';
  assert exists (select 1 from public.categories where id = ryhma), 'Lukija ei näe ryhmää';
  assert exists (select 1 from public.user_settings where user_id = a), 'Lukija ei näe budjettia';

  update public.receipts set total = 2 where id = kuitti;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi muuttamaan kuittia';
  update public.receipt_items set price = 2 where id = rivi;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi muuttamaan riviä';
  update public.categories set name = 'MUUTETTU' where id = ryhma;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi muuttamaan ryhmää';
  update public.user_settings set monthly_budget = 1 where user_id = a;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi muuttamaan budjettia';
  delete from public.receipts where id = kuitti;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi poistamaan kuitin';

  begin
    insert into public.receipts (user_id, purchased_on, total) values (a, '2000-01-02', 1);
    assert false, 'Lukija pystyi lisäämään kuitin omistajan nimiin';
  exception
    when insufficient_privilege then null; -- odotettu
  end;
end;
$$;

rollback;
