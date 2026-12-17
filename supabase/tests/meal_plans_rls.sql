-- Ateriasuunnitelmien RLS-testi. Aja Supabasen SQL Editorissa migraation jälkeen.
-- Kaikki perutaan lopussa (rollback), joten tietokantaan ei jää mitään.
-- Tarvitsee vähintään kaksi käyttäjää. Läpi, jos ajo päättyy ilman virhettä.

begin;

do $$
declare
  a uuid; -- omistaja
  b uuid; -- lukija (agentti)
  hyvaksytty uuid;
  luonnos uuid;
  changed integer;
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id <> a order by created_at limit 1;
  assert b is not null, 'Testi tarvitsee kaksi käyttäjää';
  delete from public.mcp_readers where reader_id = b and owner_id = a;

  -- Omistaja tekee hyväksytyn suunnitelman
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.meal_plans (title, servings, status) values ('Testi', 2, 'hyvaksytty') returning id into hyvaksytty;
  insert into public.meal_plan_meals (plan_id, position, name) values (hyvaksytty, 0, 'Keitto');
  insert into public.shopping_items (plan_id, position, name, quantity) values (hyvaksytty, 0, 'Peruna', 1);

  -- Ilman lukuoikeutta B ei näe mitään eikä voi lisätä A:n nimissä
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  assert not exists (select 1 from public.meal_plans where id = hyvaksytty), 'B näkee suunnitelman ilman oikeutta';
  begin
    insert into public.meal_plans (user_id, title, servings) values (a, 'Luvaton', 2);
    assert false, 'B pystyi lisäämään luonnoksen ilman oikeutta';
  exception
    when insufficient_privilege then null; -- odotettu
  end;

  reset role;
  insert into public.mcp_readers (reader_id, owner_id) values (b, a);
  set local role authenticated;

  -- Lukija näkee omistajan suunnitelmat
  assert exists (select 1 from public.meal_plans where id = hyvaksytty), 'Lukija ei näe suunnitelmaa';
  assert exists (select 1 from public.meal_plan_meals where plan_id = hyvaksytty), 'Lukija ei näe aterioita';
  assert exists (select 1 from public.shopping_items where plan_id = hyvaksytty), 'Lukija ei näe kauppalistaa';

  -- Lukija saa lisätä luonnoksen ja siihen ateriat ja rivit omistajan nimiin
  insert into public.meal_plans (user_id, title, servings) values (a, 'Agentin luonnos', 2) returning id into luonnos;
  insert into public.meal_plan_meals (plan_id, user_id, position, name) values (luonnos, a, 0, 'Pasta');
  insert into public.shopping_items (plan_id, user_id, position, name, quantity) values (luonnos, a, 0, 'Pasta', 1);

  -- mutta ei hyväksyttyä suunnitelmaa eikä lisäyksiä hyväksyttyyn
  begin
    insert into public.meal_plans (user_id, title, servings, status) values (a, 'Itse hyväksytty', 2, 'hyvaksytty');
    assert false, 'Lukija pystyi lisäämään hyväksytyn suunnitelman';
  exception
    when insufficient_privilege then null; -- odotettu
  end;
  begin
    insert into public.shopping_items (plan_id, user_id, position, name, quantity) values (hyvaksytty, a, 1, 'Lisäys', 1);
    assert false, 'Lukija pystyi lisäämään rivin hyväksyttyyn suunnitelmaan';
  exception
    when insufficient_privilege then null; -- odotettu
  end;
  begin
    insert into public.meal_plan_meals (plan_id, user_id, position, name) values (hyvaksytty, a, 1, 'Lisäys');
    assert false, 'Lukija pystyi lisäämään aterian hyväksyttyyn suunnitelmaan';
  exception
    when insufficient_privilege then null; -- odotettu
  end;

  -- Lukija ei voi muuttaa eikä poistaa mitään, ei omaa luonnostaankaan
  update public.meal_plans set status = 'hyvaksytty' where id = luonnos;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi hyväksymään luonnoksen';
  update public.shopping_items set checked = true where plan_id = luonnos;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi muuttamaan kauppalistaa';
  delete from public.meal_plans where id = luonnos;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi poistamaan luonnoksen';
  delete from public.meal_plans where id = hyvaksytty;
  get diagnostics changed = row_count;
  assert changed = 0, 'Lukija pystyi poistamaan hyväksytyn suunnitelman';

  -- Omistaja hyväksyy luonnoksen, ja sen jälkeen lukija ei voi enää lisätä siihen
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  update public.meal_plans set status = 'hyvaksytty' where id = luonnos;
  get diagnostics changed = row_count;
  assert changed = 1, 'Omistaja ei pystynyt hyväksymään luonnosta';

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  begin
    insert into public.shopping_items (plan_id, user_id, position, name, quantity) values (luonnos, a, 1, 'Myöhässä', 1);
    assert false, 'Lukija pystyi lisäämään hyväksyttyyn suunnitelmaan';
  exception
    when insufficient_privilege then null; -- odotettu
  end;
end;
$$;

rollback;
