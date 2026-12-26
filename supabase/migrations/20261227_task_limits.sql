-- AlBiDu AI: yönetici limitsiz görev, diğer hesaplar en fazla 3 aktif görev.
-- Eşzamanlı isteklerde de limit aşılmasını PostgreSQL transaction lock ile engeller.

create table if not exists public.albidu_task_admin_emails (
  email text primary key,
  created_at timestamptz not null default now(),
  constraint albidu_task_admin_emails_lowercase check (email = lower(btrim(email)))
);

insert into public.albidu_task_admin_emails (email)
values ('aslanoglu83@gmail.com')
on conflict (email) do nothing;

alter table public.albidu_task_admin_emails enable row level security;
revoke all on public.albidu_task_admin_emails from anon, authenticated;
grant all on public.albidu_task_admin_emails to service_role;

create or replace function public.albidu_enforce_active_task_limit()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $albidu$
declare
  active_count integer;
  is_admin boolean := false;
begin
  if new.status <> 'active' then
    return new;
  end if;

  -- Aynı kullanıcı için eşzamanlı INSERT/UPDATE işlemlerini sıraya al.
  perform pg_advisory_xact_lock(
    hashtextextended(new.user_id::text, 0)
  );

  select exists (
    select 1
    from public.albidu_task_admin_emails a
    join auth.users u
      on lower(u.email) = a.email
    where u.id = new.user_id
  )
  into is_admin;

  if is_admin then
    return new;
  end if;

  select count(*)
  into active_count
  from public.user_tasks t
  where t.user_id = new.user_id
    and t.status = 'active'
    and (tg_op = 'INSERT' or t.id <> new.id);

  if active_count >= 3 then
    raise exception using
      errcode = 'P0001',
      message = 'TASK_LIMIT_REACHED',
      detail = 'A user may have at most three active tasks.';
  end if;

  return new;
end;
$albidu$;

drop trigger if exists albidu_active_task_limit on public.user_tasks;
create trigger albidu_active_task_limit
before insert or update of user_id, status
on public.user_tasks
for each row
execute function public.albidu_enforce_active_task_limit();

revoke all on function public.albidu_enforce_active_task_limit() from public, anon, authenticated;
grant execute on function public.albidu_enforce_active_task_limit() to service_role;

-- Kontrol: yönetici kaydı mevcut olmalı.
select email
from public.albidu_task_admin_emails
where email = 'aslanoglu83@gmail.com';
