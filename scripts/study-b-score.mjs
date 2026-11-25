// Study B offline scoring (protocol v2.1 §6–8). Researcher-only: the answer key never ships with the app. It
// lives in a private file outside the repo, created once from the protocol's §6 table.
//
//   node scripts/study-b-score.mjs --init-key docs/Nudge_Experiments_2_3_Protocol_for_Claude.md
//   node scripts/study-b-score.mjs --self-test
//   node scripts/study-b-score.mjs [--key FILE] [--out DIR] [--primary nudge-first|all-nudge] FILE.json …
//
// Key file: --key, else ~/.config/nudge-study/study-b-answer-key.json (written with owner-only permissions).
// Inputs are Study B JSON exports (participant end-page files, researcher "Download all" files and the central
// export from scripts/study-b-export.mjs), merged by session. Pilot and QA records carry stage durations; the
// report lists each pilot session's minutes against the team's working estimate of 15–20 (tools up to 4 minutes each). Writes DIR/study-b-scored-<date>.csv (one row per session) and DIR/study-b-report-<date>.md
// (default DIR: study-exports/, which git ignores). The report never labels #12 or #20 "holds"/"breaks".
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TEST_ALLOCATIONS } from '../src/study-b/record-core.js';

// Schema 2 (the public release) adds entry, slot and attempt history; schema 1 files from earlier runs are still read,
// as single first attempts from a code link.
const SCHEMAS = ['nudge-study-b/2', 'nudge-study-b/1'];
const V1_DEFAULTS = { entry: 'code', slot: null, attempt: 1, restart_reason: null, prior_baseline_seen: false, prior_exposure: [] };
const statusOf = r => TEST_ALLOCATIONS[r.participant_id] ? 'test' : r.run_type === 'qa' ? 'qa' : r.replaced ? 'superseded' : r.stopped ? 'withdrawn' : r.completed ? 'completed' : 'incomplete';
const FORMS = ['a_pre', 'b_pre', 'a_post', 'b_post'];
const LETTERS = ['A', 'B', 'C', 'D'];
const STAGES = ['welcome', 'baseline_1', 'baseline_2', 'tool1_intro', 'tool1', 'post1', 'tool2_intro', 'tool2', 'post2', 'preference', 'done'];
// Planned participants per run, from src/study-b/allocation.ts (Nudge-first = sequences A1 and A2).
const PLANNED = { main: { all: 20, nudgeFirst: 10 }, pilot: { all: 5, nudgeFirst: 3 } };
const DEFAULT_KEY = path.join(os.homedir(), '.config', 'nudge-study', 'study-b-answer-key.json');

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const flag = name => args.includes(`--${name}`);
const valueFlags = new Set(['--key', '--out', '--primary', '--init-key']);
const inputs = args.filter((a, i) => !a.startsWith('--') && !valueFlags.has(args[i - 1]));
const keyPath = option('key') ?? DEFAULT_KEY;
const fail = message => { console.error(`study-b-score: ${message}`); process.exit(1); };

// ── The private key ──
function initKey(protocolPath) {
  const text = fs.readFileSync(protocolPath, 'utf8');
  const keys = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^\|\s*\*\*(A-PRE|A-POST|B-PRE|B-POST)\*\*\s*\|\s*\*\*([A-D])\*\*\s*\|\s*\*\*([A-D])\*\*\s*\|\s*\*\*([A-D])\*\*\s*\|\s*\*\*([A-D])\*\*\s*\|/);
    if (m) keys[m[1].toLowerCase().replace('-', '_')] = m.slice(2, 6);
  }
  if (FORMS.some(form => !keys[form])) fail(`couldn't find all four forms in the §6 answer-key table of ${protocolPath}`);
  fs.mkdirSync(path.dirname(keyPath), { recursive: true, mode: 0o700 });
  fs.writeFileSync(keyPath, JSON.stringify({ schema: 'nudge-study-b-key/1', source: path.basename(protocolPath), keys }, null, 2) + '\n', { mode: 0o600 });
  fs.chmodSync(keyPath, 0o600);
  console.log(`Wrote the Study B answer key (4 forms × 4 questions) to ${keyPath}, readable only by you.`);
}

