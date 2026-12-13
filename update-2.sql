-- تحديث 2: تفاعلات التعليقات (شغّله مرة واحدة في SQL Editor — آمن لو اتشغّل أكتر من مرة)
create table if not exists public.comment_reactions (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('like','love','haha','wow','sad','angry')),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create index if not exists comment_reactions_c_idx on public.comment_reactions (comment_id);
alter table public.comment_reactions enable row level security;
drop policy if exists "cr read" on public.comment_reactions;
drop policy if exists "cr insert" on public.comment_reactions;
drop policy if exists "cr update" on public.comment_reactions;
drop policy if exists "cr delete" on public.comment_reactions;
create policy "cr read" on public.comment_reactions for select using (true);
create policy "cr insert" on public.comment_reactions for insert with check (user_id = auth.uid() and public.can_interact());
create policy "cr update" on public.comment_reactions for update using (user_id = auth.uid() and public.can_interact()) with check (user_id = auth.uid());
create policy "cr delete" on public.comment_reactions for delete using (user_id = auth.uid() or public.is_editor());
grant select on public.comment_reactions to anon, authenticated;
grant insert, update, delete on public.comment_reactions to authenticated;
