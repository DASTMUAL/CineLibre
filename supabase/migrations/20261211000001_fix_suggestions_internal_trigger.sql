-- Fix: move rate-limit check into a dedicated BEFORE INSERT trigger function
-- so anon inserts do not call a regular function inside the restricted internal schema.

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

    new.notes := coalesce(left(trim(new.notes), 1000), '');
    new.status := 'pending';
    return new;
end;
$$;

drop function if exists internal.check_suggestion_rate_limit(text);

create or replace function internal.enforce_suggestion_rate_limit()
returns trigger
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
        where lower(s.title) = lower(new.title)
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

    return new;
end;
$$;

revoke all on function internal.enforce_suggestion_rate_limit() from public, anon, authenticated;

drop trigger if exists trg_enforce_suggestion_rate_limit on public.suggestions;
create trigger trg_enforce_suggestion_rate_limit
    before insert on public.suggestions
    for each row
    execute function internal.enforce_suggestion_rate_limit();
