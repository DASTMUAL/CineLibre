-- CineLibre: Supabase Postgres Schema, RLS Policies, Triggers, and Storage
-- Run this in the Supabase SQL Editor (or via Supabase CLI / MCP execute_sql).

-- ==================================================
-- 1. TABLES
-- ==================================================

create table if not exists public.movies (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    year integer,
    director text,
    genre text,
    description text,
    poster_path text,
    video_path text,
    playback_type text not null default 'external'
        check (playback_type in ('direct', 'external')),
    playback_url text,
    source_name text,
    source_url text,
    content_type text not null default 'movie'
        check (content_type in ('movie', 'series')),
    rights_status text,
    rights_evidence text,
    rights_checked_at timestamptz,
    published boolean not null default true,
    created_at timestamptz not null default now()
);

create table if not exists public.seasons (
    id bigint generated always as identity primary key,
    series_id uuid not null references public.movies(id) on delete cascade,
    season_number integer not null check (season_number > 0),
    title text,
    created_at timestamptz not null default now(),
    unique (series_id, season_number)
);

create table if not exists public.episodes (
    id uuid primary key default gen_random_uuid(),
    season_id bigint not null references public.seasons(id) on delete cascade,
    episode_number integer not null check (episode_number > 0),
    title text not null,
    description text,
    playback_type text not null default 'external'
        check (playback_type in ('direct', 'external')),
    playback_url text not null,
    source_name text,
    source_url text,
    created_at timestamptz not null default now(),
    unique (season_id, episode_number)
);

create table if not exists public.reports (
    id bigint generated always as identity primary key,
    content_type text not null check (content_type in ('movie', 'episode')),
    content_id uuid not null,
    series_id uuid references public.movies(id) on delete set null,
    season_id bigint references public.seasons(id) on delete set null,
    problem_type text not null check (
        problem_type in (
            'video_not_loading',
            'buffering',
            'no_audio',
            'wrong_content',
            'link_unavailable',
            'other'
        )
    ),
    description text not null default '' check (char_length(description) <= 1000),
    status text not null default 'pending'
        check (status in ('pending', 'reviewing', 'resolved')),
    created_at timestamptz not null default now()
);

-- ==================================================
-- 2. INDEXES
-- ==================================================

create index if not exists idx_movies_published_created_at
    on public.movies (published, created_at desc);

create index if not exists idx_seasons_series_id_number
    on public.seasons (series_id, season_number);

create index if not exists idx_episodes_season_id_number
    on public.episodes (season_id, episode_number);

create index if not exists idx_reports_status_created_at
    on public.reports (status, created_at desc);

-- ==================================================
-- 3. REPORT INTEGRITY TRIGGER
-- ==================================================

create or replace function public.validate_and_enrich_report()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
    v_series_id uuid;
    v_season_id bigint;
begin
    new.status := 'pending';
    new.description := coalesce(left(trim(new.description), 1000), '');

    if new.content_type = 'movie' then
        if not exists (
            select 1
            from public.movies m
            where m.id = new.content_id
              and m.content_type = 'movie'
              and m.published = true
        ) then
            raise exception 'Movie not found or not published';
        end if;
        new.series_id := null;
        new.season_id := null;
    elsif new.content_type = 'episode' then
        select s.series_id, e.season_id
          into v_series_id, v_season_id
          from public.episodes e
          join public.seasons s on s.id = e.season_id
         where e.id = new.content_id;

        if not found then
            raise exception 'Episode not found';
        end if;

        new.series_id := v_series_id;
        new.season_id := v_season_id;
    end if;

    return new;
end;
$$;

drop trigger if exists trg_validate_and_enrich_report on public.reports;
create trigger trg_validate_and_enrich_report
    before insert on public.reports
    for each row
    execute function public.validate_and_enrich_report();

-- ==================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- ==================================================

alter table public.movies enable row level security;
alter table public.seasons enable row level security;
alter table public.episodes enable row level security;
alter table public.reports enable row level security;

-- Explicit Data API grants (in case default grants are restricted)
grant usage on schema public to anon, authenticated;
grant select on public.movies, public.seasons, public.episodes to anon, authenticated;
grant insert on public.reports to anon, authenticated;
grant insert, update, delete on public.movies, public.seasons, public.episodes to authenticated;
grant select, update, delete on public.reports to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- MOVIES policies
drop policy if exists "Public can view published movies" on public.movies;
create policy "Public can view published movies"
    on public.movies for select
    to anon, authenticated
    using (
        published = true
        or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    );

drop policy if exists "Admins can insert movies" on public.movies;
create policy "Admins can insert movies"
    on public.movies for insert
    to authenticated
    with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update movies" on public.movies;
create policy "Admins can update movies"
    on public.movies for update
    to authenticated
    using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can delete movies" on public.movies;
create policy "Admins can delete movies"
    on public.movies for delete
    to authenticated
    using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

-- SEASONS policies
drop policy if exists "Public can view seasons" on public.seasons;
create policy "Public can view seasons"
    on public.seasons for select
    to anon, authenticated
    using (true);

drop policy if exists "Admins can insert seasons" on public.seasons;
create policy "Admins can insert seasons"
    on public.seasons for insert
    to authenticated
    with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update seasons" on public.seasons;
create policy "Admins can update seasons"
    on public.seasons for update
    to authenticated
    using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can delete seasons" on public.seasons;
create policy "Admins can delete seasons"
    on public.seasons for delete
    to authenticated
    using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

-- EPISODES policies
drop policy if exists "Public can view episodes" on public.episodes;
create policy "Public can view episodes"
    on public.episodes for select
    to anon, authenticated
    using (true);

drop policy if exists "Admins can insert episodes" on public.episodes;
create policy "Admins can insert episodes"
    on public.episodes for insert
    to authenticated
    with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update episodes" on public.episodes;
create policy "Admins can update episodes"
    on public.episodes for update
    to authenticated
    using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can delete episodes" on public.episodes;
create policy "Admins can delete episodes"
    on public.episodes for delete
    to authenticated
    using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

-- REPORTS policies
drop policy if exists "Public can submit reports" on public.reports;
create policy "Public can submit reports"
    on public.reports for insert
    to anon, authenticated
    with check (status = 'pending');

drop policy if exists "Admins can view reports" on public.reports;
create policy "Admins can view reports"
    on public.reports for select
    to authenticated
    using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update reports" on public.reports;
create policy "Admins can update reports"
    on public.reports for update
    to authenticated
    using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can delete reports" on public.reports;
create policy "Admins can delete reports"
    on public.reports for delete
    to authenticated
    using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

-- ==================================================
-- 5. STORAGE BUCKET (POSTERS)
-- ==================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'posters',
    'posters',
    true,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view posters" on storage.objects;
create policy "Public can view posters"
    on storage.objects for select
    to anon, authenticated
    using (bucket_id = 'posters');

drop policy if exists "Admins can upload posters" on storage.objects;
create policy "Admins can upload posters"
    on storage.objects for insert
    to authenticated
    with check (
        bucket_id = 'posters'
        and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    );

drop policy if exists "Admins can update posters" on storage.objects;
create policy "Admins can update posters"
    on storage.objects for update
    to authenticated
    using (
        bucket_id = 'posters'
        and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    )
    with check (
        bucket_id = 'posters'
        and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    );

drop policy if exists "Admins can delete posters" on storage.objects;
create policy "Admins can delete posters"
    on storage.objects for delete
    to authenticated
    using (
        bucket_id = 'posters'
        and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    );
