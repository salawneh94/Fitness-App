// Writes the exercise catalog the AI coach is given (supabase/functions/coach/catalog.json) from
// the app's exercise library. Run after changing the library:
//   node scripts/build-coach-catalog.mjs
// A unit test (packages/shared/src/coach.test.ts) fails when the two have drifted apart.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url);
const { EXERCISE_LIBRARY } = await jiti.import(join(root, 'packages/shared/src/data/exercises.ts'));
const catalog = EXERCISE_LIBRARY.map(({ id, name, category, equipment }) => ({ id, name, category, equipment }));
writeFileSync(join(root, 'supabase/functions/coach/catalog.json'), `${JSON.stringify(catalog, null, 1)}\n`);
console.log(`${catalog.length} exercises written`);
