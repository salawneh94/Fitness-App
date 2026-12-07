import type { Exercise } from '../types';

// Video demos link to a YouTube search for the exercise + "proper form tutorial"
// as a fallback, since we can't guarantee any single video ID stays valid forever.
// Where possible, videoId below points to a specific tutorial verified via live
// search (title + reputable source, e.g. NASM) so it can be embedded in-app —
// never hand-picked from memory, since a wrong/hallucinated ID showing incorrect
// exercise form is a real injury risk, not just a broken link.
function demoSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query + ' proper form tutorial')}`;
}

export const EXERCISE_LIBRARY: Exercise[] = [
  // Chest
  { id: 'bench-press', name: 'Barbell Bench Press', category: 'chest', equipment: 'Barbell', videoUrl: demoSearchUrl('barbell bench press'), videoId: 'Pp8rHcFVIYg', sets: 4, reps: '6-10' },
  { id: 'incline-db-press', name: 'Incline Dumbbell Press', category: 'chest', equipment: 'Dumbbells', videoUrl: demoSearchUrl('incline dumbbell press'), videoId: 'awEEyL5zGvU', sets: 3, reps: '8-12' },
  { id: 'push-up', name: 'Push-Up', category: 'chest', equipment: 'Bodyweight', videoUrl: demoSearchUrl('push up'), videoId: 'WDIpL0pjun0', sets: 3, reps: '12-20' },
  { id: 'dips', name: 'Chest Dips', category: 'chest', equipment: 'Dip Bars', videoUrl: demoSearchUrl('chest dips'), videoId: 'yN6Q1UI_xkE', sets: 3, reps: '8-12' },
  { id: 'cable-fly', name: 'Cable Fly', category: 'chest', equipment: 'Cable Machine', videoUrl: demoSearchUrl('cable fly'), videoId: 'XNf6TBErGys', sets: 3, reps: '12-15' },
  { id: 'decline-bench-press', name: 'Decline Barbell Bench Press', category: 'chest', equipment: 'Barbell', videoUrl: demoSearchUrl('decline barbell bench press'), videoId: 'FFyGwcLnDYc', sets: 4, reps: '6-10' },
  { id: 'decline-db-press', name: 'Decline Dumbbell Press', category: 'chest', equipment: 'Dumbbells', videoUrl: demoSearchUrl('decline dumbbell press'), videoId: 'gIUGhuW-AbA', sets: 3, reps: '8-12' },
  { id: 'pec-deck-fly', name: 'Pec Deck Machine Fly', category: 'chest', equipment: 'Machine', videoUrl: demoSearchUrl('pec deck machine fly'), videoId: 'JYmszQs-mRs', sets: 3, reps: '12-15' },

  // Back
  { id: 'deadlift', name: 'Conventional Deadlift', category: 'back', equipment: 'Barbell', videoUrl: demoSearchUrl('conventional deadlift'), videoId: 'GxsLrTzyGUU', sets: 3, reps: '4-6' },
  { id: 'pull-up', name: 'Pull-Up', category: 'back', equipment: 'Pull-up Bar', videoUrl: demoSearchUrl('pull up'), videoId: 'nfCHD8i8UI4', sets: 4, reps: '6-12' },
  { id: 'barbell-row', name: 'Barbell Row', category: 'back', equipment: 'Barbell', videoUrl: demoSearchUrl('barbell row'), videoId: 'gScFsUWwFmc', sets: 4, reps: '8-10' },
  { id: 'lat-pulldown', name: 'Lat Pulldown', category: 'back', equipment: 'Cable Machine', videoUrl: demoSearchUrl('lat pulldown'), videoId: 'SALxEARiMkw', sets: 3, reps: '10-12' },
  { id: 't-bar-row', name: 'T-Bar Row', category: 'back', equipment: 'Barbell/T-Bar Machine', videoUrl: demoSearchUrl('t-bar row'), videoId: 'BbBR3v2UShw', sets: 4, reps: '8-10' },
  { id: 'single-arm-db-row', name: 'Single-Arm Dumbbell Row', category: 'back', equipment: 'Dumbbells', videoUrl: demoSearchUrl('single arm dumbbell row'), videoId: 'dgsvDdAOHIY', sets: 3, reps: '10-12/side' },
  { id: 'chest-supported-row', name: 'Chest-Supported Row', category: 'back', equipment: 'Dumbbells/Machine', videoUrl: demoSearchUrl('chest supported row'), videoId: 'XLoIFFXjFyY', sets: 3, reps: '10-12' },
  { id: 'rack-pull', name: 'Rack Pull', category: 'back', equipment: 'Barbell', videoUrl: demoSearchUrl('rack pull'), videoId: 'DizJXKoHBJw', sets: 3, reps: '5-8' },

  // Shoulders
  { id: 'ohp', name: 'Overhead Press', category: 'shoulders', equipment: 'Barbell', videoUrl: demoSearchUrl('barbell overhead press'), videoId: 'a81SaIpjGlA', sets: 4, reps: '6-10' },
  { id: 'lateral-raise', name: 'Dumbbell Lateral Raise', category: 'shoulders', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell lateral raise'), videoId: 'ssAo_xwFt5c', sets: 3, reps: '12-15' },
  { id: 'face-pull', name: 'Face Pull', category: 'shoulders', equipment: 'Cable/Band', videoUrl: demoSearchUrl('cable face pull'), videoId: 'eTCBSFlCJ_s', sets: 3, reps: '15-20' },
  { id: 'arnold-press', name: 'Arnold Press', category: 'shoulders', equipment: 'Dumbbells', videoUrl: demoSearchUrl('arnold press'), videoId: '6Z15_WdXmVw', sets: 3, reps: '8-12' },
  { id: 'front-raise', name: 'Dumbbell Front Raise', category: 'shoulders', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell front raise'), videoId: 'CH9JzDStL3U', sets: 3, reps: '12-15' },
  { id: 'shrugs', name: 'Barbell Shrug', category: 'shoulders', equipment: 'Barbell', videoUrl: demoSearchUrl('barbell shrug'), videoId: 'KbsQ1E8Hg0o', sets: 4, reps: '10-15' },

  // Arms
  { id: 'barbell-curl', name: 'Barbell Bicep Curl', category: 'arms', equipment: 'Barbell', videoUrl: demoSearchUrl('barbell bicep curl'), videoId: 'JJB8XgKltA8', sets: 3, reps: '10-12' },
  { id: 'tricep-pushdown', name: 'Tricep Pushdown', category: 'arms', equipment: 'Cable Machine', videoUrl: demoSearchUrl('tricep pushdown'), videoId: 'ozwo9RGm7QU', sets: 3, reps: '10-15' },
  { id: 'hammer-curl', name: 'Hammer Curl', category: 'arms', equipment: 'Dumbbells', videoUrl: demoSearchUrl('hammer curl'), videoId: 'zC3nLlEvin4', sets: 3, reps: '10-12' },
  { id: 'skull-crusher', name: 'Skull Crusher', category: 'arms', equipment: 'Barbell/EZ-Bar', videoUrl: demoSearchUrl('skull crusher lying tricep extension'), videoId: 'tj81tVq3wLo', sets: 3, reps: '10-12' },
  { id: 'preacher-curl', name: 'Preacher Curl', category: 'arms', equipment: 'Barbell/EZ-Bar', videoUrl: demoSearchUrl('preacher curl'), videoId: 'BPmUhDtdQfw', sets: 3, reps: '10-12' },
  { id: 'close-grip-bench-press', name: 'Close-Grip Bench Press', category: 'arms', equipment: 'Barbell', videoUrl: demoSearchUrl('close grip bench press'), videoId: 'a2G3IdaTcPU', sets: 4, reps: '6-10' },

  // Legs
  { id: 'squat', name: 'Barbell Back Squat', category: 'legs', equipment: 'Barbell', videoUrl: demoSearchUrl('barbell back squat'), videoId: 'PGFvWqAQRm8', sets: 4, reps: '5-8' },
  { id: 'leg-press', name: 'Leg Press', category: 'legs', equipment: 'Machine', videoUrl: demoSearchUrl('leg press machine'), videoId: 'P-FZknD_DxM', sets: 3, reps: '10-15' },
  { id: 'lunge', name: 'Walking Lunge', category: 'legs', equipment: 'Dumbbells', videoUrl: demoSearchUrl('walking lunge'), videoId: 'BenhAbJiTsw', sets: 3, reps: '10-12/leg' },
  { id: 'leg-curl', name: 'Lying Leg Curl', category: 'legs', equipment: 'Machine', videoUrl: demoSearchUrl('lying leg curl machine'), videoId: 'lUH80pneL5w', sets: 3, reps: '10-12' },
  { id: 'calf-raise', name: 'Standing Calf Raise', category: 'legs', equipment: 'Machine', videoUrl: demoSearchUrl('standing calf raise'), videoId: 'ndQc4mz4mBU', sets: 4, reps: '12-15' },
  { id: 'front-squat', name: 'Front Squat', category: 'legs', equipment: 'Barbell', videoUrl: demoSearchUrl('front squat'), videoId: 'wyDbagKS7Rg', sets: 4, reps: '5-8' },
  { id: 'bulgarian-split-squat', name: 'Bulgarian Split Squat', category: 'legs', equipment: 'Dumbbells', videoUrl: demoSearchUrl('bulgarian split squat'), videoId: 'VPhhE6bBzZE', sets: 3, reps: '8-12/leg' },
  { id: 'goblet-squat', name: 'Goblet Squat', category: 'legs', equipment: 'Kettlebell/Dumbbell', videoUrl: demoSearchUrl('goblet squat'), videoId: 'JO7D6GJ98wY', sets: 3, reps: '12-15' },
  { id: 'step-up', name: 'Dumbbell Step-Up', category: 'legs', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell step up'), videoId: 'aKj-6hgiViA', sets: 3, reps: '10-12/leg' },
  { id: 'leg-extension', name: 'Leg Extension', category: 'legs', equipment: 'Machine', videoUrl: demoSearchUrl('leg extension machine'), videoId: 'MXvSzXEBOTI', sets: 3, reps: '12-15' },

  // Glutes
  { id: 'hip-thrust', name: 'Barbell Hip Thrust', category: 'glutes', equipment: 'Barbell', videoUrl: demoSearchUrl('barbell hip thrust'), videoId: 'pBH7pKHn-dI', sets: 4, reps: '8-12' },
  { id: 'rdl', name: 'Romanian Deadlift', category: 'glutes', equipment: 'Barbell', videoUrl: demoSearchUrl('romanian deadlift'), videoId: 'lKLYvNGz6mk', sets: 3, reps: '8-10' },
  { id: 'cable-kickback', name: 'Cable Glute Kickback', category: 'glutes', equipment: 'Cable Machine', videoUrl: demoSearchUrl('cable glute kickback'), videoId: 'bVrmtCI00Ys', sets: 3, reps: '12-15/side' },
  { id: 'glute-bridge', name: 'Glute Bridge', category: 'glutes', equipment: 'Bodyweight/Barbell', videoUrl: demoSearchUrl('glute bridge'), videoId: 'wPM8icPu6H8', sets: 3, reps: '15-20' },
  { id: 'sumo-deadlift', name: 'Sumo Deadlift', category: 'glutes', equipment: 'Barbell', videoUrl: demoSearchUrl('sumo deadlift'), videoId: 'ab1sUJErTzc', sets: 3, reps: '5-8' },

  // Core
  { id: 'plank', name: 'Plank', category: 'core', equipment: 'Bodyweight', videoUrl: demoSearchUrl('plank exercise'), videoId: 'mwlp75MS6Rg', sets: 3, reps: '30-60s' },
  // No verified demo video yet — the modal falls back to the YouTube search link.
  { id: 'side-plank', name: 'Side Plank', category: 'core', equipment: 'Bodyweight', videoUrl: demoSearchUrl('side plank'), sets: 3, reps: '20-40s/side' },
  { id: 'hanging-leg-raise', name: 'Hanging Leg Raise', category: 'core', equipment: 'Pull-up Bar', videoUrl: demoSearchUrl('hanging leg raise'), videoId: 'vwl68EF9M2Q', sets: 3, reps: '10-15' },
  { id: 'russian-twist', name: 'Russian Twist', category: 'core', equipment: 'Bodyweight/Plate', videoUrl: demoSearchUrl('russian twist'), videoId: 'fPxO-FA8acM', sets: 3, reps: '20 total' },
  { id: 'cable-crunch', name: 'Cable Crunch', category: 'core', equipment: 'Cable Machine', videoUrl: demoSearchUrl('cable crunch'), videoId: '809A_MuZ2PY', sets: 3, reps: '15-20' },
  { id: 'bicycle-crunch', name: 'Bicycle Crunch', category: 'core', equipment: 'Bodyweight', videoUrl: demoSearchUrl('bicycle crunch'), videoId: 'wpRI3xBhJmo', sets: 3, reps: '20 total' },
  { id: 'dead-bug', name: 'Dead Bug', category: 'core', equipment: 'Bodyweight', videoUrl: demoSearchUrl('dead bug exercise'), videoId: 'bxn9FBrt4-A', sets: 3, reps: '10/side' },
  { id: 'ab-wheel-rollout', name: 'Ab Wheel Rollout', category: 'core', equipment: 'Ab Wheel', videoUrl: demoSearchUrl('ab wheel rollout'), videoId: 'NbudTqiwguk', sets: 3, reps: '8-12' },

  // Cardio
  { id: 'running', name: 'Steady-State Running', category: 'cardio', equipment: 'None', videoUrl: demoSearchUrl('running form technique'), videoId: 'btKgKarX5CY', notes: '20-30 min moderate pace' },
  { id: 'jump-rope', name: 'Jump Rope', category: 'cardio', equipment: 'Jump Rope', videoUrl: demoSearchUrl('jump rope technique'), videoId: '_UTR1VWg8WY', notes: '10-15 min intervals' },
  { id: 'rowing-machine', name: 'Rowing Machine', category: 'cardio', equipment: 'Rowing Machine', videoUrl: demoSearchUrl('rowing machine proper technique'), videoId: '4zWu1yuJ0_g', notes: '15-20 min steady pace' },
  { id: 'cycling', name: 'Stationary Bike', category: 'cardio', equipment: 'Stationary Bike', videoUrl: demoSearchUrl('stationary bike cycling proper form'), videoId: 'jSEsIZ9ucgM', notes: '20-30 min moderate pace' },

  // Full Body
  { id: 'burpee', name: 'Burpee', category: 'full_body', equipment: 'Bodyweight', videoUrl: demoSearchUrl('burpee'), videoId: 'G2hv_NYhM-A', sets: 3, reps: '10-15' },
  { id: 'kettlebell-swing', name: 'Kettlebell Swing', category: 'full_body', equipment: 'Kettlebell', videoUrl: demoSearchUrl('kettlebell swing'), videoId: '1Qi0NQW89Oc', sets: 3, reps: '15-20' },
  { id: 'mountain-climber', name: 'Mountain Climber', category: 'full_body', equipment: 'Bodyweight', videoUrl: demoSearchUrl('mountain climber exercise'), videoId: 'ZhiCSdOVJp0', sets: 3, reps: '20-30s' },
  // No verified demo video yet — the modal falls back to the YouTube search link.
  { id: 'jumping-jack', name: 'Jumping Jacks', category: 'full_body', equipment: 'Bodyweight', videoUrl: demoSearchUrl('jumping jacks'), sets: 3, reps: '30-45s' },
  { id: 'thruster', name: 'Dumbbell Thruster', category: 'full_body', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell thruster'), videoId: 'He4-ttcwthg', sets: 3, reps: '10-12' },
  // --- Variations: machines, cables and the alternatives people actually use. No verified demo IDs
  // yet: each falls back to its YouTube search until the app's own clip is uploaded.

  // Chest (added)
  { id: 'deficit-push-up', name: 'Deficit Push-Up', category: 'chest', equipment: 'Bodyweight', videoUrl: demoSearchUrl('deficit push up'), sets: 3, reps: '8-15' },
  { id: 'incline-push-up', name: 'Incline Push-Up', category: 'chest', equipment: 'Bodyweight', videoUrl: demoSearchUrl('incline push up'), sets: 3, reps: '10-20' },
  { id: 'incline-bench-press', name: 'Incline Barbell Bench Press', category: 'chest', equipment: 'Barbell', videoUrl: demoSearchUrl('incline barbell bench press'), sets: 4, reps: '6-10' },
  { id: 'db-bench-press', name: 'Dumbbell Bench Press', category: 'chest', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell bench press'), sets: 3, reps: '8-12' },
  { id: 'machine-chest-press', name: 'Machine Chest Press', category: 'chest', equipment: 'Machine', videoUrl: demoSearchUrl('machine chest press'), sets: 3, reps: '8-12' },
  { id: 'assisted-dips', name: 'Assisted Dip (Machine)', category: 'chest', equipment: 'Assisted Dip Machine', videoUrl: demoSearchUrl('assisted dip machine'), sets: 3, reps: '8-12' },
  { id: 'high-to-low-cable-fly', name: 'High-to-Low Cable Fly', category: 'chest', equipment: 'Cable Machine', videoUrl: demoSearchUrl('high to low cable fly'), sets: 3, reps: '10-15' },
  { id: 'low-to-high-cable-fly', name: 'Low-to-High Cable Fly', category: 'chest', equipment: 'Cable Machine', videoUrl: demoSearchUrl('low to high cable fly'), sets: 3, reps: '10-15' },
  { id: 'db-fly', name: 'Dumbbell Fly', category: 'chest', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell chest fly'), sets: 3, reps: '10-15' },

  // Back (added)
  { id: 'seated-cable-row', name: 'Seated Cable Row', category: 'back', equipment: 'Cable Machine', videoUrl: demoSearchUrl('seated cable row'), sets: 3, reps: '10-12' },
  { id: 'single-arm-cable-row', name: 'Single-Arm Cable Row', category: 'back', equipment: 'Cable Machine', videoUrl: demoSearchUrl('single arm cable row'), sets: 3, reps: '10-12' },
  { id: 'machine-row', name: 'Machine Row', category: 'back', equipment: 'Machine', videoUrl: demoSearchUrl('seated machine row'), sets: 3, reps: '10-12' },
  { id: 'chin-up', name: 'Chin-Up', category: 'back', equipment: 'Bodyweight', videoUrl: demoSearchUrl('chin up'), sets: 3, reps: '6-10' },
  { id: 'assisted-pull-up', name: 'Assisted Pull-Up (Machine)', category: 'back', equipment: 'Assisted Pull-Up Machine', videoUrl: demoSearchUrl('assisted pull up machine'), sets: 3, reps: '8-12' },
  { id: 'close-grip-lat-pulldown', name: 'Close-Grip Lat Pulldown', category: 'back', equipment: 'Cable Machine', videoUrl: demoSearchUrl('close grip lat pulldown'), sets: 3, reps: '10-12' },
  { id: 'single-arm-lat-pulldown', name: 'Single-Arm Lat Pulldown', category: 'back', equipment: 'Cable Machine', videoUrl: demoSearchUrl('single arm lat pulldown'), sets: 3, reps: '10-12' },
  { id: 'straight-arm-pulldown', name: 'Straight-Arm Pulldown', category: 'back', equipment: 'Cable Machine', videoUrl: demoSearchUrl('straight arm cable pulldown'), sets: 3, reps: '12-15' },

  // Lower back (added)
  { id: 'back-extension-machine', name: 'Back Extension Machine', category: 'back', equipment: 'Machine', videoUrl: demoSearchUrl('back extension machine'), sets: 3, reps: '10-15' },
  { id: 'back-extension-45', name: '45° Back Extension', category: 'back', equipment: 'Hyperextension Bench', videoUrl: demoSearchUrl('45 degree back extension'), sets: 3, reps: '10-15' },
  { id: 'good-morning', name: 'Good Morning', category: 'back', equipment: 'Barbell', videoUrl: demoSearchUrl('barbell good morning'), sets: 3, reps: '8-12' },
  { id: 'superman', name: 'Superman Raise', category: 'back', equipment: 'Bodyweight', videoUrl: demoSearchUrl('superman exercise'), sets: 3, reps: '10-15' },

  // Shoulders (added)
  { id: 'db-shoulder-press', name: 'Seated Dumbbell Shoulder Press', category: 'shoulders', equipment: 'Dumbbells', videoUrl: demoSearchUrl('seated dumbbell shoulder press'), sets: 3, reps: '8-12' },
  { id: 'machine-shoulder-press', name: 'Machine Shoulder Press', category: 'shoulders', equipment: 'Machine', videoUrl: demoSearchUrl('machine shoulder press'), sets: 3, reps: '8-12' },
  { id: 'cable-lateral-raise', name: 'Cable Lateral Raise', category: 'shoulders', equipment: 'Cable Machine', videoUrl: demoSearchUrl('cable lateral raise'), sets: 3, reps: '12-15' },
  { id: 'machine-lateral-raise', name: 'Machine Lateral Raise', category: 'shoulders', equipment: 'Machine', videoUrl: demoSearchUrl('machine lateral raise'), sets: 3, reps: '12-15' },
  { id: 'rear-delt-cable-fly', name: 'Rear Delt Cable Fly', category: 'shoulders', equipment: 'Cable Machine', videoUrl: demoSearchUrl('rear delt cable fly'), sets: 3, reps: '12-15' },
  { id: 'reverse-pec-deck', name: 'Reverse Pec Deck', category: 'shoulders', equipment: 'Machine', videoUrl: demoSearchUrl('reverse pec deck rear delt'), sets: 3, reps: '12-15' },
  { id: 'rear-delt-db-fly', name: 'Bent-Over Rear Delt Fly', category: 'shoulders', equipment: 'Dumbbells', videoUrl: demoSearchUrl('bent over rear delt dumbbell fly'), sets: 3, reps: '12-15' },
  { id: 'db-shrug', name: 'Dumbbell Shrug', category: 'shoulders', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell shrug'), sets: 3, reps: '10-15' },

  // Biceps (added)
  { id: 'db-curl', name: 'Dumbbell Bicep Curl', category: 'arms', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell bicep curl'), sets: 3, reps: '10-12' },
  { id: 'ez-bar-curl', name: 'EZ-Bar Curl', category: 'arms', equipment: 'EZ-Bar', videoUrl: demoSearchUrl('ez bar curl'), sets: 3, reps: '8-12' },
  { id: 'incline-db-curl', name: 'Incline Dumbbell Curl', category: 'arms', equipment: 'Dumbbells', videoUrl: demoSearchUrl('incline dumbbell curl'), sets: 3, reps: '10-12' },
  { id: 'cable-curl', name: 'Cable Bicep Curl', category: 'arms', equipment: 'Cable Machine', videoUrl: demoSearchUrl('cable bicep curl'), sets: 3, reps: '10-15' },
  { id: 'bayesian-cable-curl', name: 'Bayesian Cable Curl', category: 'arms', equipment: 'Cable Machine', videoUrl: demoSearchUrl('bayesian cable curl'), sets: 3, reps: '10-15' },
  { id: 'machine-curl', name: 'Machine Bicep Curl', category: 'arms', equipment: 'Machine', videoUrl: demoSearchUrl('machine bicep curl'), sets: 3, reps: '10-12' },
  { id: 'concentration-curl', name: 'Concentration Curl', category: 'arms', equipment: 'Dumbbell', videoUrl: demoSearchUrl('concentration curl'), sets: 3, reps: '10-12' },

  // Forearms (added)
  { id: 'wrist-curl', name: 'Dumbbell Wrist Curl', category: 'arms', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell wrist curl'), sets: 3, reps: '12-20' },
  { id: 'reverse-wrist-curl', name: 'Reverse Wrist Curl', category: 'arms', equipment: 'Dumbbells', videoUrl: demoSearchUrl('reverse wrist curl'), sets: 3, reps: '12-20' },
  { id: 'reverse-curl', name: 'Reverse-Grip EZ-Bar Curl', category: 'arms', equipment: 'EZ-Bar', videoUrl: demoSearchUrl('reverse grip ez bar curl'), sets: 3, reps: '10-12' },
  { id: 'farmers-carry', name: 'Farmer\'s Carry', category: 'full_body', equipment: 'Dumbbells', videoUrl: demoSearchUrl('farmers carry walk'), sets: 3, reps: '30-45s' },
  { id: 'dead-hang', name: 'Dead Hang', category: 'arms', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('dead hang'), sets: 3, reps: '20-45s' },

  // Triceps (added)
  { id: 'rope-pushdown', name: 'Rope Pushdown', category: 'arms', equipment: 'Cable Machine', videoUrl: demoSearchUrl('rope tricep pushdown'), sets: 3, reps: '12-15' },
  { id: 'single-arm-pushdown', name: 'Single-Arm Cable Pushdown', category: 'arms', equipment: 'Cable Machine', videoUrl: demoSearchUrl('single arm cable tricep pushdown'), sets: 3, reps: '12-15' },
  { id: 'overhead-cable-extension', name: 'Overhead Cable Tricep Extension', category: 'arms', equipment: 'Cable Machine', videoUrl: demoSearchUrl('overhead cable tricep extension'), sets: 3, reps: '10-15' },
  { id: 'db-overhead-extension', name: 'Dumbbell Overhead Tricep Extension', category: 'arms', equipment: 'Dumbbell', videoUrl: demoSearchUrl('dumbbell overhead tricep extension'), sets: 3, reps: '10-12' },
  { id: 'single-arm-overhead-extension', name: 'Single-Arm Overhead Dumbbell Extension', category: 'arms', equipment: 'Dumbbell', videoUrl: demoSearchUrl('single arm overhead dumbbell tricep extension'), sets: 3, reps: '10-12' },
  { id: 'tricep-kickback', name: 'Dumbbell Tricep Kickback', category: 'arms', equipment: 'Dumbbell', videoUrl: demoSearchUrl('dumbbell tricep kickback'), sets: 3, reps: '12-15' },
  { id: 'bench-dip', name: 'Bench Dip', category: 'arms', equipment: 'Bodyweight', videoUrl: demoSearchUrl('bench dip'), sets: 3, reps: '10-15' },
  { id: 'machine-dip', name: 'Seated Dip Machine', category: 'arms', equipment: 'Machine', videoUrl: demoSearchUrl('seated dip machine'), sets: 3, reps: '10-12' },

  // Legs (added)
  { id: 'hack-squat', name: 'Hack Squat', category: 'legs', equipment: 'Machine', videoUrl: demoSearchUrl('hack squat machine'), sets: 4, reps: '8-12' },
  { id: 'smith-squat', name: 'Smith Machine Squat', category: 'legs', equipment: 'Smith Machine', videoUrl: demoSearchUrl('smith machine squat'), sets: 4, reps: '8-12' },
  { id: 'reverse-lunge', name: 'Dumbbell Reverse Lunge', category: 'legs', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell reverse lunge'), sets: 3, reps: '10-12' },
  { id: 'seated-leg-curl', name: 'Seated Leg Curl', category: 'legs', equipment: 'Machine', videoUrl: demoSearchUrl('seated leg curl'), sets: 3, reps: '10-15' },
  { id: 'nordic-curl', name: 'Nordic Hamstring Curl', category: 'legs', equipment: 'Bodyweight', videoUrl: demoSearchUrl('nordic hamstring curl'), sets: 3, reps: '4-8' },
  { id: 'db-rdl', name: 'Dumbbell Romanian Deadlift', category: 'glutes', equipment: 'Dumbbells', videoUrl: demoSearchUrl('dumbbell romanian deadlift'), sets: 3, reps: '8-12' },
  { id: 'single-leg-rdl', name: 'Single-Leg Romanian Deadlift', category: 'glutes', equipment: 'Dumbbell', videoUrl: demoSearchUrl('single leg romanian deadlift'), sets: 3, reps: '8-12' },
  { id: 'seated-calf-raise', name: 'Seated Calf Raise', category: 'legs', equipment: 'Machine', videoUrl: demoSearchUrl('seated calf raise'), sets: 3, reps: '12-20' },
  { id: 'single-leg-calf-raise', name: 'Single-Leg Calf Raise', category: 'legs', equipment: 'Bodyweight', videoUrl: demoSearchUrl('single leg calf raise'), sets: 3, reps: '12-20' },

  // Glutes (added)
  { id: 'hip-abduction', name: 'Hip Abduction Machine', category: 'glutes', equipment: 'Machine', videoUrl: demoSearchUrl('hip abduction machine'), sets: 3, reps: '12-20' },
  { id: 'cable-pull-through', name: 'Cable Pull-Through', category: 'glutes', equipment: 'Cable Machine', videoUrl: demoSearchUrl('cable pull through'), sets: 3, reps: '12-15' },
  { id: 'smith-hip-thrust', name: 'Smith Machine Hip Thrust', category: 'glutes', equipment: 'Smith Machine', videoUrl: demoSearchUrl('smith machine hip thrust'), sets: 3, reps: '8-12' },

  // Core (added)
  { id: 'hanging-knee-raise', name: 'Hanging Knee Raise', category: 'core', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('hanging knee raise'), sets: 3, reps: '10-15' },
  { id: 'reverse-crunch', name: 'Reverse Crunch', category: 'core', equipment: 'Bodyweight', videoUrl: demoSearchUrl('reverse crunch'), sets: 3, reps: '12-15' },
  { id: 'decline-sit-up', name: 'Decline Sit-Up', category: 'core', equipment: 'Decline Bench', videoUrl: demoSearchUrl('decline sit up'), sets: 3, reps: '10-15' },
  { id: 'cable-woodchopper', name: 'Cable Woodchopper', category: 'core', equipment: 'Cable Machine', videoUrl: demoSearchUrl('cable woodchopper'), sets: 3, reps: '10-12' },
  { id: 'pallof-press', name: 'Pallof Press', category: 'core', equipment: 'Cable Machine', videoUrl: demoSearchUrl('pallof press'), sets: 3, reps: '10-12' },

  // Cardio (added)
  { id: 'incline-walk', name: 'Incline Treadmill Walk', category: 'cardio', equipment: 'Treadmill', videoUrl: demoSearchUrl('incline treadmill walk'), notes: '20-30 min brisk walk, incline 8-12%' },
  { id: 'stair-climber', name: 'Stair Climber', category: 'cardio', equipment: 'Stair Climber', videoUrl: demoSearchUrl('stair climber machine'), notes: '15-20 min steady pace' },
  { id: 'elliptical', name: 'Elliptical', category: 'cardio', equipment: 'Elliptical', videoUrl: demoSearchUrl('elliptical machine'), notes: '20-30 min moderate pace' },

  // Calisthenics: push
  { id: 'wall-push-up', name: 'Wall Push-Up', category: 'chest', equipment: 'Bodyweight', videoUrl: demoSearchUrl('wall push up'), sets: 3, reps: '12-20' },
  { id: 'knee-push-up', name: 'Knee Push-Up', category: 'chest', equipment: 'Bodyweight', videoUrl: demoSearchUrl('knee push up'), sets: 3, reps: '10-20' },
  { id: 'diamond-push-up', name: 'Diamond Push-Up', category: 'chest', equipment: 'Bodyweight', videoUrl: demoSearchUrl('diamond push up'), sets: 3, reps: '8-15' },
  { id: 'archer-push-up', name: 'Archer Push-Up', category: 'chest', equipment: 'Bodyweight', videoUrl: demoSearchUrl('archer push up'), sets: 3, reps: '6-12' },
  { id: 'pseudo-planche-push-up', name: 'Pseudo Planche Push-Up', category: 'chest', equipment: 'Bodyweight', videoUrl: demoSearchUrl('pseudo planche push up'), sets: 3, reps: '6-10' },
  { id: 'one-arm-push-up', name: 'One-Arm Push-Up', category: 'chest', equipment: 'Bodyweight', videoUrl: demoSearchUrl('one arm push up progression'), sets: 3, reps: '3-8' },

  // Calisthenics: dips
  { id: 'negative-dip', name: 'Negative Dip', category: 'chest', equipment: 'Parallel Bars', videoUrl: demoSearchUrl('negative dips'), sets: 3, reps: '4-8' },
  { id: 'straight-bar-dip', name: 'Straight Bar Dip', category: 'chest', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('straight bar dip'), sets: 3, reps: '5-10' },
  { id: 'ring-dip', name: 'Ring Dip', category: 'chest', equipment: 'Rings', videoUrl: demoSearchUrl('ring dip'), sets: 3, reps: '4-10' },

  // Calisthenics: pull
  { id: 'scapular-pull-up', name: 'Scapular Pull-Up', category: 'back', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('scapular pull up'), sets: 3, reps: '8-12' },
  { id: 'australian-row', name: 'Australian Row (Inverted Row)', category: 'back', equipment: 'Low Bar', videoUrl: demoSearchUrl('australian inverted row'), sets: 3, reps: '8-15' },
  { id: 'negative-pull-up', name: 'Negative Pull-Up', category: 'back', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('negative pull up'), sets: 3, reps: '4-8' },
  { id: 'chest-to-bar-pull-up', name: 'Chest-to-Bar Pull-Up', category: 'back', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('chest to bar pull up'), sets: 3, reps: '4-10' },
  { id: 'archer-pull-up', name: 'Archer Pull-Up', category: 'back', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('archer pull up'), sets: 3, reps: '3-8' },
  { id: 'negative-muscle-up', name: 'Negative Muscle-Up', category: 'back', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('negative muscle up'), sets: 3, reps: '3-5' },
  { id: 'muscle-up', name: 'Muscle-Up', category: 'back', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('bar muscle up tutorial'), sets: 3, reps: '1-5' },
  { id: 'tuck-front-lever', name: 'Tuck Front Lever', category: 'back', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('tuck front lever'), sets: 4, reps: '8-15s' },
  { id: 'adv-tuck-front-lever', name: 'Advanced Tuck Front Lever', category: 'back', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('advanced tuck front lever'), sets: 4, reps: '8-15s' },
  { id: 'front-lever', name: 'Front Lever', category: 'back', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('full front lever'), sets: 4, reps: '5-10s' },

  // Calisthenics: handstand and planche
  { id: 'pike-push-up', name: 'Pike Push-Up', category: 'shoulders', equipment: 'Bodyweight', videoUrl: demoSearchUrl('pike push up'), sets: 3, reps: '6-12' },
  { id: 'elevated-pike-push-up', name: 'Elevated Pike Push-Up', category: 'shoulders', equipment: 'Box', videoUrl: demoSearchUrl('elevated pike push up'), sets: 3, reps: '5-10' },
  { id: 'wall-handstand-hold', name: 'Wall Handstand Hold', category: 'shoulders', equipment: 'Wall', videoUrl: demoSearchUrl('wall handstand hold'), sets: 3, reps: '20-45s' },
  { id: 'wall-handstand-push-up', name: 'Wall Handstand Push-Up', category: 'shoulders', equipment: 'Wall', videoUrl: demoSearchUrl('wall handstand push up'), sets: 3, reps: '3-8' },
  { id: 'freestanding-handstand', name: 'Freestanding Handstand', category: 'shoulders', equipment: 'Bodyweight', videoUrl: demoSearchUrl('freestanding handstand'), sets: 5, reps: '10-30s' },
  { id: 'planche-lean', name: 'Planche Lean', category: 'shoulders', equipment: 'Bodyweight', videoUrl: demoSearchUrl('planche lean'), sets: 4, reps: '15-30s' },
  { id: 'tuck-planche', name: 'Tuck Planche', category: 'shoulders', equipment: 'Parallel Bars', videoUrl: demoSearchUrl('tuck planche'), sets: 4, reps: '8-15s' },

  // Calisthenics: legs
  { id: 'air-squat', name: 'Bodyweight Squat', category: 'legs', equipment: 'Bodyweight', videoUrl: demoSearchUrl('bodyweight squat'), sets: 3, reps: '15-25' },
  { id: 'split-squat', name: 'Bodyweight Split Squat', category: 'legs', equipment: 'Bodyweight', videoUrl: demoSearchUrl('bodyweight split squat'), sets: 3, reps: '10-15/leg' },
  { id: 'assisted-pistol-squat', name: 'Assisted Pistol Squat', category: 'legs', equipment: 'Bodyweight', videoUrl: demoSearchUrl('assisted pistol squat'), sets: 3, reps: '5-10/leg' },
  { id: 'pistol-squat', name: 'Pistol Squat', category: 'legs', equipment: 'Bodyweight', videoUrl: demoSearchUrl('pistol squat'), sets: 3, reps: '3-8/leg' },
  { id: 'shrimp-squat', name: 'Shrimp Squat', category: 'legs', equipment: 'Bodyweight', videoUrl: demoSearchUrl('shrimp squat'), sets: 3, reps: '3-8/leg' },
  { id: 'jump-squat', name: 'Jump Squat', category: 'legs', equipment: 'Bodyweight', videoUrl: demoSearchUrl('jump squat'), sets: 3, reps: '10-15' },
  { id: 'single-leg-glute-bridge', name: 'Single-Leg Glute Bridge', category: 'glutes', equipment: 'Bodyweight', videoUrl: demoSearchUrl('single leg glute bridge'), sets: 3, reps: '10-15/leg' },

  // Calisthenics: core
  { id: 'hollow-body-hold', name: 'Hollow Body Hold', category: 'core', equipment: 'Bodyweight', videoUrl: demoSearchUrl('hollow body hold'), sets: 3, reps: '20-40s' },
  { id: 'tuck-l-sit', name: 'Tuck L-Sit', category: 'core', equipment: 'Parallel Bars', videoUrl: demoSearchUrl('tuck l sit'), sets: 3, reps: '10-20s' },
  { id: 'l-sit', name: 'L-Sit', category: 'core', equipment: 'Parallel Bars', videoUrl: demoSearchUrl('l sit tutorial'), sets: 3, reps: '10-20s' },
  { id: 'toes-to-bar', name: 'Toes-to-Bar', category: 'core', equipment: 'Pull-Up Bar', videoUrl: demoSearchUrl('toes to bar'), sets: 3, reps: '6-12' },
  { id: 'dragon-flag', name: 'Dragon Flag', category: 'core', equipment: 'Bench', videoUrl: demoSearchUrl('dragon flag'), sets: 3, reps: '3-8' },
];

export function findExercise(id: string): Exercise | undefined {
  return EXERCISE_LIBRARY.find((e) => e.id === id);
}
