-- Erotellaan kokonaiset kuitit ja yksittäiset ostokset toisistaan.
-- Aja tämä Supabasen SQL Editorissa.

alter table public.receipts
  add column if not exists kind text not null default 'receipt'
  check (kind in ('receipt', 'single'));

-- Aiemmin "Yksittäinen ostos" -sivulla lisätyt: yksi rivi ja tallennettu
-- ennen tätä muutosta. Ne merkitään yksittäisiksi.
update public.receipts r
set kind = 'single'
where kind = 'receipt'
  and (select count(*) from public.receipt_items i where i.receipt_id = r.id) = 1;
