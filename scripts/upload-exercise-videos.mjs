#!/usr/bin/env node
// Upload exercise demo clips to the app's exercise-videos bucket and list them in exercise_videos,
// so phones pick them up on their next check — no app update needed.
//
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/upload-exercise-videos.mjs ./clips
//   node scripts/upload-exercise-videos.mjs ./clips --dry-run      check names and sizes only
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/upload-exercise-videos.mjs --missing
//
// Each clip is named by its exercise id — bench-press.mp4, squat.mp4 — exactly as in
// packages/shared/src/data/exercises.ts. Re-uploading a clip replaces it and bumps its version, so
// phones that cached the old one fetch the new one. See docs/exercise-videos.md.
//
// The service-role key can write anywhere in the project: keep it out of the app, the repo and
// any shared terminal history.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BUCKET = 'exercise-videos';
const WARN_MB = 5;
const MAX_MB = 15;

const root = fileURLToPath(new URL('..', import.meta.url));
const library = readFileSync(join(root, 'packages/shared/src/data/exercises.ts'), 'utf8');
const exercises = [...library.matchAll(/\{ id: '([^']+)', name: '([^']+)'/g)].map(([, id, name]) => ({ id, name }));
const known = new Map(exercises.map((e) => [e.id, e.name]));

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const missingOnly = args.includes('--missing');
const dir = args.find((a) => !a.startsWith('--'));

if (!missingOnly && !dir) {
  console.error('Usage: node scripts/upload-exercise-videos.mjs <folder of clips> [--dry-run]\n       node scripts/upload-exercise-videos.mjs --missing');
  process.exit(1);
}

async function client() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (Supabase dashboard → Project Settings → API).');
    process.exit(1);
  }
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(url, key, { auth: { persistSession: false } });
}

async function listed(supabase) {
  const { data, error } = await supabase.from('exercise_videos').select('exercise_id, version');
  if (error) throw new Error(`Couldn't read exercise_videos: ${error.message}. Has migration 0006 been applied?`);
  return new Map(data.map((r) => [r.exercise_id, r.version]));
}

if (missingOnly) {
  const supabase = await client();
  const have = await listed(supabase);
  const missing = exercises.filter((e) => !have.has(e.id));
  console.log(`${have.size} of ${exercises.length} exercises have a clip. Still to do:`);
  for (const e of missing) console.log(`  ${e.id}.mp4  ${e.name}`);
  process.exit(0);
}

// --- check the folder ------------------------------------------------------------------------------
const files = readdirSync(dir).filter((f) => !f.startsWith('.') && statSync(join(dir, f)).isFile());
const clips = [];
let problems = 0;
for (const f of files) {
  const id = basename(f, extname(f));
  const mb = statSync(join(dir, f)).size / 1e6;
  if (extname(f).toLowerCase() !== '.mp4') {
    console.log(`✗ ${f}: not an .mp4 — export as MP4 (H.264).`);
    problems++;
  } else if (!known.has(id)) {
    const close = exercises.filter((e) => e.id.includes(id) || id.includes(e.id)).map((e) => e.id);
    console.log(`✗ ${f}: no exercise with id "${id}".${close.length ? ` Did you mean ${close.map((c) => `${c}.mp4`).join(' or ')}?` : ''}`);
    problems++;
  } else if (mb > MAX_MB) {
    console.log(`✗ ${f}: ${mb.toFixed(1)} MB — over ${MAX_MB} MB. Shorten it or lower the bitrate.`);
    problems++;
  } else {
    if (mb > WARN_MB) console.log(`! ${f}: ${mb.toFixed(1)} MB — works, but aim for under ${WARN_MB} MB so it loads fast on mobile data.`);
    clips.push({ id, file: join(dir, f), name: known.get(id) });
  }
}
console.log(`\n${clips.length} clip(s) ready${problems ? `, ${problems} to fix` : ''}.`);
if (dryRun || clips.length === 0) process.exit(problems ? 1 : 0);

// --- upload ---------------------------------------------------------------------------------------------
const supabase = await client();
const versions = await listed(supabase);
for (const c of clips) {
  const path = `${c.id}.mp4`;
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, readFileSync(c.file), {
    contentType: 'video/mp4',
    upsert: true,
    // The app asks for ?v=<version>, so a long cache is safe: a replacement gets a new URL.
    cacheControl: '31536000',
  });
  if (upErr) {
    console.log(`✗ ${path}: upload failed — ${upErr.message}`);
    problems++;
    continue;
  }
  const version = (versions.get(c.id) ?? 0) + 1;
  const { error: rowErr } = await supabase.from('exercise_videos').upsert({ exercise_id: c.id, path, version, updated_at: new Date().toISOString() });
  if (rowErr) {
    console.log(`✗ ${path}: uploaded, but not listed — ${rowErr.message}`);
    problems++;
    continue;
  }
  console.log(`✓ ${c.name} (${path}, version ${version})`);
}
console.log(problems ? `\nDone, with ${problems} problem(s) above.` : '\nDone. Phones pick these up the next time the app opens (within a few hours).');
process.exit(problems ? 1 : 0);
