-- AlBiDu AI task-limit integration check.
-- Run only AFTER 20261227_active_task_limit.sql has been applied.
-- Requires one non-admin test account with zero existing active tasks.
-- Creates temporary task rows and deletes them before returning.

do $test$
declare
  v_admin_id uuid;
  v_regular_id uuid;
  v_title_prefix text := 'ALBIDU_LIMIT_TEST_' || replace(gen_random_uuid()::text, '-', '') || '_';
  v_blocked boolean := false;
  v_i integer;
begin
  select id into v_admin_id
  from auth.users
  where lower(coalesce(raw_app_meta_data->>'role', '')) = 'admin'
  limit 1;

  if v_admin_id is null then
    raise exception 'TEST_SETUP_ERROR: app_metadata.role=admin olan yönetici auth.users içinde bulunamadı.';
  end if;

  -- Yönetici hesabı için üçten fazla aktif görev oluşturulabilmeli.
  for v_i in 1..4 loop
    insert into public.user_tasks (user_id, kind, title, status)
    values (v_admin_id, 'task', v_title_prefix || 'ADMIN_' || v_i, 'active');
  end loop;

  -- Testin mevcut kullanıcı görevlerini etkilememesi için aktif görevi olmayan
  -- bir standart hesap seçilir. Böyle bir hesap yoksa test PASS vermez.
  select u.id into v_regular_id
  from auth.users u
  where lower(coalesce(u.raw_app_meta_data->>'role', '')) <> 'admin'
    and not exists (
      select 1
      from public.user_tasks t
      where t.user_id = u.id
        and t.status = 'active'
    )
  order by u.created_at
  limit 1;

  if v_regular_id is null then
    raise exception 'TEST_SETUP_ERROR: Sıfır aktif görevi olan standart test hesabı bulunamadı.';
  end if;

  -- Standart kullanıcı için ilk üç aktif görev kabul edilmeli.
  for v_i in 1..3 loop
    insert into public.user_tasks (user_id, kind, title, status)
    values (v_regular_id, 'task', v_title_prefix || 'USER_' || v_i, 'active');
  end loop;

  -- Dördüncü aktif görev TASK_LIMIT_REACHED ile reddedilmeli.
  begin
    insert into public.user_tasks (user_id, kind, title, status)
    values (v_regular_id, 'task', v_title_prefix || 'USER_4_BLOCKED', 'active');
  exception
    when sqlstate 'P0001' then
      if sqlerrm = 'TASK_LIMIT_REACHED' then
        v_blocked := true;
      else
        raise;
      end if;
  end;

  if not v_blocked then
    raise exception 'TEST_FAILED: Standart kullanıcı için dördüncü aktif görev engellenmedi.';
  end if;

  -- Tamamlama bir görev hakkı açmalı.
  update public.user_tasks
  set status = 'completed', completed_at = now()
  where user_id = v_regular_id
    and title = v_title_prefix || 'USER_1';

  insert into public.user_tasks (user_id, kind, title, status)
  values (v_regular_id, 'task', v_title_prefix || 'USER_4_AFTER_COMPLETE', 'active');

  -- İptal de bir görev hakkı açmalı.
  update public.user_tasks
  set status = 'cancelled'
  where user_id = v_regular_id
    and title = v_title_prefix || 'USER_2';

  insert into public.user_tasks (user_id, kind, title, status)
  values (v_regular_id, 'task', v_title_prefix || 'USER_5_AFTER_CANCEL', 'active');

  -- Teste ait kayıtları temizle.
  delete from public.user_tasks
  where left(title, length(v_title_prefix)) = v_title_prefix;

  raise notice 'PASS: Yönetici 4 aktif görev oluşturabildi; standart kullanıcıda 4. görev engellendi; tamamlama ve iptal yeni hak açtı.';

exception
  when others then
    delete from public.user_tasks
    where left(title, length(v_title_prefix)) = v_title_prefix;
    raise;
end;
$test$;
