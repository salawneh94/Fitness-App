-- AI coach: how many messages each person has sent this month, for the monthly limit.
-- Written only by the coach function (service role) through coach_take_message; people can read
-- their own count.
create table coach_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  month text not null, -- 'YYYY-MM' (UTC)
  messages integer not null default 0,
  primary key (user_id, month)
);

alter table coach_usage enable row level security;
create policy "read own coach usage" on coach_usage for select using (auth.uid() = user_id);

-- Count one message against the month, atomically. Returns the new count, or -1 when the limit is
-- already reached (and then nothing is counted).
create or replace function coach_take_message(p_user uuid, p_month text, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  used integer;
begin
  insert into coach_usage (user_id, month, messages) values (p_user, p_month, 0)
  on conflict (user_id, month) do nothing;
  update coach_usage set messages = messages + 1
  where user_id = p_user and month = p_month and messages < p_limit
  returning messages into used;
  return coalesce(used, -1);
end;
$$;

revoke all on function coach_take_message(uuid, text, integer) from public, anon, authenticated;
