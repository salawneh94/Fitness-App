-- 0006: how someone eats, and the app's own exercise demo videos.
--
-- Deploy order matters, as in 0004: the app writes `diet` and `allergies` on every profile save,
-- so this must be applied before (or with) the app version that sends them — otherwise each
-- profile write fails and, since the sync queue stops at its first failure, blocks every write
-- behind it.

-- --- Diet and allergies -----------------------------------------------------------------------
-- On the profile row, which already syncs: one value per user, read and written with the profile.
alter table profiles
  add column diet text not null default 'anything',
  add column allergies text[] not null default '{}';

alter table profiles add constraint profiles_diet_known
  check (diet in ('anything', 'vegetarian', 'vegan', 'pescatarian', 'halal'));
alter table profiles add constraint profiles_allergies_known
  check (allergies <@ array['peanuts', 'tree_nuts', 'dairy', 'eggs', 'gluten', 'soy', 'fish', 'shellfish', 'sesame']::text[]);

-- --- Exercise videos ------------------------------------------------------------------------------
-- One short demo clip per exercise, stored as exercise-videos/{exercise_id}.mp4. The table says
-- which exercises have one, so a video can be added or replaced without an app update: phones read
-- it at sync and fall back to the YouTube demo for anything not listed. `version` goes up on every
-- replacement, so a phone that cached the old clip fetches the new one.
--
-- Public read: these are the app's own teaching videos, the same for everyone. Writes are for the
-- service role only (scripts/upload-exercise-videos.mjs) — no policy grants them to app users.
insert into storage.buckets (id, name, public)
values ('exercise-videos', 'exercise-videos', true)
on conflict (id) do nothing;

create table exercise_videos (
  exercise_id text primary key,
  path text not null,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table exercise_videos enable row level security;

create policy "exercise videos are readable by anyone"
  on exercise_videos for select
  using (true);
