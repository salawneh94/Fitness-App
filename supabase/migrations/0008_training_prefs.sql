-- 0008: the plan builder's answers — training days, home/gym days, kit, muscle priorities, cardio —
-- so "rebuild my plan" starts from what was answered last time, on any device.
--
-- jsonb rather than columns: it's read and written whole, by the app only, and its shape will grow
-- as the builder learns new questions. The app validates it on read and ignores what it doesn't
-- understand. Deploy order as in 0004: apply before (or with) the app version that sends it.

alter table profiles add column training_prefs jsonb;
