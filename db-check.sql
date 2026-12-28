-- فحص قاعدة البيانات (قراءة فقط — مش بيغيّر أي حاجة)
-- شغّله في Supabase SQL Editor، وابعتلي صورة النتيجة. الصفوف اللي فيها ❌ هي اللي ناقصة.
with
cols(t, c) as (values
  ('posts','category'),('contact_messages','kind'),('contact_messages','is_read'),
  ('announcements','post_id'),('announcements','popup'),
  ('honor_students','school_year'),('honor_students','achievement_type'),('honor_students','certificate_url'),('honor_students','consent'),
  ('works','category'),('works','school_year'),('works','show_name'),('works','status'),('works','submitter_id')),
tabs(t) as (values ('announcements'),('schedules'),('contact_messages'),('audit_log'),('work_likes'),('library_items'),('works'),('honor_students'),('posts'),('comments'),('profiles'),('certificates')),
funcs(f) as (values ('is_editor'),('is_admin'),('can_interact'),('log_change'),('limit_comments'),('limit_contact'),('guard_profile'),('verify_certificate')),
rls(t) as (values ('works'),('honor_students'),('posts'),('comments'),('profiles'),('contact_messages'),('audit_log'),('work_likes'),('library_items'),('announcements'),('schedules'),('certificates')),
res as (
  select 1 as o, 'جدول ' || t as chk, (to_regclass('public.' || t) is not null) as ok from tabs
  union all
  select 2, 'عمود ' || t || '.' || c, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t and column_name = c) from cols
  union all
  select 3, 'دالة ' || f, exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = f) from funcs
  union all
  select 4, 'حماية الصفوف (RLS) على ' || t, coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.' || t)), false) from rls
  union all
  select 5, 'أعمال الطلاب: مفيش سياسة قراءة للكل (read all)', not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'works' and policyname = 'read all')
  union all
  select 5, 'أعمال الطلاب: سياسة "works read" بتشترط status', exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'works' and policyname = 'works read' and qual like '%published%')
  union all
  select 5, 'أعمال الطلاب: سياسة إرسال الطلاب (works submit)', exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'works' and policyname = 'works submit')
  union all
  select 5, 'لوحة الشرف: السياسة بتحترم الموافقة (consent)', exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'honor_students' and policyname = 'honor read' and qual like '%consent%')
  union all
  select 5, 'لوحة الشرف: مفيش سياسة قراءة للكل (read all)', not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'honor_students' and policyname = 'read all')
  union all
  select 6, 'محفّز حدّ التعليقات على comments', exists (select 1 from pg_trigger where tgrelid = to_regclass('public.comments') and not tgisinternal and tgname like '%limit%')
  union all
  select 6, 'محفّز سجل العمليات على works', exists (select 1 from pg_trigger where tgrelid = to_regclass('public.works') and not tgisinternal and tgname like '%audit%')
  union all
  select 7, 'صلاحية قراءة works للزوار (grant select)', coalesce(has_table_privilege('anon', 'public.works', 'select'), false)
  union all
  select 7, 'صلاحية إدخال works للمسجّلين (grant insert)', coalesce(has_table_privilege('authenticated', 'public.works', 'insert'), false)
  union all
  select 7, 'صلاحية إرسال رسالة تواصل للزوار', coalesce(has_table_privilege('anon', 'public.contact_messages', 'insert'), false)
  union all
  select 8, 'تخزين: سياسة رفع أعمال الطلاب (submissions)', exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and (qual like '%submissions%' or with_check like '%submissions%'))
)
select case when ok then '✅' else '❌' end as النتيجة, chk as الفحص
from res
order by ok, o, chk;
