// Study B record rules shared by the browser (src/study-b), the Vercel Functions (api/study-b*.js) and the tests:
// the assignment table, stage order, canonical JSON for checksums, how far a record has got, and the server's
// allowlist. Plain JavaScript so Node can import it without a build.
// Schema 2 adds the public link (entry, slot) and attempt history (attempt, restart_reason, prior_baseline_seen,
// prior_exposure). Still no timestamps, clickstream or chat content (protocol §7).
export const SCHEMA = 'nudge-study-b/2';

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
// On the public release, main participants come only through the public link (one allocation channel); the M01–M20
// rows become its first 20 slots. Pilot (P) and QA codes keep their own links.
export const MAIN_BY_CODE = false;

// ── Public link: anonymous IDs and the allocation list ──
// IDs: "B-" and 8 characters (Crockford base32, no I, L, O, U). Slots are handed out in order by the server.
export const PUBLIC_ID = /^B-[0-9A-HJKMNP-TV-Z]{8}$/;
// Public-link allocations that were never participants, excluded from every count and analysis. The stored data is
// left as it is.
export const TEST_ALLOCATIONS = {
  'B-VZAYN5RJ': 'production slot 1 (A2), taken by a deployment check on 2026-11-25; no record',
};
export const MAX_SLOTS = 200; // a hard ceiling; the recruitment cap itself is configured on the server (STUDY_B_SLOTS)
const MAIN = ASSIGNMENTS.filter(row => row[0].startsWith('M'));
const BLOCK = 4, ROUND = MAIN.length; // 5 blocks of 4 per round of 20 slots

// Small seeded PRNG (mulberry32), so the browser, the server and the scripts compute the same list.
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (list, next) => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
const mirror = ([code, sequence, baseline, preference]) => [code, sequence, baseline === 'AB' ? 'BA' : 'AB', preference === 'nudge_first' ? 'chatgpt_first' : 'nudge_first'];

// Each round of 20 slots reuses the M01–M20 blocks: the same four rows per block, so every block of four slots holds
// all four sequences. Within each block the order is shuffled (seed 621 + round), so the first arrival of a block
// isn't predictable (in the M01–M20 table A1 comes first in four of five blocks). From the second round on, the
// block order is shuffled too, and odd rounds swap both orders (AB↔BA, Nudge↔ChatGPT first), so after 40 slots each
// sequence has 5 of each baseline order and 5 of each preference order.
const rounds = new Map();
function round(r) {
  if (!rounds.has(r)) {
    const next = rng(621 + r);
    const blocks = Array.from({ length: ROUND / BLOCK }, (_, b) => MAIN.slice(b * BLOCK, b * BLOCK + BLOCK));
    const ordered = r === 0 ? blocks : shuffle(blocks, next);
    rounds.set(r, ordered.flatMap(block => shuffle(block, next)).map(row => (r % 2 ? mirror(row) : row)));
  }
  return rounds.get(r);
}
/** The assignment for public slot n (1-based): { sequence, baseline_topic_order, preference_display_order, block, source }. */
export function allocationFor(slot) {
  if (!Number.isInteger(slot) || slot < 1 || slot > MAX_SLOTS) return null;
  const [source, sequence, baseline_topic_order, preference_display_order] = round(Math.floor((slot - 1) / ROUND))[(slot - 1) % ROUND];
  return { sequence, baseline_topic_order, preference_display_order, block: Math.floor((slot - 1) / BLOCK) + 1, source };
}

// ── Attempts ──
// Why a later attempt exists: the participant started over before using either tool, a QA restart, or a researcher
// restart. Earlier attempts are kept (replaced: true).
export const RESTART_REASONS = ['before_exposure', 'qa', 'researcher'];
/** The tool periods a record has started ("nudge:A" …); exposure begins on "Start with <tool>". */
export function exposureOf(r) {
  const nudgeFirst = r.sequence[0] === 'A', first = r.sequence[1] === '1' ? 'A' : 'B', second = first === 'A' ? 'B' : 'A';
  const at = STAGES_INDEX(r.stage);
  return [...(at >= STAGES_INDEX('tool1') ? [`${nudgeFirst ? 'nudge' : 'chatgpt'}:${first}`] : []),
    ...(at >= STAGES_INDEX('tool2') ? [`${nudgeFirst ? 'chatgpt' : 'nudge'}:${second}`] : [])];
}
const EXPOSURES = ['nudge:A', 'nudge:B', 'chatgpt:A', 'chatgpt:B'];

