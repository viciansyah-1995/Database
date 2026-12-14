\set ON_ERROR_STOP on
-- Run only against a disposable local PostgreSQL database.
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
grant usage on schema auth to authenticated, anon;
create table public.profiles(id uuid primary key);
create table public.chats(id uuid primary key,type text);
create table public.chat_participants(chat_id uuid references chats,profile_id uuid references profiles,primary key(chat_id,profile_id));
insert into profiles values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
insert into chats values ('10000000-0000-0000-0000-000000000001','direct'),('10000000-0000-0000-0000-000000000002','direct');
insert into chat_participants values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002'),('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003');
\ir ../supabase/migrations/20261213000000_monthly_finances.sql
set role authenticated;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
insert into monthly_budgets(chat_id,month,name) values('10000000-0000-0000-0000-000000000001','2026-12-01','Rencana kita');
do $$ declare b uuid; s jsonb; begin
 select id into b from monthly_budgets;
 s:=monthly_budget_snapshot(b,0);
 if s->>'income'<>'0' or s->>'expense'<>'0' or jsonb_array_length(s->'entries')<>0 then raise exception 'empty totals failed'; end if;
 begin insert into monthly_budgets(chat_id,month,name) values('10000000-0000-0000-0000-000000000001','2026-12-01','Duplicate'); raise exception 'duplicate accepted'; exception when unique_violation then null; end;
 begin insert into monthly_budgets(chat_id,month,name) values('10000000-0000-0000-0000-000000000001','2026-12-02','Bad date'); raise exception 'bad month accepted'; exception when check_violation then null; end;
 insert into budget_entries(budget_id,kind,title,category,amount) values(b,'income','Gaji','Gaji',5000000),(b,'expense','Belanja','Belanja',1500000);
 begin insert into budget_entries(budget_id,kind,title,category,amount) values(b,'income','Bad kind category','Belanja',1); raise exception 'bad category accepted'; exception when check_violation then null; end;
 begin insert into budget_entries(budget_id,kind,title,category,amount) values(b,'expense','Negative','Belanja',-1); raise exception 'negative accepted'; exception when check_violation then null; end;
 begin update budget_entries set budget_id=gen_random_uuid(); raise exception 'budget transfer allowed'; exception when insufficient_privilege then null; end;
 begin update budget_entries set created_by='00000000-0000-0000-0000-000000000002'; raise exception 'owner spoof allowed'; exception when insufficient_privilege then null; end;
 begin update budget_entries set revision=9; raise exception 'revision spoof allowed'; exception when insufficient_privilege then null; end;
 begin insert into budget_entries(budget_id,kind,title,category,amount,created_by) values(b,'income','Spoof','Gaji',1,'00000000-0000-0000-0000-000000000002'); raise exception 'insert owner spoof allowed'; exception when insufficient_privilege then null; end;
end $$;
-- The peer reads the same plan and can edit/remove the first participant's entries.
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
do $$ declare b uuid; s jsonb; begin
 select id into b from monthly_budgets;
 if b is null then raise exception 'peer cannot see plan'; end if;
 update budget_entries set amount=2000000 where title='Belanja' and revision=1;
 if not found then raise exception 'peer cannot edit'; end if;
 update budget_entries set amount=1 where title='Belanja' and revision=1;
 if found then raise exception 'stale edit overwrote latest version'; end if;
 delete from budget_entries where title='Belanja' and revision=1;
 if found then raise exception 'stale delete removed latest version'; end if;
 if not exists(select from budget_entries where title='Belanja' and revision=2 and updated_by=auth.uid() and created_by<>'00000000-0000-0000-0000-000000000002') then raise exception 'revision/audit incorrect'; end if;
 s:=monthly_budget_snapshot(b,0);
 if s->>'income'<>'5000000' or s->>'expense'<>'2000000' or (s->>'entry_count')::int<>2 then raise exception 'collaborative totals incorrect'; end if;
 -- Pagination must not affect the aggregate. Whole-rupiah totals are exact strings.
 insert into budget_entries(budget_id,kind,title,category,amount) select b,'expense','Pos '||n,'Lainnya',1 from generate_series(1,55) n;
 s:=monthly_budget_snapshot(b,0);
 if jsonb_array_length(s->'entries')<>50 or s->>'expense'<>'2000055' then raise exception 'first page or aggregate failed'; end if;
 s:=monthly_budget_snapshot(b,1);
 if jsonb_array_length(s->'entries')<>7 or s->>'expense'<>'2000055' then raise exception 'last page aggregate failed'; end if;
 delete from budget_entries where title='Belanja' and revision=2;
 if not found then raise exception 'peer cannot delete'; end if;
