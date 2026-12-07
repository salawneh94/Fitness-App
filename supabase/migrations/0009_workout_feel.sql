-- 0009: how a workout felt, 1 (rough) to 5 (on fire), rated on the end-of-workout recap. Over time
-- it lets the app say what goes with the good sessions (sleep, protein, rest).
--
-- Deploy order as in 0004: the app writes this column with every workout log, so apply it before
-- (or with) the app version that sends it.

alter table workout_logs
  add column feel smallint check (feel between 1 and 5);
