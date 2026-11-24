import { createHmac, randomBytes } from 'node:crypto';
import { sameSecret } from './http.js';

// The public link's allocations are signed with STUDY_B_SECRET (server only, at least 32 characters), so the collector
// accepts records only for slots it handed out, with the assignment that belongs to the slot.
const secret = () => process.env.STUDY_B_SECRET ?? '';
export const tokenConfigured = () => secret().length >= 32;

const payload = a => ['nudge-study-b/2', a.participant_id, a.slot, a.sequence, a.baseline_topic_order, a.preference_display_order].join('|');
export const signAllocation = a => createHmac('sha256', secret()).update(payload(a)).digest('base64url');
export const validToken = (a, token) => typeof token === 'string' && token.length > 20 && sameSecret(token, signAllocation(a));

// Anonymous participant IDs: "B-" and 8 Crockford base32 characters (no I, L, O, U).
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const newParticipantId = () => `B-${[...randomBytes(8)].map(b => ALPHABET[b % 32]).join('')}`;
