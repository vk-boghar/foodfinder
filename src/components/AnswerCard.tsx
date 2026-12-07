import type { Answer } from '../../shared/types';

export function AnswerCard({ a, onSuggest }: { a: Answer; onSuggest: (s: string) => void }) {
  return (
    <div className="answer">
      <span className="mono accent-text">Pickd</span>
      <p>{a.text}</p>
      {a.compare && a.compare.length > 0 && (
        <div className="card compare">
          {a.compare.map((r, i) => (
            <div key={r.id} className="bar-row">
              <div className="bar-row__label"><b>{r.name}</b><span className="mono muted small">{r.note}</span></div>
              <div className="bar"><div className={`bar__fill${i === 0 ? ' bar__fill--accent' : ''}`} style={{ width: `${Math.max(4, r.value)}%` }} /></div>
            </div>
          ))}
        </div>
      )}
      {a.suggestions && a.suggestions.length > 0 && (
        <div className="chips">
          {a.suggestions.map((s) => <button key={s} className="chip chip--btn" onClick={() => onSuggest(s)}>{s}</button>)}
        </div>
      )}
    </div>
  );
}
