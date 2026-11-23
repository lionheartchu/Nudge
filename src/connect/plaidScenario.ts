// Maps a Plaid sandbox snapshot onto Nudge's scenario (src/model.ts `demo`).
// What Plaid provides replaces Alex's figures; anything it can't provide (dates, the $200 goal) stays as-is.
import { demo, type DemoData } from '../model';
import { addDays, parseDay, scenarioDates, today } from '../dates';
import type { PlaidAccount, PlaidSnapshot } from './plaid';

const PHONE = /(wireless|mobile|phone|verizon|t-mobile|at&t|mint mobile|visible|cricket)/i;
const whole = (n: number) => Math.round(n);
const tail = (a: PlaidAccount) => (a.mask ? ` ending in ${a.mask}` : '');

const PAYROLL = /(payroll|direct dep|salary|paycheck|gusto|adp)/i;

// Rolls a monthly charge forward to its next occurrence after today.
function nextMonthly(last: Date) {
  const now = today();
  const d = new Date(last);
  while (d <= now) d.setMonth(d.getMonth() + 1);
  return d;
}

// Next payday: the last payroll deposit plus the usual gap between deposits (two weeks if only one is seen).
function nextPayday(snap: PlaidSnapshot, checkingId?: string) {
  const deposits = snap.transactions
    .filter(t => t.amount < 0 && PAYROLL.test(t.name) && (!checkingId || t.accountId === checkingId))
    .map(t => parseDay(t.date)).sort((a, b) => a.getTime() - b.getTime());
  if (!deposits.length) return null;
  const last = deposits[deposits.length - 1];
  const gap = deposits.length > 1 ? Math.round((last.getTime() - deposits[deposits.length - 2].getTime()) / 86_400_000) : 14;
  const step = gap >= 25 ? 0 : Math.max(7, gap);
  let next = new Date(last);
  const now = today();
  while (next <= now) next = step ? addDays(next, step) : new Date(next.getFullYear(), next.getMonth() + 1, next.getDate());
  return next;
}

export function applyPlaidSnapshot(institution: string, snap: PlaidSnapshot) {
  const checking = snap.accounts.find(a => a.type === 'depository' && a.subtype === 'checking')
    ?? snap.accounts.find(a => a.type === 'depository');
  const card = snap.accounts.find(a => a.type === 'credit');
  const statement = snap.credit.find(c => c.accountId === card?.id) ?? snap.credit[0];
  const next: Partial<DemoData> = { source: 'plaid' };

  if (checking) {
    const balance = checking.current ?? checking.available;
    if (balance !== null) next.checking = whole(balance);
    next.checkingName = checking.name;
    next.checkingSource = `${institution} checking${tail(checking)}`;
  }
  if (card) {
    const owed = statement?.statement ?? card.current;
    if (owed !== null && owed > 0) next.statement = whole(owed);
    const minimum = statement?.minimum;
    if (minimum !== null && minimum !== undefined && minimum > 0) next.minimum = whole(minimum);
    next.cardName = card.name;
    next.cardSource = `${institution} card statement${tail(card)}`;
  }
  // The upcoming bill: the most recent phone-like charge from checking (money out is positive in Plaid).
  const phone = snap.transactions
    .filter(t => t.amount > 0 && PHONE.test(t.name) && (!checking || t.accountId === checking.id))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (phone) next.phoneBill = whole(phone.amount);

  // Dates: next payday from payroll deposits, next phone charge a month after the last one, card due date
  // from Liabilities when Plaid has one. scenarioDates() keeps them in story order and falls back to offsets.
  Object.assign(next, scenarioDates({
    payday: nextPayday(snap, checking?.id),
    phone: phone ? nextMonthly(parseDay(phone.date)) : null,
    due: statement?.dueDate ? parseDay(statement.dueDate) : null,
  }));

  // Keep the scenario consistent: the minimum can't exceed the statement.
  const merged = { ...demo, ...next };
  if (merged.minimum > merged.statement) next.minimum = merged.statement;
  Object.assign(demo, next);
}
