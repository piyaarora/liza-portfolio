-- Run once in Supabase SQL Editor. Admin access is granted only to authenticated users.
create extension if not exists pgcrypto;

create table if not exists public.portfolio_content (
  id integer primary key default 1 check (id = 1),
  draft jsonb not null default '{}'::jsonb,
  published jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create table if not exists public.media_folders (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.portfolio_media (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  alt_text text not null default '',
  category text not null default 'general',
  folder_id uuid references public.media_folders(id) on delete set null,
  storage_path text not null unique,
  image_url text not null,
  poster_url text,
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.portfolio_media add column if not exists poster_url text;

insert into public.portfolio_content(id, draft, published)
values (1,
'{
 "hero":{"name":"Laxmi Arora","role":"Digital Creator · Creative Strategist","intro":"I create thoughtful digital experiences, compelling visual content and creative strategies that help brands grow.","profileImage":"","buttonText":"Explore my work"},
 "about":{"heading":"A little about me","bio":"I am a creative professional passionate about visual storytelling, digital content and helping brands build a memorable presence.","secondBio":"My work brings together creativity, strategy and a detail-focused approach to create meaningful results.","quote":"Creativity is intelligence having fun.","stats":[{"number":"5+","label":"Years of experience"},{"number":"50+","label":"Projects completed"},{"number":"20+","label":"Brands supported"}]},
 "experience":[{"role":"Your role","company":"Company name","period":"2023 – Present","description":"Add your responsibilities and achievements."}],
 "growthHighlights":[{"title":"Audience growth","description":"Describe a growth project or achievement."}],
 "performanceResults":[{"number":"Add result","label":"Describe the result"}],
 "services":[{"title":"Social Media Strategy","description":"Content planning and strategy for brands."},{"title":"AI Creative Content","description":"AI-assisted visual concepts and creative assets."}],
 "contact":{"heading":"Let us create something meaningful.","email":"your-email@example.com","instagram":"","linkedin":"","etsy":""}
}'::jsonb,
'{
 "hero":{"name":"Laxmi Arora","role":"Digital Creator · Creative Strategist","intro":"I create thoughtful digital experiences, compelling visual content and creative strategies that help brands grow.","profileImage":"","buttonText":"Explore my work"},
 "about":{"heading":"A little about me","bio":"I am a creative professional passionate about visual storytelling, digital content and helping brands build a memorable presence.","secondBio":"My work brings together creativity, strategy and a detail-focused approach to create meaningful results.","quote":"Creativity is intelligence having fun.","stats":[{"number":"5+","label":"Years of experience"},{"number":"50+","label":"Projects completed"},{"number":"20+","label":"Brands supported"}]},
 "experience":[{"role":"Your role","company":"Company name","period":"2023 – Present","description":"Add your responsibilities and achievements."}],
 "growthHighlights":[{"title":"Audience growth","description":"Describe a growth project or achievement."}],
 "performanceResults":[{"number":"Add result","label":"Describe the result"}],
 "services":[{"title":"Social Media Strategy","description":"Content planning and strategy for brands."},{"title":"AI Creative Content","description":"AI-assisted visual concepts and creative assets."}],
 "contact":{"heading":"Let us create something meaningful.","email":"your-email@example.com","instagram":"","linkedin":"","etsy":""}
}'::jsonb)
on conflict (id) do nothing;

insert into public.media_folders(name, slug) values
('AI Influencers','ai-influencers'),('AI Product Photography & Thumbnails','product-photography'),('Mocha Content Designs','mocha-designs')
on conflict(slug) do nothing;

alter table public.portfolio_content enable row level security;
alter table public.media_folders enable row level security;
alter table public.portfolio_media enable row level security;

drop policy if exists "Public reads published portfolio" on public.portfolio_content;
-- Public visitors must not be able to select the draft column directly.
create or replace function public.get_published_portfolio()
returns jsonb
language sql
security definer
set search_path = public
stable
as $$ select published from public.portfolio_content where id = 1 $$;
revoke all on function public.get_published_portfolio() from public;
grant execute on function public.get_published_portfolio() to anon, authenticated;
drop policy if exists "Admins manage portfolio content" on public.portfolio_content;
create policy "Admins manage portfolio content" on public.portfolio_content for all to authenticated using (true) with check (true);

drop policy if exists "Public reads folders" on public.media_folders;
create policy "Public reads folders" on public.media_folders for select to anon, authenticated using (true);
drop policy if exists "Admins manage folders" on public.media_folders;
create policy "Admins manage folders" on public.media_folders for all to authenticated using (true) with check (true);

drop policy if exists "Public reads published media" on public.portfolio_media;
create policy "Public reads published media" on public.portfolio_media for select to anon, authenticated using (published = true);
drop policy if exists "Admins manage media" on public.portfolio_media;
create policy "Admins manage media" on public.portfolio_media for all to authenticated using (true) with check (true);

-- Newer Supabase projects don't expose new tables to the API automatically. RLS above still applies.
grant select on public.media_folders, public.portfolio_media to anon;
grant select, insert, update, delete on public.portfolio_content, public.media_folders, public.portfolio_media to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('portfolio-media','portfolio-media',true,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set public=true,file_size_limit=52428800,allowed_mime_types=array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'];

drop policy if exists "Public reads portfolio storage" on storage.objects;
create policy "Public reads portfolio storage" on storage.objects for select to anon, authenticated using(bucket_id='portfolio-media');
drop policy if exists "Admins upload portfolio storage" on storage.objects;
create policy "Admins upload portfolio storage" on storage.objects for insert to authenticated with check(bucket_id='portfolio-media');
drop policy if exists "Admins update portfolio storage" on storage.objects;
create policy "Admins update portfolio storage" on storage.objects for update to authenticated using(bucket_id='portfolio-media') with check(bucket_id='portfolio-media');
drop policy if exists "Admins delete portfolio storage" on storage.objects;
create policy "Admins delete portfolio storage" on storage.objects for delete to authenticated using(bucket_id='portfolio-media');
