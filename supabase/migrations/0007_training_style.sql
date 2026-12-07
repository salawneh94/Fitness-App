-- 0007: where someone trains — gym, home, or calisthenics — which decides the plan recommended.
--
-- Deploy order, as in 0004 and 0006: the app writes training_style on every profile save, so this
-- must be applied before (or with) the app version that sends it.

alter table profiles
  add column training_style text not null default 'gym';

alter table profiles add constraint profiles_training_style_known
  check (training_style in ('gym', 'home', 'calisthenics'));
