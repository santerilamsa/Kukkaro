-- Agentin tekemät luokittelut erotetaan muista, jotta ne voi tunnistaa ja perua ajoittain.
-- Aja tämä Supabasen SQL Editorissa. Vanhoihin riveihin ei kosketa.

begin;

alter table public.bank_transactions
  drop constraint bank_transactions_category_source_check,
  add constraint bank_transactions_category_source_check
    check (category_source in ('own', 'builtin', 'manual', 'agent'));

alter table public.bank_transactions
  add column agent_run_id uuid,             -- samassa ajossa tehdyillä sama tunniste
  add column agent_changed_at timestamptz;

create index bank_transactions_agent_run_idx on public.bank_transactions (user_id, agent_run_id)
  where agent_run_id is not null;

commit;
