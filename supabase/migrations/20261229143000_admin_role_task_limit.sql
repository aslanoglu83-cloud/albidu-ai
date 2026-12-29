-- Upgrade already-deployed task-limit trigger to trust server-managed Supabase app_metadata.
-- This migration removes the former hard-coded administrator email exception.
create or replace function public.albidu_enforce_active_task_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $albidu$
declare
  account_role text;
  active_count integer;
begin
  if new.status <> 'active' then
    return new;
  end if;

  -- Aynı kullanıcı için eşzamanlı görev eklemelerini sıraya al.
  perform pg_advisory_xact_lock(
    hashtextextended(new.user_id::text, 0)
  );

  select lower(coalesce(u.raw_app_meta_data->>'role', ''))
    into account_role
  from auth.users as u
  where u.id = new.user_id;

  -- Yönetici hesabı için aktif görev sınırı yoktur.
  if account_role = 'admin' then
    return new;
  end if;

  select count(*)::integer
    into active_count
  from public.user_tasks as t
  where t.user_id = new.user_id
    and t.status = 'active'
    and t.id <> new.id;

  if active_count >= 3 then
    raise exception using
      errcode = 'P0001',
      message = 'TASK_LIMIT_REACHED',
      detail = 'Bu hesap aynı anda en fazla 3 aktif görev oluşturabilir.',
      hint = 'Mevcut görevlerden birini tamamlayın veya iptal edin.';
  end if;

  return new;
end;
$albidu$;
