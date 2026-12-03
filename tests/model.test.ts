// The calculations every screen uses (src/model.ts). Figures are set here, so a change to the sample data
// doesn't break these tests; a change to the arithmetic does.
import { describe, expect, it } from 'vitest';
import { bufferPayment, checkAmount, checkBuffer, demo, goalText, outcome, type Scenario } from '../src/model';

// Alex's October: $540 in checking, a $485 statement ($35 minimum), a $60 phone bill before payday, a $200 buffer.
const s: Scenario = { ...demo, checking: 540, statement: 485, minimum: 35, phoneBill: 60, goal: 200 };

describe('outcome', () => {
  it('paying the card in full leaves checking $5 below zero once the phone bill comes out', () => {
    const o = outcome(485, 'predicted', s);
    expect(o).toMatchObject({ afterPayment: 55, projected: -5, remaining: 0, shortfall: true, meetsMinimum: true, viable: false });
  });

  it('leaves the bill out of the projection once the user removes it', () => {
    expect(outcome(485, 'rejected', s)).toMatchObject({ projected: 55, shortfall: false, viable: true });
  });

  it('counts a confirmed bill the same as a predicted one', () => {
    expect(outcome(300, 'confirmed', s).projected).toBe(outcome(300, 'predicted', s).projected);
  });

  it('measures the projection against the buffer', () => {
    expect(outcome(280, 'predicted', s)).toMatchObject({ projected: 200, vsGoal: 0, remaining: 205 });
  });

  it('treats a payment below the minimum as not viable', () => {
    expect(outcome(20, 'predicted', s)).toMatchObject({ meetsMinimum: false, viable: false });
  });

  it('ignores the bill for connected accounts without one', () => {
    expect(outcome(485, 'predicted', { ...s, phoneBill: 0 }).projected).toBe(55);
  });
});

describe('bufferPayment', () => {
  it('pays as much as possible while keeping the buffer before payday', () => {
    expect(bufferPayment('predicted', s)).toBe(280); // 540 − 60 − 200
  });

  it('never goes below the minimum, even when the buffer can’t be kept', () => {
    expect(bufferPayment('predicted', { ...s, checking: 250 })).toBe(35);
  });

  it('never goes above the statement', () => {
    expect(bufferPayment('predicted', { ...s, checking: 2000 })).toBe(485);
  });
});

describe('goalText', () => {
  it('describes each outcome against the buffer', () => {
    expect(goalText(outcome(485, 'predicted', s), s)).toBe('$5 below $0');
    expect(goalText(outcome(280, 'predicted', s), s)).toBe('Keeps a $200 buffer');
    expect(goalText(outcome(280, 'predicted', s), s, true)).toBe('Keeps your $200 buffer');
    expect(goalText(outcome(300, 'predicted', s), s)).toBe('$20 under a $200 buffer');
  });
});

describe('checkAmount', () => {
  it('accepts whole dollars between the minimum and the statement', () => {
    expect(checkAmount('300', s)).toEqual({ ok: true, amount: 300 });
    expect(checkAmount(' $485 ', s)).toEqual({ ok: true, amount: 485 });
    expect(checkAmount('35', s)).toEqual({ ok: true, amount: 35 });
  });

  it('rejects cents, text, and amounts outside the minimum and the statement', () => {
    for (const raw of ['12.50', 'abc', '', '-40', '34', '486', '$1,000']) expect(checkAmount(raw, s).ok, raw).toBe(false);
  });
});

describe('checkBuffer', () => {
  it('accepts $0 up to the checking balance', () => {
    expect(checkBuffer('0', s)).toEqual({ ok: true, amount: 0 });
    expect(checkBuffer('$540', s)).toEqual({ ok: true, amount: 540 });
    expect(checkBuffer('541', s).ok).toBe(false);
    expect(checkBuffer('1.5', s).ok).toBe(false);
  });
});
