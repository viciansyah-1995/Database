\set ON_ERROR_STOP on
-- Disposable local database only. Participant visibility matches the app's helper policy.
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
grant usage on schema auth to authenticated,anon;
create table profiles(id uuid primary key);
create table chats(id uuid primary key);
create table chat_participants(chat_id uuid references chats,profile_id uuid references profiles);
insert into profiles values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
insert into chats values ('10000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000002');
insert into chat_participants values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002'),('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003');
create function public.is_chat_participant(room_id uuid,person_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select from public.chat_participants where chat_id=room_id and profile_id=person_id) $$;
alter table chat_participants enable row level security;
grant select on chat_participants to authenticated;
create policy participants on chat_participants for select to authenticated using(public.is_chat_participant(chat_id,auth.uid()));
\ir ../supabase/migrations/20261207000000_chat_archives.sql
set role authenticated;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
insert into chat_archives(profile_id,chat_id) values(auth.uid(),'10000000-0000-0000-0000-000000000001') on conflict do nothing;
insert into chat_archives(profile_id,chat_id) values(auth.uid(),'10000000-0000-0000-0000-000000000001') on conflict do nothing;
do $$ begin
 if (select count(*) from chat_archives)<>1 then raise exception 'archive missing or duplicate'; end if;
 begin insert into chat_archives(profile_id,chat_id) values(auth.uid(),'10000000-0000-0000-0000-000000000002'); raise exception 'outsider room accepted'; exception when insufficient_privilege then null; end;
 begin insert into chat_archives(profile_id,chat_id) values('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001'); raise exception 'spoofed owner accepted'; exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
do $$ begin
 if exists(select from chat_archives) then raise exception 'peer sees archive'; end if;
 delete from chat_archives; if found then raise exception 'peer unarchived another user'; end if;
end $$;
insert into chat_archives(profile_id,chat_id) values(auth.uid(),'10000000-0000-0000-0000-000000000001');
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
do $$ begin if exists(select from chat_archives) then raise exception 'outsider reads archives'; end if; end $$;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
delete from chat_archives where profile_id=auth.uid();
do $$ begin if exists(select from chat_archives) then raise exception 'unarchive failed'; end if; end $$;
set role anon;
do $$ begin begin perform * from chat_archives; raise exception 'anonymous reads archives'; exception when insufficient_privilege then null; end; end $$;
reset role;
do $$ begin if (select count(*) from chat_archives)<>1 or (select count(*) from chats)<>2 then raise exception 'unarchive removed peer archive or chat'; end if; end $$;
select 'PASS: own archive/unarchive, idempotency, peer isolation, membership, owner spoof and anonymous access' as result;
