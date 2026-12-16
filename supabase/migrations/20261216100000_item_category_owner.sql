-- Tuoterivin saa liittää vain yhteiseen tai omaan tuoteryhmään.
-- Viiteavain ei noudata RLS:ää, joten ryhmän omistus tarkistetaan säännössä erikseen.
-- Aja tämä Supabasen SQL Editorissa. Olemassa oleviin riveihin ei kosketa.

begin;

alter policy "Omat tuoterivit" on public.receipt_items
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.receipts r where r.id = receipt_id and r.user_id = auth.uid())
    and (category_id is null or exists (
      select 1 from public.categories c
      where c.id = category_id and (c.user_id is null or c.user_id = auth.uid())
    ))
  );

commit;
