// Study B record rules shared by the browser (src/study-b), the Vercel Functions (api/study-b*.js) and the tests:
// the assignment table, stage order, canonical JSON for checksums, how far a record has got, and the server's
// allowlist. Plain JavaScript so Node can import it without a build.
export const SCHEMA = 'nudge-study-b/1';

// Participant codes and their fixed assignment: [code, sequence, baseline order, preference display order].
// Main codes are permuted blocks of four from a fixed seed (621): each block M01–M04, M05–M08 … holds all four
// sequences, so 5 per sequence, 10/10 baseline orders and 10/10 preference orders.
export const ASSIGNMENTS = [
  ['M01', 'A1', 'AB', 'nudge_first'], ['M02', 'A2', 'BA', 'chatgpt_first'], ['M03', 'B2', 'BA', 'chatgpt_first'], ['M04', 'B1', 'AB', 'nudge_first'],
  ['M05', 'A1', 'BA', 'nudge_first'], ['M06', 'B2', 'AB', 'chatgpt_first'], ['M07', 'A2', 'AB', 'chatgpt_first'], ['M08', 'B1', 'BA', 'nudge_first'],
  ['M09', 'A1', 'AB', 'chatgpt_first'], ['M10', 'B2', 'BA', 'nudge_first'], ['M11', 'B1', 'AB', 'chatgpt_first'], ['M12', 'A2', 'BA', 'nudge_first'],
  ['M13', 'A1', 'BA', 'chatgpt_first'], ['M14', 'B1', 'BA', 'chatgpt_first'], ['M15', 'A2', 'AB', 'nudge_first'], ['M16', 'B2', 'AB', 'nudge_first'],
  ['M17', 'A2', 'BA', 'chatgpt_first'], ['M18', 'A1', 'AB', 'nudge_first'], ['M19', 'B2', 'BA', 'chatgpt_first'], ['M20', 'B1', 'AB', 'nudge_first'],
  ['P01', 'B2', 'AB', 'nudge_first'], ['P02', 'B1', 'BA', 'nudge_first'], ['P03', 'A1', 'AB', 'chatgpt_first'], ['P04', 'A2', 'BA', 'chatgpt_first'], ['P05', 'A1', 'AB', 'nudge_first'],
  ['QA1', 'A1', 'AB', 'nudge_first'], ['QA2', 'A2', 'BA', 'chatgpt_first'], ['QA3', 'B1', 'AB', 'chatgpt_first'], ['QA4', 'B2', 'BA', 'nudge_first'],
];
export const RUN_TYPES = { M: 'main', P: 'pilot', Q: 'qa' };

export const STAGES = ['welcome', 'baseline_1', 'baseline_2', 'tool1_intro', 'tool1', 'post1', 'tool2_intro', 'tool2', 'post2', 'preference', 'done'];
// Stages whose time is measured (pilot and QA only; see `durations`).
export const TIMED_STAGES = STAGES.slice(0, -1);
export const FORMS = ['a_pre', 'b_pre', 'a_post', 'b_post'];
const LETTERS = ['A', 'B', 'C', 'D'];

/** Canonical JSON (keys sorted), so the same record always hashes the same in the browser, the server and scripts. */
export const canonical = value => Array.isArray(value) ? `[${value.map(canonical).join(',')}]`
  : value && typeof value === 'object' ? `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`
  : JSON.stringify(value);

/** A session only moves forward: replaced, completed and stopped turn on, the stage advances, answers are added. */
export const progress = r => [r.replaced, r.completed, r.stopped].reduce((n, on) => n * 2 + (on ? 1 : 0), 0) * 1000
  + STAGES.indexOf(r.stage) * 20 + FORMS.reduce((n, form) => n + r[`${form}_answers`].filter(Boolean).length, 0);

const FIELDS = ['schema', 'participant_id', 'session_id', 'run_type', 'sequence', 'baseline_topic_order', 'preference_display_order', 'eligible', 'stage',
  'stopped', 'completed', 'replaced', 'a_pre_answers', 'b_pre_answers', 'a_post_answers', 'b_post_answers', 'tool1_completed', 'tool2_completed', 'final_choice', 'durations'];
const SESSION_ID = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/;
const fail = (error, status = 422) => ({ ok: false, status, error });

/**
 * The server's allowlist: exactly the record fields, values of the right kind, and the assignment that belongs to the
 * code (a forged sequence or run type is refused). Durations are accepted for pilot and QA records only.
 * @returns {{ ok: true, record: object } | { ok: false, status: number, error: string }}
 */
export function validateRecord(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return fail('unexpected record');
  const keys = Object.keys(r);
  if (!keys.every(k => FIELDS.includes(k)) || FIELDS.some(k => k !== 'durations' && !keys.includes(k))) return fail('unexpected record fields');
  if (r.schema !== SCHEMA) return fail('unknown schema');
  const assignment = ASSIGNMENTS.find(row => row[0] === r.participant_id);
  if (!assignment) return fail('unknown participant code');
  if (r.run_type !== RUN_TYPES[assignment[0][0]] || r.sequence !== assignment[1] || r.baseline_topic_order !== assignment[2] || r.preference_display_order !== assignment[3]) return fail('assignment does not match the code');
  if (!SESSION_ID.test(String(r.session_id))) return fail('invalid session');
  if (![true, false, null].includes(r.eligible)) return fail('invalid eligibility');
  if (!STAGES.includes(r.stage)) return fail('invalid stage');
  if (['stopped', 'completed', 'replaced', 'tool1_completed', 'tool2_completed'].some(k => typeof r[k] !== 'boolean')) return fail('invalid flag');
  if (FORMS.some(form => !Array.isArray(r[`${form}_answers`]) || r[`${form}_answers`].length !== 4 || r[`${form}_answers`].some(a => a !== null && !LETTERS.includes(a)))) return fail('invalid answers');
  if (![null, 'nudge', 'chatgpt'].includes(r.final_choice)) return fail('invalid preference');
  if (r.completed && (r.stage !== 'done' || r.final_choice === null)) return fail('inconsistent completion');
  const durations = r.durations ?? null;
  if (durations !== null) {
    if (r.run_type === 'main') return fail('durations are not collected for main participants');
    if (typeof durations !== 'object' || Array.isArray(durations) || !Object.entries(durations).every(([k, v]) => TIMED_STAGES.includes(k) && Number.isInteger(v) && v >= 0 && v <= 86400)) return fail('invalid durations');
  }
  const record = Object.fromEntries(FIELDS.map(k => [k, k === 'durations' ? (durations === null ? null : { ...durations }) : r[k]]));
  FORMS.forEach(form => { record[`${form}_answers`] = [...r[`${form}_answers`]]; });
  return { ok: true, record };
}