end $$;
-- Outsiders cannot see rows, snapshot, or write into another room.
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
do $$ begin
 if exists(select from monthly_budgets) or exists(select from budget_entries) then raise exception 'outsider sees financial data'; end if;
 if monthly_budget_snapshot('99999999-0000-0000-0000-000000000001',0) is not null then raise exception 'nonexistent plan leaked'; end if;
 begin insert into monthly_budgets(chat_id,month,name) values('10000000-0000-0000-0000-000000000001','2027-01-01','Outsider'); raise exception 'outsider create allowed'; exception when insufficient_privilege then null; end;
 begin insert into monthly_budgets(chat_id,month,name) values('10000000-0000-0000-0000-000000000002','2026-12-01','Solo'); raise exception 'solo room allowed'; exception when insufficient_privilege then null; end;
end $$;
-- Use a saved legitimate ID to prove snapshot/read/write isolation.
reset role;
select id as finance_budget_id from monthly_budgets limit 1 \gset
set role authenticated;
do $$ begin if public.can_plan_room_finances('10000000-0000-0000-0000-000000000001') then raise exception 'outsider helper allowed'; end if; end $$;
select set_config('test.finance_budget_id', :'finance_budget_id', false);
do $$ begin
 if monthly_budget_snapshot(current_setting('test.finance_budget_id')::uuid,0) is not null then raise exception 'outsider snapshot leaked'; end if;
 begin insert into budget_entries(budget_id,kind,title,category,amount) values(current_setting('test.finance_budget_id')::uuid,'expense','Outsider write','Belanja',1); raise exception 'outsider writes another plan'; exception when insufficient_privilege then null; end;
 update budget_entries set amount=1 where budget_id=current_setting('test.finance_budget_id')::uuid; if found then raise exception 'outsider update allowed'; end if;
 delete from budget_entries where budget_id=current_setting('test.finance_budget_id')::uuid; if found then raise exception 'outsider delete allowed'; end if;
end $$;
\set ON_ERROR_STOP on
insert into budget_entries(budget_id,kind,title,category,amount) select id,'expense','Should not insert','Belanja',1 from monthly_budgets;
set role anon;
do $$ begin
 begin perform * from monthly_budgets; raise exception 'anonymous reads plans'; exception when insufficient_privilege then null; end;
 begin perform public.monthly_budget_snapshot(gen_random_uuid(),0); raise exception 'anonymous snapshot'; exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Exact large totals, beyond JS Number precision, still travel as decimal strings.
insert into budget_entries(budget_id,kind,title,category,amount,created_by,updated_by)
select :'finance_budget_id','income','Precision '||n,'Lainnya',999999999999,'00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001' from generate_series(1,10000) n;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
do $$ declare b uuid; s jsonb; begin
 select id into b from monthly_budgets; s:=monthly_budget_snapshot(b,0);
 if s->>'income'<>'10000000004990000' then raise exception 'large aggregate precision lost: %',s->>'income'; end if;
end $$;
reset role;
select 'PASS: room isolation, collaborative CRUD, validation, conflict guards, audit identity, pagination and exact totals' as result;
