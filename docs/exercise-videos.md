# Exercise demo videos

The app plays its own short demo clip for any exercise that has one, and falls back to the
YouTube demo for everything else. Clips can be added one at a time. Each one shows up on phones
the next time the app opens (within a few hours), with no app update.

## How many you need

**167 exercises in total, one clip each.** Every swap, plan and day uses the same library, so you
never need a video per plan or per day. And you don't need them all at once: the **28 below are
the only exercises in the built-in plans**, so they cover almost everything people actually do.
Start there, most-used first. The rest (cable and machine variations, single-arm versions, calisthenics progressions,
alternatives) only show when someone swaps or browses the library, and keep their YouTube demo
until their clip is uploaded.

| Batch | Clip file names |
|---|---|
| 1 | `barbell-row` `plank` `incline-db-press` `pull-up` `squat` `calf-raise` `bench-press` `lat-pulldown` `ohp` `lateral-raise` `tricep-pushdown` `leg-press` `russian-twist` |
| 2 | `push-up` `dips` `deadlift` `face-pull` `barbell-curl` `hammer-curl` `lunge` `leg-curl` `rdl` `hanging-leg-raise` `burpee` `hip-thrust` `running` `jump-rope` `kettlebell-swing` |
| Later | The other 139 (variations, calisthenics progressions and alternatives). If you're launching for calisthenics users, film the two calisthenics plans' exercises next. `node scripts/upload-exercise-videos.mjs --missing` lists them. |

## What each clip should be

- **6–10 seconds**: two or three clean reps, looping. People glance at it between sets, so
  short is better.
- **Portrait, 4:5 or 9:16**, about 720×900 or 720×1280. **MP4 (H.264)**, **no sound** (it
  plays muted), **under 5 MB**.
- **One angle that shows the form**: side-on for squats, deadlifts, rows, presses and curls;
  front-on or 45° for lateral raises, lunges and anything where knees or elbows track sideways.
- A plain, uncluttered background, the same model and outfit across clips, and good light.
  Consistency is what makes the set feel premium.
- No text in the video: the coaching cues belong in the app, where they can be edited.

## Where the clips can come from

1. **Film them.** A phone on a tripod, one session per batch. That's the most accurate, and the
   footage is yours.
2. **License a ready-made library.** Several companies sell exercise animations or videos for apps.
   One purchase covers dozens of exercises in a consistent style. Check that the licence allows
   use in a paid app, and pick the clips matching the names above.
3. **Generate them with AI (e.g. Higgsfield).** Fast and consistent, but AI often gets form
   subtly wrong: knees caving, a rounded back, an impossible bar path. **Every clip must be checked
   by a qualified coach before upload.** Also check that your plan allows commercial use.

Mixing sources is fine. Any exercise without a clip keeps its YouTube demo.

## Uploading

1. Put the clips in one folder, each named by its exercise id: `bench-press.mp4`, `squat.mp4`.
   The ids are in `packages/shared/src/data/exercises.ts`.
2. Check them without uploading:

   ```sh
   node scripts/upload-exercise-videos.mjs ./clips --dry-run
   ```

   This flags wrong names (with suggestions), files that aren't MP4, and files that are too big.
3. Upload. This needs the project's URL and **service-role** key, from the Supabase dashboard →
   Project Settings → API. Keep that key out of the app and the repo.

   ```sh
   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=… node scripts/upload-exercise-videos.mjs ./clips
   ```

To replace a clip, upload a file with the same name. Its version goes up, and phones fetch the
new one instead of a cached copy.

Migration `0006_diet_and_videos.sql` creates the bucket and the `exercise_videos` table. It must
be applied before uploading.
