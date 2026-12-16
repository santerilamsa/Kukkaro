-- Tuoterivin ryhmän omistuksen RLS-testi. Aja Supabasen SQL Editorissa migraation jälkeen.
-- Kaikki perutaan lopussa (rollback), joten tietokantaan ei jää mitään.
-- Tarvitsee vähintään kaksi käyttäjää. Läpi, jos ajo päättyy ilman virhettä.

begin;

do $$
declare
  a uuid;
  b uuid;
  vieras uuid;
  yhteinen uuid;
  kuitti uuid;
  rivi uuid;
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id <> a order by created_at limit 1;
  assert b is not null, 'Testi tarvitsee kaksi käyttäjää';
  select id into yhteinen from public.categories where user_id is null limit 1;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.categories (user_id, name) values (a, 'RLS-testiryhmä') returning id into vieras;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  insert into public.receipts (store) values ('RLS-testi') returning id into kuitti;
  insert into public.receipt_items (receipt_id, name, category_id, price)
  values (kuitti, 'Testi', yhteinen, 1) returning id into rivi;

  -- B ei voi lisätä eikä siirtää riviä A:n ryhmään
  begin
    insert into public.receipt_items (receipt_id, name, category_id, price) values (kuitti, 'Testi', vieras, 1);
    assert false, 'B pystyi lisäämään rivin A:n ryhmään';
  exception
    when insufficient_privilege then null; -- odotettu
  end;

  begin
    update public.receipt_items set category_id = vieras where id = rivi;
    assert false, 'B pystyi siirtämään rivin A:n ryhmään';
  exception
    when insufficient_privilege then null; -- odotettu
  end;
end;
$$;

rollback;
