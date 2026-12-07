-- ======================================================================
-- قاعدة بيانات موقع المدرسة (Supabase). الصق الملف كله في SQL Editor واضغط Run.
-- آمن لو اتشغّل أكتر من مرة.
-- ======================================================================

-- ---------- الحسابات ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  avatar_url text,
  role text not null default 'user' check (role in ('admin','editor','user')),
  banned boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(left(new.raw_user_meta_data->>'name', 60), ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- صلاحيات
create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','editor') and not banned)
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and not banned)
$$;
create or replace function public.can_interact() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not banned)
$$;

-- منع المستخدم العادي من تغيير صلاحياته أو فك الحظر عن نفسه
create or replace function public.guard_profile() returns trigger
language plpgsql as $$
begin
  new.id := old.id;
  if auth.uid() is not null and (new.role is distinct from old.role or new.banned is distinct from old.banned)
     and not public.is_admin() then
    raise exception 'غير مسموح بتغيير الصلاحيات';
  end if;
  return new;
end $$;
drop trigger if exists guard_profile_trg on public.profiles;
create trigger guard_profile_trg before update on public.profiles
  for each row execute function public.guard_profile();

alter table public.profiles enable row level security;
drop policy if exists "profiles read" on public.profiles;
drop policy if exists "profiles self update" on public.profiles;
drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles read" on public.profiles for select using (true);
create policy "profiles self update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles admin update" on public.profiles for update using (public.is_admin()) with check (public.is_admin());

-- ---------- المحتوى ----------
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb
);
insert into public.settings (id, data) values (1, '{}'::jsonb) on conflict (id) do nothing;

create table if not exists public.management (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('principal','staff','former')),
  name text not null default '', role text not null default '', bio text not null default '',
  word text not null default '', phone text not null default '',
  from_year text not null default '', to_year text not null default '',
  photo_url text, sort int not null default 0
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null default '', sort int not null default 0
);
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  subject_id uuid references public.subjects(id) on delete set null,
  grades text not null default '', bio text not null default '',
  photo_url text, sort int not null default 0
);
create table if not exists public.teacher_files (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  title text not null default '', kind text not null default 'pdf' check (kind in ('pdf','link')),
  url text not null default '', sort int not null default 0
);

create table if not exists public.talents (
  id uuid primary key default gen_random_uuid(),
  name text not null default '', sort int not null default 0
);
create table if not exists public.honor_students (
  id uuid primary key default gen_random_uuid(),
  talent_id uuid references public.talents(id) on delete set null,
  name text not null default '', grade text not null default '',
  achievements text not null default '', photo_url text,
  is_top boolean not null default false, sort int not null default 0
);

create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'gallery' check (kind in ('gallery','library')),
  title text not null default '', description text not null default '',
  cover_url text, sort int not null default 0, created_at timestamptz not null default now()
);
create table if not exists public.album_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albums(id) on delete cascade,
  url text not null, caption text not null default '',
  sort int not null default 0, created_at timestamptz not null default now()
);

create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  title text not null default '', student_name text not null default '', grade text not null default '',
  description text not null default '', image_url text,
  sort int not null default 0, created_at timestamptz not null default now()
);

create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null default '', body text not null default '', date date not null default current_date
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null default '', description text not null default '',
  date date not null default current_date, kind text not null default 'event'
);
create table if not exists public.faq (
  id uuid primary key default gen_random_uuid(),
  question text not null default '', answer text not null default '', sort int not null default 0
);

-- ---------- المنشورات والتفاعل ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete set null,
  title text not null default '', topic text not null default '', body text not null default '',
  pinned boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  kind text not null check (kind in ('image','video','youtube')),
  url text not null, sort int not null default 0
);
create table if not exists public.reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('like','love','haha','wow','sad','angry')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(), edited_at timestamptz
);
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  unique (comment_id, user_id)
);
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  contact text not null default '' check (char_length(contact) <= 120),
  message text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists posts_created_idx on public.posts (pinned desc, created_at desc);
create index if not exists comments_post_idx on public.comments (post_id, created_at);
create index if not exists reactions_post_idx on public.reactions (post_id);
create index if not exists post_media_post_idx on public.post_media (post_id);
create index if not exists album_photos_album_idx on public.album_photos (album_id);