function loadKey() {
  if (!fs.existsSync(keyPath)) fail(`no answer key at ${keyPath}. Create it with --init-key <protocol.md>.`);
  const { keys } = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  for (const form of FORMS) if (!Array.isArray(keys?.[form]) || keys[form].length !== 4 || keys[form].some(l => !LETTERS.includes(l))) fail(`the key file is missing a valid ${form} key`);
  return keys;
}

// ── Records ──
const canonical = value => Array.isArray(value) ? `[${value.map(canonical).join(',')}]`
  : value && typeof value === 'object' ? `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`
  : JSON.stringify(value);
const sha256 = record => crypto.createHash('sha256').update(canonical(record)).digest('hex');

function periods(sequence) {
  const nudgeFirst = sequence[0] === 'A';
  const first = sequence[1] === '1' ? 'A' : 'B';
  const second = first === 'A' ? 'B' : 'A';
  return [{ tool: nudgeFirst ? 'nudge' : 'chatgpt', topic: first }, { tool: nudgeFirst ? 'chatgpt' : 'nudge', topic: second }];
}
const formOf = (topic, phase) => `${topic.toLowerCase()}_${phase}`;

// A form counts only once it was submitted, which the stage shows (a stopped session keeps the stage it stopped at).
function submittedForms(r) {
  const at = STAGES.indexOf(r.stage);
  const [b1, b2] = r.baseline_topic_order === 'AB' ? ['a_pre', 'b_pre'] : ['b_pre', 'a_pre'];
  const [p1, p2] = periods(r.sequence).map(p => formOf(p.topic, 'post'));
  return { [b1]: at > 1, [b2]: at > 2, [p1]: at > 5, [p2]: at > 8 };
}

function scoreRecord(r, keys) {
  const submitted = submittedForms(r);
  const score = form => (submitted[form] ? r[`${form}_answers`].reduce((sum, answer, i) => sum + (answer === keys[form][i] ? 1 : 0), 0) : null);
  const scores = Object.fromEntries(FORMS.map(form => [form, score(form)]));
  const gain = topic => { const pre = scores[formOf(topic, 'pre')], post = scores[formOf(topic, 'post')]; return pre === null || post === null ? null : post - pre; };
  const [p1, p2] = periods(r.sequence);
  const nudge = p1.tool === 'nudge' ? p1 : p2;
  const nudgePost = formOf(nudge.topic, 'post');
  return {
    scores, submitted, a_gain: gain('A'), b_gain: gain('B'),
    nudge_first: p1.tool === 'nudge', nudge_topic: nudge.topic, nudge_gain: gain(nudge.topic),
    nudge_post_q4_correct: submitted[nudgePost] ? r[`${nudgePost}_answers`][3] === keys[nudgePost][3] : null,
    first_tool: p1.tool, first_gain: gain(p1.topic),
  };
}

// A session only moves forward: replaced, completed and stopped turn on, the stage advances, answers are added.
const progress = r => [r.replaced, r.completed, r.stopped].reduce((n, on) => n * 2 + (on ? 1 : 0), 0) * 1000
  + STAGES.indexOf(r.stage) * 20 + FORMS.reduce((n, form) => n + r[`${form}_answers`].filter(Boolean).length, 0);

function readRecords(files) {
  const bySession = new Map(), issues = [], allocations = new Map();
  for (const file of files) {
    let data;
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { issues.push(`${file}: not readable JSON`); continue; }
    const records = Array.isArray(data?.records) ? data.records : SCHEMAS.includes(data?.schema) && data.session_id ? [data] : null;
    if (!records) { issues.push(`${file}: not a Study B export`); continue; }
    // The central export also lists the public link's allocations (assigned slots, started or not).
    for (const a of Array.isArray(data?.allocations) ? data.allocations : []) allocations.set(a.slot, a);
    for (const raw of records) {
      if (!SCHEMAS.includes(raw.schema)) { issues.push(`${file}: a record with schema ${raw.schema}`); continue; }
      const { checksum, status: _status, ...stored } = raw;
      const checksum_ok = checksum === sha256(stored);
      const record = { ...V1_DEFAULTS, ...stored };
      const copy = { record, checksum_ok, file: path.basename(file) };
      const seen = bySession.get(record.session_id);
      // The same session in several files: identical copies merge; otherwise keep the later state and say so.
      if (!seen) bySession.set(record.session_id, copy);
      else if (canonical(seen.record) !== canonical(record)) {
        issues.push(`session ${record.session_id.slice(0, 8)} (${record.participant_id}) differs between ${seen.file} and ${copy.file}; kept the later state`);
        if (progress(record) > progress(seen.record)) bySession.set(record.session_id, copy);
      }
    }
  }
  return { entries: [...bySession.values()], issues, allocations: [...allocations.values()].sort((a, b) => a.slot - b.slot) };
}

