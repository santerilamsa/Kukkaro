-- MCP:n lukijatili saa lukea omistajan kuitit, tuoterivit, tuoteryhmät ja budjetin.
-- Vain select-sääntöjä: kirjoitusoikeutta ei anneta. Aja Supabasen SQL Editorissa
-- migraation 20261214100000_mcp_reader jälkeen. Olemassa oleviin riveihin ei kosketa.

begin;

create policy "Lukija näkee kuitit" on public.receipts
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

create policy "Lukija näkee tuoterivit" on public.receipt_items
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

create policy "Lukija näkee tuoteryhmät" on public.categories
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

create policy "Lukija näkee asetukset" on public.user_settings
  for select to authenticated
  using (user_id in (select owner_id from public.mcp_readers where reader_id = auth.uid()));

commit;
