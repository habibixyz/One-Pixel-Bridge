-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard)
create table if not exists public.scores (
  id bigint generated always as identity primary key,
  player_name text not null check (char_length(player_name) between 1 and 18),
  score integer not null check (score >= 0 and score <= 9999),
  perfects integer not null default 0 check (perfects >= 0 and perfects <= 9999),
  created_at timestamptz not null default now()
);

create index if not exists scores_rank_idx
  on public.scores (score desc, perfects desc, created_at asc);

alter table public.scores enable row level security;

-- Anyone can read the worldwide leaderboard
create policy "Public read scores"
  on public.scores for select
  using (true);

-- Anyone can submit a valid score
create policy "Public insert scores"
  on public.scores for insert
  with check (score >= 0 and score <= 9999);