// ── Report ──
const pct = (n, d) => (d ? `${n}/${d} (${Math.round((n / d) * 100)}%)` : `${n}/0 (no data)`);
const mean = values => { const v = values.filter(x => x !== null); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : '—'; };

// Primary analysis: counted records from a first clean attempt (no earlier baseline or tool). The supplementary
// analysis adds the later attempts, whose participants had already seen the baseline questions once.
function analyse(rows, runType, { supplementary = false } = {}) {
  const mine = rows.filter(r => r.run_type === runType);
  const valid = mine.filter(r => r.included && (supplementary || r.clean_attempt));
  const lines = [];
  const planned = PLANNED[runType];
  lines.push(`Records: ${mine.length} (analysable: ${valid.length}); planned participants: ${planned.all}`);
  lines.push(`Started (eligible): ${valid.length} · completed: ${valid.filter(r => r.completed).length} · stopped: ${valid.filter(r => r.stopped).length}`);
  lines.push(`By sequence: ${['A1', 'A2', 'B1', 'B2'].map(s => `${s} ${valid.filter(r => r.sequence === s).length}`).join(' · ')}`);
  // #12
  const pref = valid.filter(r => r.final_choice);
  const nudgeChoices = pref.filter(r => r.final_choice === 'nudge').length;
  const byFirst = first => { const g = pref.filter(r => r.nudge_first === first); return pct(g.filter(r => r.final_choice === 'nudge').length, g.length); };
  lines.push('', '### Experiment 2 (#12): stated preference');
  lines.push(`Nudge choices / valid preference responses: ${pct(nudgeChoices, pref.length)}`);
  lines.push(`Attrition-sensitive, Nudge choices / ${planned.all} planned: ${pct(nudgeChoices, planned.all)}`);
  lines.push(`Nudge-first: ${byFirst(true)} · ChatGPT-first: ${byFirst(false)}`);
  lines.push(`No preference recorded: ${valid.length - pref.length}`);
  // #20
  const pairs = group => group.filter(r => r.nudge_gain !== null);
  const improved = group => pairs(group).filter(r => r.nudge_gain >= 1).length;
  const nudgeFirst = valid.filter(r => r.nudge_first);
  lines.push('', '### Experiment 3 (#20): Nudge-topic gain ≥ 1 (multiple-choice recognition, not a written explanation)');
  lines.push(`Candidate primary, protocol v2.1 (Nudge-first, A1+A2): ${pct(improved(nudgeFirst), pairs(nudgeFirst).length)} · conservative, missing as non-success: ${pct(improved(nudgeFirst), planned.nudgeFirst)}`);
  lines.push(`Candidate primary, Card 2.2 (all Nudge exposures): ${pct(improved(valid), pairs(valid).length)} · conservative: ${pct(improved(valid), planned.all)}`);
  const q4 = valid.filter(r => r.nudge_post_q4_correct !== null);
  lines.push(`Secondary: post-Nudge Q4 (two-sided trade-off) correct: ${pct(q4.filter(r => r.nudge_post_q4_correct).length, q4.length)}`);
  lines.push(`Secondary: first-period mean gain, Nudge ${mean(valid.filter(r => r.first_tool === 'nudge').map(r => r.first_gain))} vs ChatGPT ${mean(valid.filter(r => r.first_tool === 'chatgpt').map(r => r.first_gain))}`);
  lines.push(`Secondary: mean scores (0–4) A-pre ${mean(valid.map(r => r.a_pre_score))} · A-post ${mean(valid.map(r => r.a_post_score))} · B-pre ${mean(valid.map(r => r.b_pre_score))} · B-post ${mean(valid.map(r => r.b_post_score))}`);
  lines.push(`Baseline ceiling (4/4 before Nudge, so +1 impossible): ${valid.filter(r => (r.nudge_topic === 'A' ? r.a_pre_score : r.b_pre_score) === 4).length}`);
  return lines;
}

