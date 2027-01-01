-- =====================================================================
-- update-9.sql — تعدد صور الأعمال + تخزين خاص للأعمال غير المنشورة
--                + عدّاد إعجابات دقيق + حد لرسائل التواصل
-- آمن للتشغيل أكتر من مرة. مفيش DROP لجداول ولا حذف بيانات.
-- شغّله من Supabase → SQL Editor (مرة واحدة).
-- =====================================================================

-- 1) تعدد الصور (مصفوفة روابط؛ image_url بيفضل الغلاف للتوافق)
alter table public.works add column if not exists images jsonb not null default '[]'::jsonb;
alter table public.works drop constraint if exists works_images_check;
alter table public.works add constraint works_images_check
  check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 10);
-- الأعمال القديمة: نحط صورتها الوحيدة في المصفوفة
update public.works set images = jsonb_build_array(image_url)
  where images = '[]'::jsonb and image_url is not null and image_url <> '';

-- 2) bucket خاص لصور الأعمال المرسلة (مش بيتعرض للجمهور)
insert into storage.buckets (id, name, public) values ('works-private', 'works-private', false)
  on conflict (id) do update set public = false;

drop policy if exists "wp upload own" on storage.objects;
drop policy if exists "wp read own or editor" on storage.objects;
drop policy if exists "wp delete own or editor" on storage.objects;
create policy "wp upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'works-private' and (storage.foldername(name))[1] = 'submissions'
              and (storage.foldername(name))[2] = auth.uid()::text
              and lower(name) ~ '\.(jpe?g|png|webp)$' and public.can_interact());
create policy "wp read own or editor" on storage.objects for select to authenticated
  using (bucket_id = 'works-private' and (public.is_editor() or (storage.foldername(name))[2] = auth.uid()::text));
create policy "wp delete own or editor" on storage.objects for delete to authenticated
  using (bucket_id = 'works-private' and (public.is_editor() or (storage.foldername(name))[2] = auth.uid()::text));

-- 3) عدّاد الإعجابات من الداتابيز (من غير حد 1000 صف)
create or replace function public.work_like_counts()
returns table (work_id uuid, likes bigint)
language sql stable security invoker as $$
  select l.work_id, count(*) from public.work_likes l group by l.work_id
$$;
grant execute on function public.work_like_counts() to anon, authenticated;

-- 4) حد لرسائل التواصل (ضد الإغراق): ٥ رسائل/١٠ دقايق لكل عنوان IP (مخزّن مُشفّر)، و ٦٠/ساعة إجمالاً
alter table public.contact_messages add column if not exists ip_hash text;
create or replace function public.contact_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare ip text; n int;
begin
  if coalesce(length(new.message), 0) > 3000 or coalesce(length(new.name), 0) > 120 or coalesce(length(new.contact), 0) > 200 then
    raise exception 'الرسالة طويلة جداً';
  end if;
  begin
    ip := split_part(coalesce((current_setting('request.headers', true))::json ->> 'x-forwarded-for', ''), ',', 1);
  exception when others then ip := ''; end;
  new.ip_hash := case when ip = '' then null else md5(ip || 'tanty-salt') end;
  if new.ip_hash is not null then
    select count(*) into n from public.contact_messages where ip_hash = new.ip_hash and created_at > now() - interval '10 minutes';
    if n >= 5 then raise exception 'رسائل كتير في وقت قصير، حاول بعد شوية'; end if;
  end if;
  select count(*) into n from public.contact_messages where created_at > now() - interval '1 hour';
  if n >= 60 then raise exception 'الموقع مستقبل رسائل كتير دلوقتي، حاول بعد شوية'; end if;
  return new;
end $$;
drop trigger if exists contact_rate_limit on public.contact_messages;
create trigger contact_rate_limit before insert on public.contact_messages
  for each row execute function public.contact_rate_limit();

-- =====================================================================
-- (اختياري — بعد رفع الكود الجديد وتجربته) قفل الرفع القديم للصور العامة:
--   drop policy if exists "media submissions upload" on storage.objects;
--
-- تراجع (لو احتجت):
--   drop trigger if exists contact_rate_limit on public.contact_messages;
--   drop function if exists public.contact_rate_limit();
--   drop function if exists public.work_like_counts();
--   drop policy if exists "wp upload own" on storage.objects;  (وباقي سياسات wp)
--   alter table public.works drop constraint if exists works_images_check;
-- =====================================================================
