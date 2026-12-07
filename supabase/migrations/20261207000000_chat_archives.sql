begin;
create table public.chat_archives (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  chat_id uuid not null references public.chats(id) on delete cascade,
  archived_at timestamptz not null default now(),
  primary key (profile_id, chat_id)
);
create index chat_archives_chat_idx on public.chat_archives (chat_id);
alter table public.chat_archives enable row level security;
revoke all on public.chat_archives from anon, authenticated;
grant select, insert, delete on public.chat_archives to authenticated;
create policy "chat_archives_select_own" on public.chat_archives
for select to authenticated using (
  profile_id = (select auth.uid())
  and exists (select 1 from public.chat_participants p where p.chat_id = chat_archives.chat_id and p.profile_id = (select auth.uid()))
);
create policy "chat_archives_insert_own_room" on public.chat_archives
for insert to authenticated with check (
  profile_id = (select auth.uid())
  and exists (select 1 from public.chat_participants p where p.chat_id = chat_archives.chat_id and p.profile_id = (select auth.uid()))
);
create policy "chat_archives_delete_own" on public.chat_archives
for delete to authenticated using (profile_id = (select auth.uid()));
commit;