// Minutes per pilot session from the recorded stage durations (time between the record's stage changes).
function timing(rows) {
  const timed = rows.filter(r => r.minutes_total !== null);
  if (!timed.length) return ['No timed pilot records.'];
  const done = timed.filter(r => r.completed).map(r => r.minutes_total).sort((a, b) => a - b);
  const median = done.length ? (done.length % 2 ? done[(done.length - 1) / 2] : (done[done.length / 2 - 1] + done[done.length / 2]) / 2) : null;
  return [
    ...timed.map(r => `- ${r.participant_id}: ${r.minutes_total} min in total, ${r.minutes_tools} min with the tools${r.completed ? '' : ` (not completed: ${r.stage}${r.stopped ? ', stopped' : ''})`}`),
    `Completed sessions: ${done.length} · median ${median ?? '—'} min · range ${done.length ? `${done[0]}–${done[done.length - 1]}` : '—'} min`,
  ];
}

function score(files) {
  if (!files.length) fail('give one or more Study B JSON exports (or --self-test / --init-key).');
  const keys = loadKey();
  const { entries, issues, allocations } = readRecords(files);
  const counts = new Map();
  for (const { record } of entries) if (!record.replaced && record.run_type !== 'qa') counts.set(record.participant_id, (counts.get(record.participant_id) ?? 0) + 1);
  const rows = entries.map(({ record: r, checksum_ok }) => {
    const s = scoreRecord(r, keys);
    const duplicate = !r.replaced && r.run_type !== 'qa' && counts.get(r.participant_id) > 1;
    return {
      participant_id: r.participant_id, session_id: r.session_id, entry: r.entry, slot: r.slot, attempt: r.attempt, restart_reason: r.restart_reason,
      prior_baseline_seen: r.prior_baseline_seen, prior_exposure: r.prior_exposure.join(' '), status: statusOf(r), run_type: r.run_type, sequence: r.sequence,
      baseline_topic_order: r.baseline_topic_order, preference_display_order: r.preference_display_order,
      eligible: r.eligible, stage: r.stage, stopped: r.stopped, completed: r.completed, replaced: r.replaced, checksum_ok, duplicate,
      included: r.eligible === true && !r.replaced && !duplicate && checksum_ok && r.run_type !== 'qa' && !TEST_ALLOCATIONS[r.participant_id],
      // Approved rules: the primary analysis uses first clean attempts (no earlier baseline or tool); a valid
      // completion for the stopping rule is a completed, counted, clean attempt. Later attempts stay for the
      // supplementary analysis.
      clean_attempt: !r.prior_baseline_seen && r.prior_exposure.length === 0,
      primary_analyzable: r.eligible === true && !r.replaced && !duplicate && checksum_ok && r.run_type !== 'qa' && !TEST_ALLOCATIONS[r.participant_id] && r.completed && !r.prior_baseline_seen && r.prior_exposure.length === 0,
      ...Object.fromEntries(FORMS.flatMap(form => r[`${form}_answers`].map((a, i) => [`${form}_q${i + 1}`, a]))),
      a_pre_score: s.scores.a_pre, b_pre_score: s.scores.b_pre, a_post_score: s.scores.a_post, b_post_score: s.scores.b_post,
      a_gain: s.a_gain, b_gain: s.b_gain, nudge_first: s.nudge_first, nudge_topic: s.nudge_topic, nudge_gain: s.nudge_gain,
      nudge_improved: s.nudge_gain === null ? null : s.nudge_gain >= 1, nudge_post_q4_correct: s.nudge_post_q4_correct,
      first_tool: s.first_tool, first_gain: s.first_gain,
      tool1_completed: r.tool1_completed, tool2_completed: r.tool2_completed, final_choice: r.final_choice,
      minutes_total: r.durations && Object.keys(r.durations).length ? Math.round(Object.values(r.durations).reduce((a, b) => a + b, 0) / 6) / 10 : null,
      minutes_tools: r.durations && Object.keys(r.durations).length ? Math.round(((r.durations.tool1 ?? 0) + (r.durations.tool2 ?? 0)) / 6) / 10 : null,
    };
  }).sort((a, b) => a.participant_id.localeCompare(b.participant_id));

  const out = option('out') ?? 'study-exports';
  fs.mkdirSync(out, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const cell = v => { const t = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const header = Object.keys(rows[0] ?? { participant_id: '' });
  fs.writeFileSync(path.join(out, `study-b-scored-${stamp}.csv`), [header, ...rows.map(r => header.map(h => r[h]))].map(l => l.map(cell).join(',')).join('\n') + '\n');

  const primary = option('primary');
  const report = [
    '# Study B scoring report', '',
    `Generated ${new Date().toISOString()} from ${files.length} file(s); ${entries.length} session(s). Key: ${keyPath}.`, '',
    primary ? `**Primary #20 analysis declared by the researcher: ${primary}.** Confirm this matches the signed-off Card 2.2.`
      : '**PRIMARY #20 ANALYSIS: UNLOCKED.** Card 2.2 uses all 20 Nudge exposures (≥8/20); protocol v2.1 recommends the 10 Nudge-first participants (≥4/10). Record the decision before viewing main results. Both are shown below as candidates.',
    '', 'No result here is labelled “holds” or “breaks”: thresholds are applied only after the research owner freezes the denominator.',
    '', '## Data quality',
    `Checksum mismatches: ${rows.filter(r => !r.checksum_ok).length} · superseded by a later attempt: ${rows.filter(r => r.replaced).length} · duplicate codes: ${[...new Set(rows.filter(r => r.duplicate).map(r => r.participant_id))].join(', ') || 'none'} · not eligible: ${rows.filter(r => r.eligible === false).length} · QA sessions (excluded): ${rows.filter(r => r.run_type === 'qa').length}`,
    `Incomplete sessions: ${rows.filter(r => !r.completed && r.eligible !== false && !r.replaced).map(r => `${r.participant_id} at ${r.stage}${r.stopped ? ' (stopped)' : ''}`).join(', ') || 'none'}`,
    `Later attempts (baseline already seen once; supplementary analysis only, not primary): ${rows.filter(r => r.included && r.prior_baseline_seen).map(r => `${r.participant_id} attempt ${r.attempt}`).join(', ') || 'none'}`,
    `Test allocations excluded: ${Object.keys(TEST_ALLOCATIONS).join(', ')}`,
    `Attempts after a tool was used (never fresh; decide their treatment before analysis): ${rows.filter(r => r.run_type !== 'qa' && r.prior_exposure).map(r => `${r.participant_id} attempt ${r.attempt} (${r.prior_exposure})`).join(', ') || 'none'}`,
    ...(allocations.length ? (() => { const real = allocations.filter(a => !TEST_ALLOCATIONS[a.participant_id]); return [`Public link: ${real.length} participant slot(s) allocated (${allocations.length - real.length} test excluded) · by sequence ${['A1', 'A2', 'B1', 'B2'].map(q => `${q} ${real.filter(a => a.sequence === q).length}`).join(', ')} · allocated but never submitted: ${real.filter(a => !a.deleted_on_request && !rows.some(r => r.participant_id === a.participant_id)).length} · deleted on request: ${real.filter(a => a.deleted_on_request).length}`]; })() : []),
    `Stopping rule (at least 5 valid completions per sequence; all valid completions are analysed): ${['A1', 'A2', 'B1', 'B2'].map(q => `${q} ${rows.filter(r => r.run_type === 'main' && r.primary_analyzable && r.sequence === q).length}`).join(', ')}`,
    ...issues.map(i => `- ${i}`),
    '', '## Main run (primary: first clean attempts)', ...analyse(rows, 'main'),
    ...(rows.some(r => r.run_type === 'main' && r.included && !r.clean_attempt) ? ['', '## Main run, supplementary (including later attempts)', ...analyse(rows, 'main', { supplementary: true })] : []),
    '', '## Pilot run (separate; never part of the primary analysis)', ...analyse(rows, 'pilot'),
    '', '### Pilot timing (working estimate 15–20 minutes; each tool up to 4)', ...timing(rows.filter(r => r.run_type === 'pilot' && !r.replaced)), '',
  ].join('\n');
  fs.writeFileSync(path.join(out, `study-b-report-${stamp}.md`), report);
  console.log(report);
  console.log(`\nSaved ${path.join(out, `study-b-scored-${stamp}.csv`)} and the report beside it.`);
}

// ── Self-test: the protocol's acceptance examples (§9) against the private key ──
function selfTest() {
  const keys = loadKey();
  const results = [];
  const check = (ok, label) => { results.push(label); console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); if (!ok) process.exitCode = 1; };
  const wrong = letter => LETTERS.find(l => l !== letter);
  const answers = (form, correct) => keys[form].map((letter, i) => (i < correct ? letter : wrong(letter)));
  const base = { schema: SCHEMAS[0], ...V1_DEFAULTS, session_id: 'self-test', participant_id: 'QA1', run_type: 'qa', eligible: true, stopped: false, replaced: false,
    tool1_completed: true, tool2_completed: true, a_pre_answers: [null, null, null, null], b_pre_answers: [null, null, null, null], a_post_answers: [null, null, null, null], b_post_answers: [null, null, null, null] };
  const done = (extra) => ({ ...base, stage: 'done', completed: true, final_choice: 'nudge', baseline_topic_order: 'AB', preference_display_order: 'nudge_first', ...extra });

  const perfectA = scoreRecord(done({ sequence: 'A1', a_post_answers: [...keys.a_post] }), keys);
  check(perfectA.scores.a_post === 4, 'Perfect A-post answers score 4/4');
  const perfectB = scoreRecord(done({ sequence: 'A1', b_post_answers: [...keys.b_post] }), keys);
  check(perfectB.scores.b_post === 4, 'Perfect B-post answers score 4/4');
  const gain = scoreRecord(done({ sequence: 'A1', a_pre_answers: answers('a_pre', 1), a_post_answers: answers('a_post', 3) }), keys);
  check(gain.scores.a_pre === 1 && gain.scores.a_post === 3 && gain.nudge_gain === 2 && gain.nudge_first && gain.nudge_topic === 'A', 'A1: A-pre 1 → A-post 3 after Nudge(A) is gain +2, Nudge-first');
  const chatgptA = scoreRecord(done({ sequence: 'A2', a_pre_answers: answers('a_pre', 1), a_post_answers: answers('a_post', 3), b_pre_answers: answers('b_pre', 2), b_post_answers: answers('b_post', 2) }), keys);
  check(chatgptA.a_gain === 2 && chatgptA.nudge_topic === 'B' && chatgptA.nudge_gain === 0, 'A2: the same A gain after ChatGPT(A) is not a Nudge gain');
  const b2 = scoreRecord(done({ sequence: 'B2', a_pre_answers: answers('a_pre', 0), a_post_answers: answers('a_post', 2) }), keys);
  check(!b2.nudge_first && b2.nudge_topic === 'A' && b2.nudge_gain === 2, 'B2: Nudge(A) second, gain counts for all-exposed only');
  const partial = { ...base, sequence: 'A1', baseline_topic_order: 'AB', preference_display_order: 'nudge_first', stage: 'post1', stopped: true, completed: false, final_choice: null, tool2_completed: false,
    a_pre_answers: answers('a_pre', 2), b_pre_answers: answers('b_pre', 2), a_post_answers: ['B', 'C', null, null] };
  const p = scoreRecord(partial, keys);
  check(p.scores.a_pre === 2 && p.scores.a_post === null && p.nudge_gain === null && partial.final_choice === null && partial.a_post_answers[1] === 'C', 'Stopped during post-test 1: unsubmitted form unscored, answers kept, no preference invented');
  const ab = scoreRecord({ ...partial, stage: 'baseline_2', baseline_topic_order: 'BA', b_pre_answers: answers('b_pre', 4) }, keys);
  check(ab.scores.b_pre === 4 && ab.scores.a_pre === null, 'Baseline order BA: only the first baseline form is scored after it is submitted');
  console.log(`\n${process.exitCode ? 'FAILED' : 'PASSED'} ${results.length} self-test checks`);
}

if (option('init-key')) initKey(option('init-key'));
else if (flag('self-test')) selfTest();
else score(inputs);
