import type { Question } from '../../shared/types';

interface Props {
  q: Question;
  answered?: string;
  onPick?: (optionId: string) => void;
  onSkip?: () => void;
}

/** A question built from the search results. Every option shows how many places match. */
export function QuestionCard({ q, answered, onPick, onSkip }: Props) {
  return (
    <section className="card question">
      <p className="question__prompt">{q.prompt}</p>
      <div className="options">
        {q.options.map((o) => {
          const chosen = answered === o.id;
          return (
            <button
              key={o.id}
              className={`option${chosen ? ' option--on' : ''}`}
              disabled={answered !== undefined}
              onClick={() => onPick?.(o.id)}
              aria-pressed={chosen}
            >
              <span>{chosen ? '✓ ' : ''}{o.label}</span>
              <span className="mono option__count">{o.count} {o.count === 1 ? 'place' : 'places'}</span>
            </button>
          );
        })}
      </div>
      {answered === undefined && onSkip && (
        <button className="link-btn" onClick={onSkip}>Skip questions, show my picks</button>
      )}
    </section>
  );
}
