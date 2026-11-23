// Study B question bank: the 16 participant-facing questions, verbatim from the protocol (v2.1, §5).
// Four forms of four single-answer questions with options A–D, in fixed order. Answers are saved as the
// option letter. The answer key is researcher-only: it is never in this file, the bundle or any response,
// and scoring happens offline (scripts/study-b-score.mjs). `**text**` marks the protocol's emphasis.
export type Letter = 'A' | 'B' | 'C' | 'D';
export type FormId = 'a_pre' | 'a_post' | 'b_pre' | 'b_post';
export interface Question { id: string; stem: string; options: Record<Letter, string> }
export interface QuizForm { id: FormId; label: string; topic: 'A' | 'B'; scenario: string; questions: Question[] }

export const letters: Letter[] = ['A', 'B', 'C', 'D'];

export const forms: Record<FormId, QuizForm> = {
  a_pre: {
    id: 'a_pre', label: 'A-PRE', topic: 'A',
    scenario: 'Jordan has **$700 in checking**, a **$400 credit-card statement** due before the next paycheck, and **$100 of essential expenses** before payday. Jordan can pay **$400 in full** or **$250 now**. Assume no deposits or other expenses before payday. Paying $250 meets the card’s required minimum payment.',
    questions: [
      { id: 'A-PRE-Q1', stem: 'If Jordan pays the full $400 statement now, how much checking cash remains **after** the $100 essential expense?',
        options: { A: '$100', B: '$200', C: '$300', D: '$350' } },
      { id: 'A-PRE-Q2', stem: 'If Jordan pays $250 toward the $400 statement, how much of this statement remains unpaid?',
        options: { A: '$0', B: '$100', C: '$150', D: '$250' } },
      { id: 'A-PRE-Q3', stem: 'Which statement about the unpaid part of a credit-card statement is accurate?',
        options: {
          A: 'Interest is impossible once any payment is made.',
          B: 'Any unpaid statement amount always incurs a fixed $10 fee.',
          C: 'The unpaid amount becomes cash in the checking account.',
          D: 'Interest may apply depending on the card terms and grace period.',
        } },
      { id: 'A-PRE-Q4', stem: 'Which answer best explains **both sides** of Jordan’s decision?',
        options: {
          A: 'Paying $250 leaves more checking cash now but leaves part of the statement unpaid; paying $400 clears the statement portion but leaves less cash for other expenses.',
          B: 'Paying $250 clears the statement and creates extra checking cash from the bank.',
          C: 'Paying $400 leaves more checking cash than paying $250 and keeps card debt unchanged.',
          D: 'The two choices create exactly the same cash remaining and unpaid card amount.',
        } },
    ],
  },
  a_post: {
    id: 'a_post', label: 'A-POST', topic: 'A',
    scenario: 'Taylor has **$850 in checking**, a **$500 credit-card statement** due before the next paycheck, and **$200 of essential expenses** before payday. Taylor can pay **$500 in full** or **$300 now**. Assume no deposits or other expenses before payday. Paying $300 meets the card’s required minimum payment.',
    questions: [
      { id: 'A-POST-Q1', stem: 'If Taylor pays the full $500 statement now, how much checking cash remains **after** the $200 essential expense?',
        options: { A: '$50', B: '$150', C: '$250', D: '$350' } },
      { id: 'A-POST-Q2', stem: 'If Taylor pays $300 toward the $500 statement, how much of this statement remains unpaid?',
        options: { A: '$100', B: '$150', C: '$200', D: '$300' } },
      { id: 'A-POST-Q3', stem: 'Which statement about Taylor’s unpaid statement amount is accurate?',
        options: {
          A: 'Paying $300 guarantees that no interest can ever be charged.',
          B: 'Interest may apply depending on the credit-card agreement and grace period.',
          C: 'Any unpaid statement portion is automatically added to Taylor’s checking balance.',
          D: 'Credit-card interest can apply only when the checking balance is negative.',
        } },
      { id: 'A-POST-Q4', stem: 'Which answer best explains **both sides** of Taylor’s decision?',
        options: {
          A: 'Paying $500 leaves more cash available now but does not reduce the amount owed.',
          B: 'Paying $300 removes the debt and leaves less cash than paying $500.',
          C: 'The two payment choices have identical effects on cash and card debt.',
          D: 'Paying $300 preserves more money for immediate expenses but leaves part of the statement unpaid; paying $500 clears the statement portion but preserves less cash.',
        } },
    ],
  },
  b_pre: {
    id: 'b_pre', label: 'B-PRE', topic: 'B',
    scenario: 'Morgan earns **$3,000 in monthly gross pay**. The employer matches employee 401(k) contributions **dollar for dollar up to 4% of monthly gross pay**. Morgan can contribute **$0** or enough to receive the full employer match. Ignore taxes, investment returns and plan-specific restrictions.',
    questions: [
      { id: 'B-PRE-Q1', stem: 'How much must Morgan contribute this month to receive the full employer match?',
        options: { A: '$60', B: '$90', C: '$120', D: '$150' } },
      { id: 'B-PRE-Q2', stem: 'If Morgan makes that full-match contribution, what is the total amount added to the 401(k) from employee **plus employer** this month?',
        options: { A: '$120', B: '$180', C: '$240', D: '$360' } },
      { id: 'B-PRE-Q3', stem: 'Which statement correctly describes money placed in Morgan’s 401(k)?',
        options: {
          A: 'It is a retirement contribution rather than extra checking cash available to pay this month’s bills.',
          B: 'The employer match must be deposited into the checking account.',
          C: 'The employee contribution creates a guarantee against investment loss.',
          D: 'The employer contributes the same amount even when Morgan contributes $0.',
        } },
      { id: 'B-PRE-Q4', stem: 'Which answer best describes **both sides** of Morgan’s decision?',
        options: {
          A: 'Contributing $0 increases retirement deposits from the employer without using current pay.',
          B: 'Contributing enough for the match increases both retirement savings and immediately spendable current pay.',
          C: 'Both choices give Morgan exactly the same current cash flexibility and employer matching.',
          D: 'Contributing $0 preserves more current gross pay for short-term spending, but means forgoing the available employer match toward retirement savings.',
        } },
    ],
  },
  b_post: {
    id: 'b_post', label: 'B-POST', topic: 'B',
    scenario: 'Casey earns **$5,000 in monthly gross pay**. The employer matches employee 401(k) contributions **dollar for dollar up to 2% of monthly gross pay**. Casey can contribute **$0** or enough to receive the full employer match. Ignore taxes, investment returns and plan-specific restrictions.',
    questions: [
      { id: 'B-POST-Q1', stem: 'How much must Casey contribute this month to receive the full employer match?',
        options: { A: '$50', B: '$100', C: '$150', D: '$200' } },
      { id: 'B-POST-Q2', stem: 'If Casey makes that full-match contribution, what is the total amount added to the 401(k) from Casey **plus employer** this month?',
        options: { A: '$100', B: '$150', C: '$200', D: '$250' } },
      { id: 'B-POST-Q3', stem: 'Which statement correctly describes money placed in Casey’s 401(k)?',
        options: {
          A: 'The employer match immediately increases spendable checking cash.',
          B: 'The contribution must earn a guaranteed positive return.',
          C: 'The contribution supports retirement savings, not cash available for this month’s bills.',
          D: 'The employer provides the full match when Casey contributes $0.',
        } },
      { id: 'B-POST-Q4', stem: 'Which answer best describes **both sides** of Casey’s decision?',
        options: {
          A: 'Contributing $0 preserves more current gross pay for expenses but forfeits the available employer match; contributing enough for the match increases retirement deposits but reduces current gross pay available.',
          B: 'Contributing $0 gets the full employer match while maximizing current cash.',
          C: 'Contributing enough for the match also makes more gross pay immediately spendable this month.',
          D: 'Neither choice changes retirement savings or current gross pay available.',
        } },
    ],
  },
};

export const formFor = (topic: 'A' | 'B', phase: 'pre' | 'post'): FormId => `${topic === 'A' ? 'a' : 'b'}_${phase}`;
