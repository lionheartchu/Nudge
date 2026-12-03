import { useRef } from 'react';
import { ArrowDown, Bell, CheckCircle, CursorClick, Info, Lightning, ListChecks, Scales } from '@phosphor-icons/react';
import { bufferPayment, demo, money, outcome, signed } from '../model';
import { ChoiceScreen, type ChoiceOption } from './ChoiceScreen';
import { recordSupportChoice, supportOrder, type SupportChoice } from './study';

// #10 (exploratory): how a participant would like Nudge to help with the card payment. After #19, before #18;
// both options lead to the same next step, and nothing real is paid or automated.
// The previews show two different interaction models, with the same frame, size, type and loop length (6 s):
// - Understand & decide (Nudge explains, you act): two options with their cash-flow effect, a dotted term with a
//   real tooltip (hover or keyboard focus), a "Why this matters" note, and the user picking an option.
// - Automate for me (Nudge acts on rules set earlier): it detects the payment, checks the cash-buffer rule, pays and
//   reports "Payment sent". No review, approve, confirm or choose step anywhere.
// Every frame, the first included, shows the whole story; under reduced motion they hold still.
const full = demo.statement;
const partial = bufferPayment('predicted'); // $540 − about $60 − the $200 buffer = $280
const Cursor = ({ className }: { className: string }) => <CursorClick className={`sp-cursor ${className}`} size={20} weight="fill" aria-hidden />;

const options: Record<SupportChoice, ChoiceOption<SupportChoice>> = {
  understand: {
    id: 'understand', title: 'Understand & decide', body: 'Explore the options and make the decision yourself.', accessiblePreview: true,
    preview: <span className="sp-frame sp-understand">
      <span className="choice-example" aria-hidden>Example</span>
      <span className="sp-head" aria-hidden><span>Compare your options</span><Scales size={16} /></span>
      <span className="sp-option" aria-hidden>
        <span className="sp-line"><span><span className="sp-radio" />Pay in full</span><strong>{money(full)}</strong></span>
        <span className="sp-sub">Cash left: {signed(outcome(full, 'predicted').projected)}</span>
      </span>
      <span className="sp-option sp-option-pick">
        <span className="sp-line" aria-hidden><span><span className="sp-radio" />Pay partially</span><strong>{money(partial)}</strong></span>
        <span className="sp-sub"><span aria-hidden>Keep a </span><span className="sp-term-wrap">
          <span className="sp-term" tabIndex={0} aria-describedby="sp-term-tip" onKeyDown={event => { if (event.key === 'Escape') event.currentTarget.blur(); }}>cash buffer</span>
          <Cursor className="sp-cursor-hover" />
        </span></span>
        <span className="sp-tip" role="tooltip" id="sp-term-tip">Money you keep aside so bills before payday are covered.</span>
        <Cursor className="sp-cursor-pick" />
      </span>
      <span className="sp-why" aria-hidden><Info size={14} weight="bold" /><span><strong>Why this matters</strong> Paying more now leaves less cash before payday.</span></span>
      <span className="sp-foot" aria-hidden>You make the final choice</span>
    </span>,
  },
  automate: {
    id: 'automate', title: 'Automate for me', body: 'Let Nudge handle the decision based on your preferences.',
    preview: <span className="sp-frame sp-automate">
      <span className="choice-example">Example</span>
      <span className="sp-head"><span>Nudge Agent</span><Lightning size={16} /></span>
      <span className="sp-step sp-step-detect"><Bell size={16} /><span><strong>Payment due soon</strong><span>Card balance: {money(full)}</span></span></span>
      <ArrowDown className="sp-arrow" size={12} />
      <span className="sp-step sp-step-rules"><ListChecks size={16} /><span><strong>Checking your rules</strong><span>Preserve a {money(demo.goal)} cash buffer</span></span></span>
      <ArrowDown className="sp-arrow" size={12} />
      <span className="sp-step sp-step-pay">
        <CheckCircle size={16} />
        <span className="sp-pay-sent"><strong>Payment sent</strong><span>{money(partial)} paid automatically</span></span>
        <span className="sp-pay-sending"><strong>Sending {money(partial)}…</strong><span className="sp-progress"><span /></span></span>
      </span>
      <span className="sp-foot">No manual action needed</span>
    </span>,
  },
};

export function SupportStudy({ onDone }: { onDone: () => void }) {
  const order = useRef(supportOrder()).current;
  return <ChoiceScreen name="support-choice" title="How would you like Nudge to help?"
    context="Your credit card payment is due before your next paycheck. How would you like to handle it?"
    options={[options[order[0]], options[order[1]]]} textFirst
    onDone={(mode, metadata) => { recordSupportChoice(mode, { ...metadata, order: order.join('-') }); onDone(); }} />;
}