-- ---------- سياسات الأمان (RLS) ----------
-- المحتوى: الكل يقرأ، والمحرر/المدير بس هو اللي يكتب
do $$
declare t text;
begin
  foreach t in array array['settings','management','subjects','teachers','teacher_files','talents','honor_students',
                           'albums','album_photos','works','news','events','faq','posts','post_media']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "read all" on public.%I', t);
    execute format('drop policy if exists "editors write" on public.%I', t);
    execute format('create policy "read all" on public.%I for select using (true)', t);
    execute format('create policy "editors write" on public.%I for all using (public.is_editor()) with check (public.is_editor())', t);
  end loop;
end $$;

alter table public.reactions enable row level security;
drop policy if exists "reactions read" on public.reactions;
drop policy if exists "reactions insert" on public.reactions;
drop policy if exists "reactions update" on public.reactions;
drop policy if exists "reactions delete" on public.reactions;
create policy "reactions read" on public.reactions for select using (true);
create policy "reactions insert" on public.reactions for insert with check (user_id = auth.uid() and public.can_interact());
create policy "reactions update" on public.reactions for update using (user_id = auth.uid() and public.can_interact()) with check (user_id = auth.uid());
create policy "reactions delete" on public.reactions for delete using (user_id = auth.uid() or public.is_editor());

alter table public.comments enable row level security;
drop policy if exists "comments read" on public.comments;
drop policy if exists "comments insert" on public.comments;
drop policy if exists "comments update" on public.comments;
drop policy if exists "comments delete" on public.comments;
create policy "comments read" on public.comments for select using (true);
create policy "comments insert" on public.comments for insert with check (user_id = auth.uid() and public.can_interact());
create policy "comments update" on public.comments for update using (user_id = auth.uid() and public.can_interact()) with check (user_id = auth.uid());
create policy "comments delete" on public.comments for delete using (user_id = auth.uid() or public.is_editor());

alter table public.reports enable row level security;
drop policy if exists "reports insert" on public.reports;
drop policy if exists "reports editors" on public.reports;
create policy "reports insert" on public.reports for insert with check (user_id = auth.uid() and public.can_interact());
create policy "reports editors" on public.reports for all using (public.is_editor()) with check (public.is_editor());

alter table public.contact_messages enable row level security;
drop policy if exists "contact insert" on public.contact_messages;
drop policy if exists "contact editors" on public.contact_messages;
create policy "contact insert" on public.contact_messages for insert with check (true);
create policy "contact editors" on public.contact_messages for all using (public.is_editor()) with check (public.is_editor());

-- ---------- التخزين (الصور والفيديوهات والـ PDF) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800,
        array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','application/pdf'])
on conflict (id) do update set public = true, file_size_limit = 52428800,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media read" on storage.objects;
drop policy if exists "media editors" on storage.objects;
drop policy if exists "media avatar upload" on storage.objects;
drop policy if exists "media avatar delete" on storage.objects;
create policy "media read" on storage.objects for select using (bucket_id = 'media');
create policy "media editors" on storage.objects for all
  using (bucket_id = 'media' and public.is_editor()) with check (bucket_id = 'media' and public.is_editor());
create policy "media avatar upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = auth.uid()::text);
create policy "media avatar delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'avatars' and (storage.foldername(name))[2] = auth.uid()::text);

-- ---------- بيانات أولية ----------
insert into public.subjects (name, sort)
select v.n, v.s from (values ('اللغة العربية',1),('اللغة الإنجليزية',2),('اللغة الفرنسية',3),('العلوم المتكاملة',4),
  ('التاريخ المصري',5),('الرياضيات',6),('البرمجة وعلوم الحاسب',7),('الفلسفة',8)) as v(n, s)
where not exists (select 1 from public.subjects);

insert into public.talents (name, sort)
select v.n, v.s from (values ('البرمجة وعلوم الحاسب',1),('التربية الفنية',2),('التربية الموسيقية',3),
  ('الصحافة المدرسية',4),('مواهب أخرى',5)) as v(n, s)
where not exists (select 1 from public.talents);

-- ======================================================================
-- بعد ما تسجّل حساب بإيميلك على الموقع (أو تضيفه من Authentication ← Users)،
-- شغّل السطر ده لوحده لتبقى مدير الموقع:
--
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'm7madmera11@gmail.com');
--
-- ======================================================================
