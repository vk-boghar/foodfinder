import type { ReactNode } from 'react';
import { MIN_MENTIONS } from '../../shared/heuristics';
import { bestWayReason, waysToOrder, type Way } from '../../shared/links';
import type { Prefs, Scored, Signal } from '../../shared/types';
import { track } from '../api';
import { BackIcon, GlobeIcon, MapIcon, PhoneIcon, ScooterIcon } from './Icons';

interface Props {
  c: Scored;
  rank: number;
  prefs: Prefs;
  onBack: () => void;
}

function describe(kind: string, s: Signal): string {
  if (s.level === null || s.mentions < MIN_MENTIONS) return 'Not enough mentions yet';
  const l = s.level;
  const word = {
    heat: l >= 4.5 ? 'Very hot' : l >= 3.8 ? 'Spicy' : l >= 2.8 ? 'Medium' : 'Mild',
    oil: l <= 2 ? 'Light' : l <= 3.4 ? 'A little oily' : 'Oily',
    tenderness: l >= 4.5 ? 'Falls off the bone' : l >= 3.5 ? 'Tender' : 'Can be tough',
    rice: l >= 4 ? 'Long, separate grains' : l >= 3 ? 'Decent' : 'Can be mushy',
    portion: l >= 4.5 ? 'Huge' : l >= 3.5 ? 'Generous' : l >= 2.5 ? 'Fair' : 'Small',
  }[kind] ?? '';
  return `${word} · ${s.mentions} mentions`;
}

const ICON: Record<Way['kind'], ReactNode> = {
  call: <PhoneIcon color="var(--primary)" />,
  website: <GlobeIcon color="var(--primary)" />,
  directions: <MapIcon color="var(--primary)" />,
  doordash: <ScooterIcon color="var(--accent)" />,
  ubereats: <ScooterIcon color="var(--success)" />,
};

export function Details({ c, rank, prefs, onBack }: Props) {
  const s = c.signals;
  const bars: [string, string, Signal, boolean][] = [
    ['heat', 'Heat', s.heat, true],
    ['oil', 'Oiliness', s.oil, false],
    ['tenderness', 'Meat tenderness', s.tenderness, false],
    ['rice', 'Rice', s.rice, false],
    ['portion', 'Portion', s.portion, false],
  ];
  const ways = waysToOrder(c, prefs);
  const reason = bestWayReason(ways, prefs);
  const go = (w: Way) => track({ type: 'outbound', placeId: c.id, placeName: c.name, action: w.kind });

  return (
    <article className="details">
      <div className="details__top">
        <button className="btn btn--outline btn--sm" onClick={onBack}><BackIcon /> All picks</button>
        <span className="mono accent-text">#{rank} pick · {c.match}% match</span>
      </div>

      <div className="details__grid">
        <div className="details__main">
          <header className="details__title">
            <h1 className="display-lg">{c.name}</h1>
            {c.address && <p className="muted">{c.address.replace(/, USA$/, '')}</p>}
            <div className="chips">
              <span className="chip chip--mono">{c.minutes} min drive · {c.distanceMi} mi</span>
              {c.rating !== undefined && <span className="chip chip--mono">{c.rating.toFixed(1)}★ · {c.ratingCount ?? 0} ratings</span>}
              {c.openNow !== undefined && (
                <span className={`chip chip--mono ${c.openNow ? 'chip--ok' : 'chip--warn'}`}>{c.openNow ? (c.hoursToday ? `Open · ${c.hoursToday}` : 'Open now') : 'Closed now'}</span>
              )}
            </div>
          </header>

          <section className="well well--big">
            <div className="row-between">
              <h2 className="title">What diners say</h2>
              <span className="mono muted small">From recent Google reviews</span>
            </div>
            <p className="body-lg">{s.summary}</p>
            {s.quotes.length > 0 && (
              <div className="quotes">
                {s.quotes.map((q) => (
                  <figure key={q.text}>
                    <blockquote>“{q.text}”</blockquote>
                    {q.author && <figcaption className="mono small muted">— {q.author}, Google review</figcaption>}
                  </figure>
                ))}
              </div>
            )}
          </section>

          <div className="details__split">
            <section className="flavor">
              <h2 className="display-xs">Flavor profile</h2>
              {bars.map(([kind, label, sig, accent]) => {
                const shown = sig.level !== null && sig.mentions >= MIN_MENTIONS;
                const width = shown ? ((sig.level as number) / 5) * 100 : 0;
                return (
                  <div key={kind} className="bar-row">
                    <div className="bar-row__label"><b>{label}</b><span className="mono muted small">{describe(kind, sig)}</span></div>
                    <div className={`bar${shown ? '' : ' bar--empty'}`}><div className={`bar__fill${accent ? ' bar__fill--accent' : ''}`} style={{ width: `${width}%` }} /></div>
                  </div>
                );
              })}
            </section>
            <section className="lw">
              {s.loved.length > 0 && (
                <div className="card lw__card"><span className="eyebrow eyebrow--ok">Loved</span>{s.loved.map((x) => <span key={x}>{x}</span>)}</div>
              )}
              {s.watch.length > 0 && (
                <div className="card lw__card"><span className="eyebrow eyebrow--warn">Watch out</span>{s.watch.map((x) => <span key={x}>{x}</span>)}</div>
              )}
            </section>
          </div>
        </div>

        <aside className="details__side">
          <section className="card ways">
            <h2 className="display-xs">Ways to get it</h2>
            {ways.map((w) => (
              <a
                key={w.kind}
                className={`way${w.best ? ' way--best' : ''}`}
                href={w.href}
                target={w.external ? '_blank' : undefined}
                rel={w.external ? 'noopener noreferrer' : undefined}
                onClick={() => go(w)}
              >
                <span className="way__icon">{ICON[w.kind]}</span>
                <span className="way__text">
                  <span className="way__label">{w.label}{w.best && <span className="badge badge--ok mono">Best tonight</span>}</span>
                  <span className="mono muted small">{w.detail}</span>
                </span>
                <span className={`btn btn--sm ${w.best ? 'btn--primary' : 'btn--outline'}`}>{w.cta}</span>
              </a>
            ))}
            {reason && <p className="small muted">{reason}</p>}
          </section>
        </aside>
      </div>
    </article>
  );
}
