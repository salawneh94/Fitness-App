// The changes the coach can propose. Nothing here runs on the server: a tool call comes back to
// the app as a card the person confirms ("Apply"), and the app makes the change to their plan.
// Plain data with no imports, so the shared package's tests can check the app handles each one.

const DAY = { type: 'string', enum: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], description: 'The day of the plan this is about.' };
const REASON = { type: 'string', description: 'One short sentence for the confirmation card: why this change.' };
const EXERCISE = (what: string) => ({ type: 'string', description: `${what} — an id from the exercise catalog in the system prompt.` });

export const COACH_TOOLS = [
  {
    name: 'swap_exercise',
    description: 'Propose replacing one exercise in a day of the plan with another from the catalog — for an injury workaround, missing equipment, or a preference. The sets and reps stay.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['day', 'from_exercise_id', 'to_exercise_id', 'reason'],
      properties: { day: DAY, from_exercise_id: EXERCISE('The exercise to take out'), to_exercise_id: EXERCISE('The exercise to put in'), reason: REASON },
    },
  },
  {
    name: 'add_exercise',
    description: 'Propose adding an exercise from the catalog to an existing training day of the plan.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['day', 'exercise_id', 'sets', 'reps', 'reason'],
      properties: {
        day: DAY,
        exercise_id: EXERCISE('The exercise to add'),
        sets: { type: 'integer', description: 'Working sets, 1 to 6.' },
        reps: { type: 'string', description: 'A rep range such as "8-12", or seconds for a hold such as "30-45".' },
        reason: REASON,
      },
    },
  },
  {
    name: 'remove_exercise',
    description: 'Propose removing an exercise from a day of the plan.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['day', 'exercise_id', 'reason'],
      properties: { day: DAY, exercise_id: EXERCISE('The exercise to remove'), reason: REASON },
    },
  },
  {
    name: 'edit_exercise',
    description: 'Propose new sets, rep range and/or rest for one exercise in a day of the plan. Give only what changes; use null for the rest.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['day', 'exercise_id', 'sets', 'reps', 'rest_sec', 'reason'],
      properties: {
        day: DAY,
        exercise_id: EXERCISE('The exercise to change'),
        sets: { anyOf: [{ type: 'integer' }, { type: 'null' }], description: 'New working sets, 1 to 6, or null to keep.' },
        reps: { anyOf: [{ type: 'string' }, { type: 'null' }], description: 'New rep range like "6-10", or null to keep.' },
        rest_sec: { anyOf: [{ type: 'integer' }, { type: 'null' }], description: 'New rest between sets in seconds, 30 to 300, or null to keep.' },
        reason: REASON,
      },
    },
  },
  {
    name: 'shorten_session',
    description: "Propose fitting a day's session into fewer minutes: rests are shortened first, then accessory work is cut, keeping the main lifts.",
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['day', 'minutes', 'reason'],
      properties: { day: DAY, minutes: { type: 'integer', description: 'Session length to fit, 15 to 120.' }, reason: REASON },
    },
  },
] as const;

export type CoachToolName = (typeof COACH_TOOLS)[number]['name'];
