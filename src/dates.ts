// Real-time scenario dates. Every date on screen is relative to today, so the demo never looks stale.
const short = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const long = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

export const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
export const addDays = (date: Date, days: number) => { const d = new Date(date); d.setDate(d.getDate() + days); return d; };
export const parseDay = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export const shortDate = (date: Date) => short.format(date);
export const longDate = (date: Date) => long.format(date);

export interface ScenarioDates { snapshot: string; paymentDate: string; phoneDate: string; dueDate: string; payday: string }

// The story needs this order: payment (tomorrow) → phone bill → card due date → payday.
// Known dates (from Plaid) are used when they fit that order; otherwise a sensible offset from today.
export function scenarioDates(known: { payday?: Date | null; due?: Date | null; phone?: Date | null } = {}): ScenarioDates {
  const now = today();
  const payment = addDays(now, 1);
  let payday = known.payday && known.payday > addDays(payment, 1) ? known.payday : addDays(now, 5);
  const due = known.due && known.due >= payment ? known.due : addDays(now, 3);
  const phone = known.phone && known.phone > payment && known.phone < payday ? known.phone : addDays(payment, 1);
  if (payday <= phone) payday = addDays(phone, 2);
  return { snapshot: longDate(now), paymentDate: shortDate(payment), phoneDate: shortDate(phone), dueDate: shortDate(due), payday: shortDate(payday) };
}
