-- Review names: always filled, and kept up to date.
--
-- Bug: reviews_guard returned early for admins, so a review written from an admin account was
-- saved with no display_name and showed as "Customer".
--
-- Now:
--   1. INSERT: the name is copied from the writer's profile for everyone (admins too, unless the
--      admin typed one).
--   2. Existing reviews with no name get it from the profile.
--   3. When a customer changes her name in her account, her reviews show the new name.

-- ---------------------------------------------------------------------
-- 1. The guard
create or replace function public.reviews_guard()
returns trigger
language plpgsql
security definer          -- reads profiles for the name
set search_path = ''
as $$
begin
  -- Name sync from profiles (step 3 below) only changes display_name.
  if tg_op = 'UPDATE' and current_setting('app.sync_review_names', true) = 'on' then
    return new;
  end if;

  if public.is_admin() then
    if tg_op = 'INSERT' and new.display_name is null then
      new.display_name := (select left(nullif(btrim(p.full_name), ''), 120)
                           from public.profiles p where p.id = new.user_id);
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.user_id      := auth.uid();
    new.status       := 'pending';
    new.is_verified  := false;
    new.display_name := (select left(nullif(btrim(p.full_name), ''), 120)
                         from public.profiles p where p.id = auth.uid());
    new.body         := btrim(new.body);
    return new;
  end if;

  -- UPDATE
  new.user_id      := old.user_id;
  new.product_id   := old.product_id;
  new.display_name := old.display_name;
  new.is_verified  := old.is_verified;
  new.created_at   := old.created_at;
  new.body         := btrim(new.body);
  if new.rating is distinct from old.rating or new.body is distinct from old.body then
    new.status := 'pending';
  else
    new.status := old.status;
  end if;
  return new;
end;
$$;

revoke all on function public.reviews_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Profile name changed -> her reviews show the new name
create or replace function public.sync_review_names()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.full_name is distinct from old.full_name then
    perform set_config('app.sync_review_names', 'on', true);
    update public.reviews
      set display_name = left(nullif(btrim(new.full_name), ''), 120)
      where user_id = new.id;
    perform set_config('app.sync_review_names', 'off', true);
  end if;
  return new;
end;
$$;

revoke all on function public.sync_review_names() from public, anon, authenticated;

drop trigger if exists profiles_sync_review_names on public.profiles;
create trigger profiles_sync_review_names
  after update of full_name on public.profiles
  for each row execute function public.sync_review_names();

-- ---------------------------------------------------------------------
-- 2. Fill the names that are missing now
select set_config('app.sync_review_names', 'on', true);
update public.reviews r
  set display_name = left(nullif(btrim(p.full_name), ''), 120)
  from public.profiles p
  where p.id = r.user_id and r.display_name is null;
select set_config('app.sync_review_names', 'off', true);