/** One status per record, derived from its fields (no timestamps): test, qa, superseded, withdrawn, completed or incomplete. */
export const statusOf = r => TEST_ALLOCATIONS[r.participant_id] ? 'test' : r.run_type === 'qa' ? 'qa' : r.replaced ? 'superseded' : r.stopped ? 'withdrawn' : r.completed ? 'completed' : 'incomplete';

export const STAGES = ['welcome', 'baseline_1', 'baseline_2', 'tool1_intro', 'tool1', 'post1', 'tool2_intro', 'tool2', 'post2', 'preference', 'done'];
// Stages whose time is measured (pilot and QA only; see `durations`).
export const TIMED_STAGES = STAGES.slice(0, -1);
export const FORMS = ['a_pre', 'b_pre', 'a_post', 'b_post'];
const STAGES_INDEX = stage => STAGES.indexOf(stage);
const LETTERS = ['A', 'B', 'C', 'D'];

/** Canonical JSON (keys sorted), so the same record always hashes the same in the browser, the server and scripts. */
export const canonical = value => Array.isArray(value) ? `[${value.map(canonical).join(',')}]`
  : value && typeof value === 'object' ? `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`
  : JSON.stringify(value);

/** A session only moves forward: replaced, completed and stopped turn on, the stage advances, answers are added. */
export const progress = r => [r.replaced, r.completed, r.stopped].reduce((n, on) => n * 2 + (on ? 1 : 0), 0) * 1000
  + STAGES.indexOf(r.stage) * 20 + FORMS.reduce((n, form) => n + r[`${form}_answers`].filter(Boolean).length, 0);

const FIELDS = ['schema', 'participant_id', 'session_id', 'entry', 'slot', 'attempt', 'restart_reason', 'prior_baseline_seen', 'prior_exposure', 'run_type', 'sequence',
  'baseline_topic_order', 'preference_display_order', 'eligible', 'stage', 'stopped', 'completed', 'replaced', 'a_pre_answers', 'b_pre_answers', 'a_post_answers', 'b_post_answers',
  'tool1_completed', 'tool2_completed', 'final_choice', 'durations'];
const SESSION_ID = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/;
const fail = (error, status = 422) => ({ ok: false, status, error });

/**
 * The server's allowlist: exactly the record fields, values of the right kind, and the assignment that belongs to the
 * code or the public slot (a forged sequence or run type is refused). Public records are also checked against their
 * signed allocation by api/study-b.js. Durations are accepted for pilot and QA records only.
 * @returns {{ ok: true, record: object } | { ok: false, status: number, error: string }}
 */
export function validateRecord(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return fail('unexpected record');
  const keys = Object.keys(r);
  if (!keys.every(k => FIELDS.includes(k)) || FIELDS.some(k => k !== 'durations' && !keys.includes(k))) return fail('unexpected record fields');
  if (r.schema !== SCHEMA) return fail('unknown schema');
  if (r.entry === 'public') {
    const slot = allocationFor(r.slot);
    if (!PUBLIC_ID.test(String(r.participant_id)) || !slot) return fail('invalid public participant');
    if (r.run_type !== 'main' || r.sequence !== slot.sequence || r.baseline_topic_order !== slot.baseline_topic_order || r.preference_display_order !== slot.preference_display_order) return fail('assignment does not match the slot');
  } else if (r.entry === 'code') {
    const assignment = ASSIGNMENTS.find(row => row[0] === r.participant_id);
    if (!assignment || r.slot !== null) return fail('unknown participant code');
    if (RUN_TYPES[assignment[0][0]] === 'main' && !MAIN_BY_CODE) return fail('main participants use the public link');
    if (r.run_type !== RUN_TYPES[assignment[0][0]] || r.sequence !== assignment[1] || r.baseline_topic_order !== assignment[2] || r.preference_display_order !== assignment[3]) return fail('assignment does not match the code');
  } else return fail('invalid entry');
  if (!Number.isInteger(r.attempt) || r.attempt < 1 || r.attempt > 20) return fail('invalid attempt');
  if (typeof r.prior_baseline_seen !== 'boolean' || !Array.isArray(r.prior_exposure) || r.prior_exposure.length > 4 || r.prior_exposure.some(e => !EXPOSURES.includes(e)) || new Set(r.prior_exposure).size !== r.prior_exposure.length) return fail('invalid attempt history');
  if (r.attempt === 1 ? (r.restart_reason !== null || r.prior_baseline_seen || r.prior_exposure.length) : !RESTART_REASONS.includes(r.restart_reason)) return fail('invalid attempt history');
  if ((r.restart_reason === 'before_exposure' && r.prior_exposure.length) || (r.restart_reason === 'qa' && r.run_type !== 'qa')) return fail('invalid restart');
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
  record.prior_exposure = [...r.prior_exposure];
  return { ok: true, record };
}
