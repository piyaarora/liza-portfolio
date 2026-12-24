-- Run once in Supabase → SQL Editor to allow a thumbnail (cover image) for each video.
-- Safe to run more than once.
alter table public.portfolio_media add column if not exists poster_url text;
