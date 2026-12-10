-- Anti-spam & rate-limit protections for public.suggestions
-- Safe & non-destructive: adds an index and updates the insert trigger only.

create index if not exists idx_suggestions_title_lower_created_at
    on public.suggestions (lower(title), created_at desc);

create index if not exists idx_suggestions_created_at
    on public.suggestions (created_at desc);

create schema if not exists internal;
revoke all on schema internal from public, anon, authenticated;

create or replace function internal.check_suggestion_rate_limit(p_title text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
    v_recent_count integer;
begin
    if exists (
        select 1
        from public.suggestions s
        where lower(s.title) = lower(p_title)
          and s.created_at > now() - interval '24 hours'
    ) then
        raise exception 'This title was already suggested recently';
    end if;

    select count(*)
      into v_recent_count
      from public.suggestions s
     where s.created_at > now() - interval '5 minutes';

    if v_recent_count >= 10 then
        raise exception 'Too many suggestions right now. Please try again later.';
    end if;
end;
$$;

revoke all on function internal.check_suggestion_rate_limit(text) from public, anon, authenticated;

create or replace function public.normalize_suggestion_insert()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
    new.title := left(trim(coalesce(new.title, '')), 200);
    if char_length(new.title) < 2 then
        raise exception 'Suggestion title must be at least 2 characters';
    end if;

    perform internal.check_suggestion_rate_limit(new.title);

    new.notes := coalesce(left(trim(new.notes), 1000), '');
    new.status := 'pending';
    return new;
end;
$$;
