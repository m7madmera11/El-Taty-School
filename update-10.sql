-- =====================================================================
-- update-10.sql — تقوية الأمان والأداء (بعد مراجعة ECC)
-- كله إضافي وآمن للتشغيل أكتر من مرة. مفيش DROP لجداول ولا حذف بيانات.
-- اللي بيغيّر سلوك قديم (قفل سياسات / إخفاء أعمدة) مش هنا — اتأجل لحد ما تجرّب.
-- =====================================================================

-- 1) فحص محتوى صور العمل: الطالب ما يقدرش يحط مسار صورة حد تاني ولا رابط خارجي
create or replace function public.works_images_ok(j jsonb, uid uuid) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(bool_and(
    e ~ ('^private:submissions/' || uid::text || '/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$')
    or e ~ ('^https://vtcmpupevkbqmauflyoi\.supabase\.co/storage/v1/object/public/media/submissions/' || uid::text || '/[A-Za-z0-9._%-]+$')
  ), true)
  from jsonb_array_elements_text(j) as e
$$;

drop policy if exists "works submit" on public.works;
create policy "works submit" on public.works for insert to authenticated
  with check (
    submitter_id = (select auth.uid()) and status = 'pending' and public.can_interact()
    and public.works_images_ok(images, (select auth.uid()))
    and (image_url is null or image_url = ''
         or image_url ~ ('^https://vtcmpupevkbqmauflyoi\.supabase\.co/storage/v1/object/public/media/submissions/' || (select auth.uid())::text || '/[A-Za-z0-9._%-]+$'))
    and char_length(title) <= 120 and char_length(student_name) <= 80 and char_length(grade) <= 60
    and char_length(school_year) <= 20 and char_length(description) <= 2000
  );

-- حد لإرسال الأعمال: ٥ أعمال في اليوم لكل طالب (الإدارة مستثناة)
create or replace function public.works_submit_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if public.is_editor() then return new; end if;
  select count(*) into n from public.works where submitter_id = new.submitter_id and created_at > now() - interval '1 day';
  if n >= 5 then raise exception 'وصلت للحد اليومي لإرسال الأعمال (٥ أعمال)'; end if;
  return new;
end $$;
drop trigger if exists works_submit_limit on public.works;
create trigger works_submit_limit before insert on public.works for each row execute function public.works_submit_limit();

-- 2) المكان الخاص للصور: حجم ونوع، وحد ٣٠ ملف للطالب
update storage.buckets set file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'] where id = 'works-private';
drop policy if exists "wp upload own" on storage.objects;
create policy "wp upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'works-private' and (storage.foldername(name))[1] = 'submissions'
              and (storage.foldername(name))[2] = (select auth.uid())::text
              and lower(name) ~ '\.(jpe?g|png|webp)$' and public.can_interact()
              and (select count(*) from storage.objects o
                   where o.bucket_id = 'works-private' and (storage.foldername(o.name))[2] = (select auth.uid())::text) < 30);

-- 3) رسائل التواصل: الزائر يكتب الأعمدة الأربعة بس (مفيش تزوير created_at / is_read)
revoke insert on public.contact_messages from anon, authenticated;
grant insert (name, contact, message, kind) on public.contact_messages to anon, authenticated;
create index if not exists contact_messages_ip_idx on public.contact_messages (ip_hash, created_at desc);

-- حد الرسائل: نعتمد على ترويسة Cloudflare (مش بتتزوّر) وبعدها آخر عنوان في x-forwarded-for
create or replace function public.contact_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare h json; ip text; n int;
begin
  if coalesce(length(new.message), 0) > 3000 or coalesce(length(new.name), 0) > 120 or coalesce(length(new.contact), 0) > 200 then
    raise exception 'الرسالة طويلة جداً';
  end if;
  begin
    h := current_setting('request.headers', true)::json;
    ip := nullif(trim(coalesce(h ->> 'cf-connecting-ip', '')), '');
    if ip is null then
      ip := nullif(trim((regexp_split_to_array(coalesce(h ->> 'x-forwarded-for', ''), '\s*,\s*'))[array_length(regexp_split_to_array(coalesce(h ->> 'x-forwarded-for', ''), '\s*,\s*'), 1)]), '');
    end if;
  exception when others then ip := null; end;
  new.ip_hash := case when ip is null then null else encode(sha256(convert_to(ip || ':tanty-contact', 'utf8')), 'hex') end;
  if new.ip_hash is not null then
    select count(*) into n from public.contact_messages where ip_hash = new.ip_hash and created_at > now() - interval '10 minutes';
    if n >= 5 then raise exception 'رسائل كتير في وقت قصير، حاول بعد شوية'; end if;
  end if;
  select count(*) into n from public.contact_messages where created_at > now() - interval '1 hour';
  if n >= 60 then raise exception 'الموقع مستقبل رسائل كتير دلوقتي، حاول بعد شوية'; end if;
  return new;
end $$;

-- 4) الإعجاب على الأعمال المنشورة بس
drop policy if exists "likes insert" on public.work_likes;
create policy "likes insert" on public.work_likes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_interact()
              and exists (select 1 from public.works w where w.id = work_id and w.status = 'published'));

-- 5) التعليقات: الكاتب يعدّل النص بس، مش بيقدر ينقل التعليق لبوست تاني أو يغيّر تاريخه
create or replace function public.lock_comment_fields() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_editor() then return new; end if;
  if new.post_id is distinct from old.post_id or new.parent_id is distinct from old.parent_id
     or new.user_id is distinct from old.user_id or new.created_at is distinct from old.created_at then
    raise exception 'مش مسموح تغيّر مكان التعليق';
  end if;
  return new;
end $$;
drop trigger if exists lock_comment_fields on public.comments;
create trigger lock_comment_fields before update on public.comments for each row execute function public.lock_comment_fields();

-- 6) فهارس للأعمدة المستخدمة في الصلاحيات والعلاقات
create index if not exists works_submitter_idx        on public.works (submitter_id);
create index if not exists comments_user_idx          on public.comments (user_id);
create index if not exists reactions_user_idx         on public.reactions (user_id);
create index if not exists comment_reactions_user_idx on public.comment_reactions (user_id);
create index if not exists work_likes_user_idx        on public.work_likes (user_id);
create index if not exists reports_user_idx           on public.reports (user_id);
create index if not exists teachers_subject_idx       on public.teachers (subject_id);
create index if not exists teacher_files_teacher_idx  on public.teacher_files (teacher_id);
create index if not exists honor_talent_idx           on public.honor_students (talent_id);
create index if not exists announcements_post_idx     on public.announcements (post_id);

-- =====================================================================
-- تراجع:
--   drop trigger if exists works_submit_limit on public.works; drop function if exists public.works_submit_limit();
--   drop trigger if exists lock_comment_fields on public.comments; drop function if exists public.lock_comment_fields();
--   grant insert on public.contact_messages to anon, authenticated;
--   (وسياسات "works submit" / "likes insert" / "wp upload own" ترجع لنصها في update-6 و update-9)
-- =====================================================================
