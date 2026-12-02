-- Kuitin tallennus yhtenä tapahtumana: jos jokin vaihe epäonnistuu, mikään ei muutu.
-- Aiemmin sovellus poisti vanhat tuoterivit ja lisäsi uudet erillisillä pyynnöillä,
-- jolloin katkos välissä jätti kuitin ilman tuotteita.
-- Aja tämä Supabasen SQL Editorissa ENNEN kuin julkaiset funktiota käyttävän sovellusversion.

create or replace function public.save_receipt(
  p_receipt_id uuid,      -- null = uusi kuitti
  p_store text,
  p_purchased_on date,
  p_total numeric,
  p_kind text,            -- käytetään vain uutta luodessa
  p_source text,          -- käytetään vain uutta luodessa
  p_items jsonb
)
returns uuid
language plpgsql
security invoker          -- rivitason suojaus (RLS) on voimassa kuten suorissa kyselyissä
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_receipt_id is null then
    insert into public.receipts (store, purchased_on, total, kind, source)
    values (p_store, p_purchased_on, p_total, p_kind, p_source)
    returning id into v_id;
  else
    update public.receipts
    set store = p_store, purchased_on = p_purchased_on, total = p_total
    where id = p_receipt_id
    returning id into v_id;

    if v_id is null then
      raise exception 'Kuittia ei löytynyt';
    end if;

    delete from public.receipt_items where receipt_id = v_id;
  end if;

  insert into public.receipt_items
    (receipt_id, name, category_id, quantity, price, discount_amount, discount_percent)
  select v_id, i.name, i.category_id, i.quantity, i.price, i.discount_amount, i.discount_percent
  from jsonb_to_recordset(p_items) as i(
    name text,
    category_id uuid,
    quantity numeric,
    price numeric,
    discount_amount numeric,
    discount_percent numeric
  );

  return v_id;
end;
$$;

revoke execute on function public.save_receipt(uuid, text, date, numeric, text, text, jsonb) from public, anon;
grant execute on function public.save_receipt(uuid, text, date, numeric, text, text, jsonb) to authenticated;
