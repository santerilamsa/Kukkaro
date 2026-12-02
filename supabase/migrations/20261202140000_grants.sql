-- Rajapinnan käyttöoikeudet vanhimmille tauluille.
-- Uusissa Supabase-projekteissa taulut eivät näy rajapintaan ilman erillistä grant-lausetta.
-- Vanhassa projektissa oikeudet ovat jo olemassa, joten ajaminen sinne ei muuta mitään.
-- Rivitason suojaus (RLS) rajaa edelleen, mitkä rivit kukin näkee.

grant select, insert, update, delete on
  public.categories, public.receipts, public.receipt_items, public.budgets, public.user_settings
  to authenticated;

grant select on public.monthly_category_summary to authenticated;
