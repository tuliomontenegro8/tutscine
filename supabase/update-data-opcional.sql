-- Tutscine: a data em que assistiu passa a ser opcional ("não lembro"). Rode uma vez no SQL Editor.
alter table public.entries alter column watched_on drop not null;
alter table public.shared_reviews alter column watched_on drop not null;
