-- AlBiDu AI: yönetici limitsiz, diğer hesaplar en fazla 3 aktif görev
-- Eşzamanlı INSERT isteklerinde de limitin aşılmasını PostgreSQL kilidiyle engeller.
-- Bu migration mevcut görev/bildirim tablolarını silmez veya yeniden oluşturmaz.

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

drop trigger if exists user_tasks_active_limit_guard
  on public.user_tasks;

create trigger user_tasks_active_limit_guard
before insert or update of user_id, status
on public.user_tasks
for each row
execute function public.albidu_enforce_active_task_limit();

revoke all on function public.albidu_enforce_active_task_limit()
  from public, anon, authenticated;

-- Trigger fonksiyonu tablo işlemi sırasında PostgreSQL tarafından çağrılır.
-- Uygulama istemcisine fonksiyonu doğrudan çalıştırma yetkisi verilmez.
