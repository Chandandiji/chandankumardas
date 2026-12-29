create extension if not exists pgcrypto;

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to authenticated;
grant execute on function public.is_site_admin() to anon;

create table public.site_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  category text not null default 'Diary' check (char_length(category) between 1 and 60),
  excerpt text not null check (char_length(excerpt) between 1 and 600),
  body text not null default '',
  date_label text not null default to_char(now(), 'DD Mon YYYY'),
  read_time text not null default 'JOURNAL NOTE',
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.site_photos (
  id uuid primary key default gen_random_uuid(),
  caption text not null check (char_length(caption) between 1 and 160),
  alt text not null default '',
  image_path text not null,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.visitor_submissions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  story text not null check (char_length(story) between 1 and 5000),
  image_path text check (
    image_path is null
    or image_path ~* '^[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$'
  ),
  published_image_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

insert into public.site_posts (title, category, excerpt, date_label, read_time)
values (
  'Yeh meri nayi shuruat hai.',
  'Diary',
  'Yeh jagah mere roz ke khayalon, seekhi hui baaton aur chhoti-badi kahaniyon ke liye hai. Aage ka har panna, ek din karke.',
  'SHURUAT KA PANNA',
  '1 MIN READ'
);

alter table public.site_posts enable row level security;
alter table public.site_photos enable row level security;
alter table public.visitor_submissions enable row level security;

create policy "Published posts are public"
on public.site_posts for select to anon, authenticated
using (published or (select public.is_site_admin()));

create policy "Admins manage posts"
on public.site_posts for all to authenticated
using ((select public.is_site_admin()))
with check ((select public.is_site_admin()));

create policy "Published photos are public"
on public.site_photos for select to anon, authenticated
using (published or (select public.is_site_admin()));

create policy "Admins manage photos"
on public.site_photos for all to authenticated
using ((select public.is_site_admin()))
with check ((select public.is_site_admin()));

create policy "Visitors can send pending submissions"
on public.visitor_submissions for insert to anon, authenticated
with check (
  status = 'pending'
  and published_image_path is null
  and char_length(name) between 1 and 80
  and char_length(story) between 1 and 5000
);

create policy "Only approved stories are public"
on public.visitor_submissions for select to anon, authenticated
using (status = 'approved');

create or replace view public.public_approved_submissions
with (security_barrier = true)
as
select id, name, story, published_image_path, created_at
from public.visitor_submissions
where status = 'approved';

grant select on public.public_approved_submissions to anon, authenticated;

create policy "Admins manage submissions"
on public.visitor_submissions for all to authenticated
using ((select public.is_site_admin()))
with check ((select public.is_site_admin()));

grant select on public.site_posts, public.site_photos to anon, authenticated;
grant insert, update, delete on public.site_posts, public.site_photos to authenticated;
grant insert on public.visitor_submissions to anon, authenticated;
grant select on public.visitor_submissions to authenticated;
grant update, delete on public.visitor_submissions to authenticated;
revoke all on public.admin_users from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('site-media', 'site-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('submissions-private', 'submissions-private', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Visitors can upload submission images"
on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'submissions-private'
  and name ~* '^[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$'
);

create policy "Admins can read submission images"
on storage.objects for select to authenticated
using (bucket_id = 'submissions-private' and (select public.is_site_admin()));

create policy "Admins can delete submission images"
on storage.objects for delete to authenticated
using (
  (bucket_id = 'submissions-private' or bucket_id = 'site-media')
  and (select public.is_site_admin())
);

create policy "Admins can manage site images"
on storage.objects for insert to authenticated
with check (bucket_id = 'site-media' and (select public.is_site_admin()));

create policy "Admins can update site images"
on storage.objects for update to authenticated
using (bucket_id = 'site-media' and (select public.is_site_admin()))
with check (bucket_id = 'site-media' and (select public.is_site_admin()));
