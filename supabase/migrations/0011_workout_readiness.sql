-- 0011: the check-in before a workout: {"score": 1-10, "sleep"/"soreness"/"energy": 1-3, "light": bool}.
-- "light" marks a session taken easier on purpose, so the next weights aren't worked out from it.
--
-- Deploy order as in 0004: the app writes this column with every workout log, so apply it before
-- (or with) the app version that sends it.

alter table workout_logs
  add column readiness jsonb;
