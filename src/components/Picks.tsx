import { differentiator } from '../../shared/engine';
import type { Scored } from '../../shared/types';

interface Props {
  picks: Scored[];
  total: number;
  title: string;
  onOpen: (id: string) => void;
}

const clean = (name: string) => name;
const ways = (c: Scored) => [c.phone && 'Phone', c.website && 'Website', 'Directions', c.delivery !== false && 'DoorDash · Uber Eats'].filter(Boolean).join(' · ');

export function Picks({ picks, total, title, onOpen }: Props) {
  const [top, ...rest] = picks;
  if (!top) return null;
  return (
    <div className="picks">
      <div className="picks__head">
        <span className="mono accent-text">Top {picks.length} {picks.length === 1 ? 'pick' : 'picks'} from {total} {total === 1 ? 'kitchen' : 'kitchens'}</span>
        <h2 className="display-md">{title}</h2>
      </div>

      <article className="card hero">
        <div className="hero__band">
          <span className="badge badge--primary mono">#1 pick · {top.match}% match</span>
          <span className="mono hero__meta">{top.minutes} min · {top.openNow === false ? 'closed now' : top.hoursToday ?? (top.openNow ? 'open now' : 'hours unknown')}</span>
        </div>
        <div className="hero__body">
          <h3 className="display-sm">{clean(top.name)}</h3>
          <p className="mono muted small">{top.rating ? `${top.rating.toFixed(1)}★ (${top.ratingCount ?? 0}) · ` : ''}{top.distanceMi} mi</p>
          <div className="well">
            <span className="eyebrow">What diners say</span>
            <p>{top.signals.summary}</p>
          </div>
          <div className="hero__foot">
            <span className="mono muted small">{ways(top)}</span>
            <button className="btn btn--primary" onClick={() => onOpen(top.id)}>Details &amp; order</button>
          </div>
        </div>
      </article>

      <div className="picks__rest">
        {rest.map((c, i) => (
          <button key={c.id} className="card pick" onClick={() => onOpen(c.id)}>
            <span className="pick__row">
              <span className="mono accent-text">#{i + 2} · {c.match}% match</span>
              <span className="mono muted small">{c.minutes} min</span>
            </span>
            <span className="pick__name">{clean(c.name)}</span>
            <span className="pick__why">{differentiator(c, top)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
