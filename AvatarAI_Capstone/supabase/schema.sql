-- Run this script in Supabase Dashboard -> SQL Editor.
create table if not exists public.avatars (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  prompt text not null check (char_length(prompt) between 1 and 1200),
  style text not null check (style in ('3D','Realistic','Anime','Cartoon','Fantasy','Cyberpunk')),
  presentation text not null default 'Any' check (presentation in ('Any','Masculine','Feminine','Androgynous')),
  background text not null default 'Studio gradient' check (background in ('Studio gradient','Nature','City at night','Clean white')),
  storage_path text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists avatars_user_created_idx on public.avatars(user_id,created_at desc);
alter table public.avatars enable row level security;
drop policy if exists "Users can read their own avatars" on public.avatars;
create policy "Users can read their own avatars" on public.avatars for select to authenticated using(auth.uid()=user_id);
drop policy if exists "Users can create their own avatars" on public.avatars;
create policy "Users can create their own avatars" on public.avatars for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "Users can update their own avatars" on public.avatars;
create policy "Users can update their own avatars" on public.avatars for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users can delete their own avatars" on public.avatars;
create policy "Users can delete their own avatars" on public.avatars for delete to authenticated using(auth.uid()=user_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('avatars','avatars',false,10485760,array['image/png'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['image/png'];
drop policy if exists "Users can upload their own avatar images" on storage.objects;
create policy "Users can upload their own avatar images" on storage.objects for insert to authenticated with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Users can read their own avatar images" on storage.objects;
create policy "Users can read their own avatar images" on storage.objects for select to authenticated using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Users can delete their own avatar images" on storage.objects;
create policy "Users can delete their own avatar images" on storage.objects for delete to authenticated using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
