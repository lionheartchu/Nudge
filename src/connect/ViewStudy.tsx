import { useRef } from 'react';
import { ArrowsLeftRight, Bank, CalendarBlank, CaretLeft, CreditCard, SquaresFour } from '@phosphor-icons/react';
import { demo, money } from '../model';
import { ChoiceScreen, type ChoiceOption } from './ChoiceScreen';
import { recordViewChoice, viewOrder, type ViewChoice } from './study';

// #19 (exploratory): which view a participant would prefer before an upcoming payment. After the preface,
// before #10 and #18; one observation per session. Both previews show the same four illustrative facts from the
// shared model, marked as an example (never the participant's own data), in frames of the same size:
// Combined is one dashboard under one heading; Separate is one screen per account, switched between.
const facts = { balance: money(demo.checking), bill: `about ${money(demo.phoneBill)}`, statement: money(demo.statement), due: demo.dueDate };
const Row = ({ label, value }: { label: string; value: string }) => <span className="vp-row"><span>{label}</span><span>{value}</span></span>;
const Amount = ({ label, value }: { label: string; value: string }) => <span className="vp-figure"><span>{label}</span><strong>{value}</strong></span>;

const previews: Record<ViewChoice, ChoiceOption<ViewChoice>> = {
  unified: {
    id: 'unified', title: 'Combined view', body: 'See your accounts together.',
    preview: <span className="vp">
      <span className="choice-example">Example</span>
      <span className="vp-window vp-dash">
        <span className="vp-bar"><SquaresFour size={12} /> All accounts</span>
        <span className="vp-dash-grid">
          <span className="vp-section"><span className="vp-label"><Bank size={12} /> Checking</span><Amount label="Balance" value={facts.balance} /></span>
          <span className="vp-section"><span className="vp-label"><CreditCard size={12} /> Credit card</span><Amount label="Statement" value={facts.statement} /></span>
          <span className="vp-section vp-section-wide">
            <span className="vp-label"><CalendarBlank size={12} /> Upcoming</span>
            <Row label="Phone bill" value={facts.bill} />
            <Row label="Card due" value={facts.due} />
          </span>
        </span>
      </span>
    </span>,
  },
  separate: {
    id: 'separate', title: 'Separate views', body: 'View one account at a time.',
    preview: <span className="vp">
      <span className="choice-example">Example</span>
      <span className="vp-screens">
        <span className="vp-window vp-screen">
          <span className="vp-bar"><CaretLeft size={10} /><Bank size={12} /> Checking</span>
          <span className="vp-screen-body">
            <span className="vp-section"><Amount label="Balance" value={facts.balance} /></span>
            <span className="vp-section"><span className="vp-label"><CalendarBlank size={12} /> Upcoming</span><Row label="Phone bill" value={facts.bill} /></span>
          </span>
        </span>
        <ArrowsLeftRight className="vp-switch" size={14} />
        <span className="vp-window vp-screen">
          <span className="vp-bar"><CaretLeft size={10} /><CreditCard size={12} /> Credit card</span>
          <span className="vp-screen-body">
            <span className="vp-section"><Amount label="Statement" value={facts.statement} /></span>
            <span className="vp-section"><span className="vp-label"><CalendarBlank size={12} /> Upcoming</span><Row label="Due" value={facts.due} /></span>
          </span>
        </span>
      </span>
    </span>,
  },
};

export function ViewStudy({ onDone }: { onDone: () => void }) {
  const order = useRef(viewOrder()).current;
  return <ChoiceScreen name="view-choice" title="Choose how you’d like to view your finances"
    context="Before making an upcoming payment, which view would you prefer?"
    options={[previews[order[0]], previews[order[1]]]}
    onDone={(view, metadata) => { recordViewChoice(view, { ...metadata, order: order.join('-') }); onDone(); }} />;
}
