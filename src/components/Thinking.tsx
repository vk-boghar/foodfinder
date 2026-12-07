import { useEffect, useState } from 'react';
import { CheckCircle, PotIllustration } from './Icons';

const STEPS = [
  'Understanding your craving',
  'Finding kitchens near you',
  'Reading what diners say',
  'Working out what splits them',
];

/** The search-in-progress turn. Steps advance on a timer while the request runs. */
export function Thinking({ chips }: { chips: string[] }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 1600);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="thinking" aria-live="polite">
      {chips.length > 0 && <div className="chips">{chips.map((c) => <span key={c} className="chip chip--mono">{c}</span>)}</div>}
      <div className="thinking__head">
        <div className="pot">
          <div className="steam" aria-hidden="true"><span /><span /><span /></div>
          <PotIllustration />
        </div>
        <div>
          <h2 className="display-sm">Putting it on dum…</h2>
          <p className="muted">One search, then I'll only ask what the results need.</p>
        </div>
      </div>
      <ol className="card steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i < step ? 'done' : i === step ? 'active' : 'todo'}>
            {i < step ? <CheckCircle /> : <span className={i === step ? 'spinner-dot' : 'todo-dot'} />}
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
