begin;

-- Independent from playlists: only the two members of a direct room may plan together.
create function public.can_plan_room_finances(room_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and exists (select 1 from public.chats where id = room_id and type = 'direct')
    and exists (select 1 from public.chat_participants where chat_id = room_id and profile_id = auth.uid())
    and (select count(*) from public.chat_participants where chat_id = room_id) = 2;
$$;
revoke all on function public.can_plan_room_finances(uuid) from public, anon;
grant execute on function public.can_plan_room_finances(uuid) to authenticated;

create table public.monthly_budgets (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  month date not null check (extract(day from month) = 1 and month between date '2000-01-01' and date '2100-12-01'),
  name text not null check (length(trim(name)) between 1 and 80),
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  unique(chat_id, month)
);
create index monthly_budgets_recent_idx on public.monthly_budgets(month desc, id desc);

create table public.budget_entries (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.monthly_budgets(id) on delete cascade,
  kind text not null check (kind in ('income', 'expense')),
  title text not null check (length(trim(title)) between 1 and 120),
  category text not null check (category in ('Gaji', 'Usaha', 'Bonus', 'Lainnya', 'Belanja', 'Tagihan', 'Transport', 'Makan', 'Tabungan', 'Hiburan')),
  constraint budget_entry_category_kind check ((kind = 'income' and category in ('Gaji', 'Usaha', 'Bonus', 'Lainnya')) or (kind = 'expense' and category in ('Belanja', 'Tagihan', 'Transport', 'Makan', 'Tabungan', 'Hiburan', 'Lainnya'))),
  amount bigint not null check (amount between 1 and 999999999999),
  notes text not null default '' check (length(notes) <= 500),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision integer not null default 1
);
create index budget_entries_page_idx on public.budget_entries(budget_id, created_at desc, id desc);

create function public.stamp_budget_entry() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  new.updated_by := auth.uid();
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke all on function public.stamp_budget_entry() from public, anon, authenticated;
create trigger stamp_budget_entry before update on public.budget_entries
for each row execute function public.stamp_budget_entry();

alter table public.monthly_budgets enable row level security;
alter table public.budget_entries enable row level security;
revoke all on public.monthly_budgets, public.budget_entries from anon, authenticated;
grant select on public.monthly_budgets, public.budget_entries to authenticated;
grant insert(chat_id, month, name) on public.monthly_budgets to authenticated;
grant insert(id, budget_id, kind, title, category, amount, notes) on public.budget_entries to authenticated;
grant update(kind, title, category, amount, notes) on public.budget_entries to authenticated;
grant delete on public.budget_entries to authenticated;

create policy monthly_budgets_read on public.monthly_budgets for select to authenticated
using(public.can_plan_room_finances(chat_id));
create policy monthly_budgets_create on public.monthly_budgets for insert to authenticated
with check(created_by = (select auth.uid()) and public.can_plan_room_finances(chat_id));
create policy budget_entries_read on public.budget_entries for select to authenticated
using(exists(select 1 from public.monthly_budgets b where b.id = budget_id));
create policy budget_entries_add on public.budget_entries for insert to authenticated
with check(created_by = (select auth.uid()) and updated_by = (select auth.uid()) and revision = 1
  and exists(select 1 from public.monthly_budgets b where b.id = budget_id));
create policy budget_entries_edit on public.budget_entries for update to authenticated
using(exists(select 1 from public.monthly_budgets b where b.id = budget_id))
with check(exists(select 1 from public.monthly_budgets b where b.id = budget_id));
create policy budget_entries_remove on public.budget_entries for delete to authenticated
using(exists(select 1 from public.monthly_budgets b where b.id = budget_id));

-- One MVCC snapshot: totals always cover every item, even with a paginated list.
-- Decimal text preserves exact totals beyond JavaScript's safe integer range.
create function public.monthly_budget_snapshot(p_budget_id uuid, p_page integer default 0)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with visible_budget as (
    select * from public.monthly_budgets where id = p_budget_id
  ), visible_entries as (
    select e.* from public.budget_entries e join visible_budget b on b.id = e.budget_id
  ), totals as (
    select coalesce(sum(amount) filter(where kind = 'income'), 0)::text as income,
      coalesce(sum(amount) filter(where kind = 'expense'), 0)::text as expense,
      count(*) as entry_count from visible_entries
  ), page as (
    select * from visible_entries order by created_at desc, id desc
    limit 50 offset (greatest(0, least(p_page, 1000000))::bigint * 50)
  )
  select jsonb_build_object('budget', to_jsonb(b), 'income', t.income, 'expense', t.expense,
    'entry_count', t.entry_count, 'entries', coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc, p.id desc) from page p), '[]'::jsonb))
  from visible_budget b cross join totals t;
$$;
revoke all on function public.monthly_budget_snapshot(uuid, integer) from public, anon;
grant execute on function public.monthly_budget_snapshot(uuid, integer) to authenticated;
commit;
