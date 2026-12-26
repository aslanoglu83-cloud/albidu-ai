-- AlBiDu AI: kalici gorev, hatirlatma ve uygulama ici bildirim sistemi
-- Mevcut tablolara dokunmadan yeni tablolar ve guvenli RLS politikalarini ekler.

create table if not exists public.user_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'task' check (kind in ('task','reminder')),
  title text not null check (char_length(trim(title)) between 1 and 180),
  details text not null default '',
  due_at timestamptz,
  remind_at timestamptz,
  next_fire_at timestamptz,
  timezone text not null default 'Europe/Istanbul',
  recurrence text not null default 'none' check (recurrence in ('none','yearly','monthly','weekly','daily')),
  lead_days integer not null default 0 check (lead_days between 0 and 365),
  status text not null default 'active' check (status in ('active','completed','cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_tasks_schedule_check check (
    kind = 'task' or due_at is not null
  ),
  constraint user_tasks_fire_check check (
    (kind = 'reminder' and next_fire_at is not null) or
    (kind = 'task')
  )
);

create index if not exists user_tasks_user_status_idx
  on public.user_tasks (user_id, status, next_fire_at);

create index if not exists user_tasks_due_idx
  on public.user_tasks (next_fire_at)
  where status = 'active' and next_fire_at is not null;

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references public.user_tasks(id) on delete set null,
  title text not null,
  body text not null default '',
  scheduled_for timestamptz not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (task_id, scheduled_for)
);

create index if not exists user_notifications_user_unread_idx
  on public.user_notifications (user_id, created_at desc)
  where read_at is null;

alter table public.user_tasks enable row level security;
alter table public.user_notifications enable row level security;

drop policy if exists "user_tasks_select_own" on public.user_tasks;
create policy "user_tasks_select_own" on public.user_tasks
for select to authenticated using (user_id = auth.uid());

drop policy if exists "user_tasks_insert_own" on public.user_tasks;
create policy "user_tasks_insert_own" on public.user_tasks
for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "user_tasks_update_own" on public.user_tasks;
create policy "user_tasks_update_own" on public.user_tasks
for update to authenticated using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "user_tasks_delete_own" on public.user_tasks;
create policy "user_tasks_delete_own" on public.user_tasks
for delete to authenticated using (user_id = auth.uid());

drop policy if exists "user_notifications_select_own" on public.user_notifications;
create policy "user_notifications_select_own" on public.user_notifications
for select to authenticated using (user_id = auth.uid());

drop policy if exists "user_notifications_update_own" on public.user_notifications;
create policy "user_notifications_update_own" on public.user_notifications
for update to authenticated using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "user_notifications_no_client_insert" on public.user_notifications;
create policy "user_notifications_no_client_insert" on public.user_notifications
for insert to authenticated with check (false);

drop policy if exists "user_notifications_no_client_delete" on public.user_notifications;
create policy "user_notifications_no_client_delete" on public.user_notifications
for delete to authenticated using (false);

create or replace function public.albidu_process_due_tasks()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $albidu$
declare
  task_record record;
  inserted_count integer := 0;
  next_local timestamp without time zone;
  next_event timestamptz;
  next_fire timestamptz;
begin
  for task_record in
    select *
    from public.user_tasks
    where status = 'active'
      and kind = 'reminder'
      and next_fire_at is not null
      and next_fire_at <= now()
    order by next_fire_at
    limit 200
    for update skip locked
  loop
    insert into public.user_notifications (
      user_id, task_id, title, body, scheduled_for
    )
    values (
      task_record.user_id,
      task_record.id,
      task_record.title,
      coalesce(nullif(task_record.details, ''), 'Hatırlatma zamanı geldi.'),
      task_record.next_fire_at
    )
    on conflict (task_id, scheduled_for) do nothing;

    if found then
      inserted_count := inserted_count + 1;
    end if;

    if task_record.recurrence = 'yearly' then
      next_local := (task_record.due_at at time zone task_record.timezone) + interval '1 year';
      next_event := next_local at time zone task_record.timezone;
      next_local := next_local - make_interval(days => task_record.lead_days);
      next_fire := next_local at time zone task_record.timezone;

      update public.user_tasks
      set due_at = next_event,
          remind_at = next_fire,
          next_fire_at = next_fire,
          updated_at = now()
      where id = task_record.id;
    elsif task_record.recurrence = 'monthly' then
      next_local := (task_record.due_at at time zone task_record.timezone) + interval '1 month';
      next_event := next_local at time zone task_record.timezone;
      next_local := next_local - make_interval(days => task_record.lead_days);
      next_fire := next_local at time zone task_record.timezone;

      update public.user_tasks
      set due_at = next_event,
          remind_at = next_fire,
          next_fire_at = next_fire,
          updated_at = now()
      where id = task_record.id;
    elsif task_record.recurrence = 'weekly' then
      -- Yerel takvimde 7 gün ilerle; UTC'ye sabit 168 saat eklemek DST geçişinde
      -- hatırlatma saatini bir saat kaydırabilir.
      next_local := (task_record.next_fire_at at time zone task_record.timezone) + interval '7 days';
      next_fire := next_local at time zone task_record.timezone;
      next_local := (task_record.due_at at time zone task_record.timezone) + interval '7 days';
      next_event := next_local at time zone task_record.timezone;

      update public.user_tasks
      set due_at = next_event,
          remind_at = next_fire,
          next_fire_at = next_fire,
          updated_at = now()
      where id = task_record.id;
    elsif task_record.recurrence = 'daily' then
      -- Günlük tekrarlar da kullanıcının yerel saatini korumalıdır.
      next_local := (task_record.next_fire_at at time zone task_record.timezone) + interval '1 day';
      next_fire := next_local at time zone task_record.timezone;
      next_local := (task_record.due_at at time zone task_record.timezone) + interval '1 day';
      next_event := next_local at time zone task_record.timezone;

      update public.user_tasks
      set due_at = next_event,
          remind_at = next_fire,
          next_fire_at = next_fire,
          updated_at = now()
      where id = task_record.id;
    else
      update public.user_tasks
      set status = 'completed',
          completed_at = now(),
          updated_at = now()
      where id = task_record.id;
    end if;
  end loop;

  return inserted_count;
end;
$albidu$;

revoke all on function public.albidu_process_due_tasks() from public, anon, authenticated;
grant execute on function public.albidu_process_due_tasks() to service_role;

grant select, insert, update, delete on public.user_tasks to authenticated;
grant select, update on public.user_notifications to authenticated;
grant all on public.user_tasks, public.user_notifications to service_role;
