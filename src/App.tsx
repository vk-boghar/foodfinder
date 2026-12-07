import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { nextQuestion, prefsSummary, rank } from '../shared/engine';
import type { Answer, Candidate, Prefs, Question, Scored } from '../shared/types';
import * as api from './api';
import { AnswerCard } from './components/AnswerCard';
import { Composer } from './components/Composer';
import { Details } from './components/Details';
import { PinIcon, SlidersIcon } from './components/Icons';
import { Listening } from './components/Listening';
import { Picks } from './components/Picks';
import { QuestionCard } from './components/QuestionCard';
import { Thinking } from './components/Thinking';
import { useSpeech } from './speech';

type Msg =
  | { id: number; kind: 'user'; text: string }
  | { id: number; kind: 'assistant'; text: string; tag?: string }
  | { id: number; kind: 'question'; q: Question; answered?: string }
  | { id: number; kind: 'picks'; picks: Scored[]; total: number; title: string }
  | { id: number; kind: 'answer'; answer: Answer }
  | { id: number; kind: 'location' };

interface Loc { text: string; lat?: number; lng?: number }

const STARTERS = [
  'Spicy Hyderabadi goat dum, not too oily, pickup tonight',
  'Ambur chicken biryani for 4, delivered by 8',
];
const STYLES = ['Hyderabadi', 'Ambur', 'Dindigul', 'Lucknowi', 'Kolkata', 'Veg dum'];

let nextId = 1;
const msg = <T extends Omit<Msg, 'id'>>(m: T) => ({ ...m, id: nextId++ }) as Msg;

function picksTitle(p: Prefs): string {
  const heat = p.heat !== undefined && p.heat >= 3.8 ? 'spicy ' : p.heat !== undefined && p.heat <= 2.5 ? 'mild ' : '';
  const dish = [p.style, p.protein === 'mutton' ? 'goat' : p.protein].filter(Boolean).join(' ');
  return `Best ${heat}${dish ? `${dish} ` : ''}biryani near you`.replace(/\s+/g, ' ');
}

export default function App() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [cands, setCands] = useState<Candidate[]>([]);
  const [asked, setAsked] = useState<string[]>([]);
  const [busy, setBusy] = useState<null | 'searching' | 'thinking'>(null);
  const [demo, setDemo] = useState(false);
  const [origin, setOrigin] = useState<string>('');
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [loc, setLoc] = useState<Loc>({ text: '' });
  const [locating, setLocating] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pendingText, setPendingText] = useState<string | null>(null);
  const speech = useSpeech();
  const voiceDone = useRef(false);
  const threadEnd = useRef<HTMLDivElement>(null);

  const started = messages.length > 0 || busy !== null;
  const ranked = useMemo(() => (prefs ? rank(cands, prefs) : []), [cands, prefs]);

  useEffect(() => { api.track({ type: 'page_view' }); }, []);
  useEffect(() => { if (!detailsId) threadEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy, detailsId]);

  // Back button closes the details view.
  useEffect(() => {
    const onPop = () => setDetailsId(null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const push = useCallback((...m: Msg[]) => setMessages((prev) => [...prev, ...m]), []);

  /** After a search or an answer: ask the most useful question, or show picks. */
  const advance = useCallback((list: Candidate[], p: Prefs, askedIds: string[], firstTime: boolean) => {
    const usable = list.filter((c) => c.signals.matchesDish !== false);
    if (usable.length === 0) {
      push(msg({ kind: 'assistant', text: `I couldn't find ${p.dish} near ${p.locationText ?? 'there'} in the reviews. Try another area, or a different style or meat.` }));
      return;
    }
    const q = nextQuestion(list, p, askedIds);
    if (q) {
      const out: Msg[] = [];
      if (firstTime) out.push(msg({ kind: 'assistant', tag: `${usable.length} places found`, text: `I found ${usable.length} ${usable.length === 1 ? 'place' : 'places'} with ${p.dish}. One thing splits them, so let me ask.` }));
      out.push(msg({ kind: 'question', q }));
      push(...out);
      return;
    }
    const picks = rank(list, p).filter((c) => c.signals.matchesDish !== false).slice(0, 3);
    if (firstTime) push(msg({ kind: 'assistant', tag: `${usable.length} places found`, text: `I read the reviews for ${usable.length} ${usable.length === 1 ? 'place' : 'places'}. Here's what stands out.` }));
    push(msg({ kind: 'picks', picks, total: usable.length, title: picksTitle(p) }));
  }, [push]);

  const runSearch = useCallback(async (text: string, override?: Prefs, where: Loc = loc) => {
    setBusy('searching');
    setDetailsId(null);
    try {
      const res = await api.search({ text, prefs: override, locationText: where.text || undefined, lat: where.lat, lng: where.lng });
      if (res.error === 'need_location') {
        setPendingText(text);
        push(msg({ kind: 'assistant', text: 'Where should I look? Type a city or neighborhood, or use your location.' }), msg({ kind: 'location' }));
        return;
      }
      if (res.error) { push(msg({ kind: 'assistant', text: res.error })); return; }
      setDemo(res.demo);
      setOrigin(res.origin.label);
      setPrefs(res.prefs);
      setCands(res.candidates);
      setAsked([]);
      advance(res.candidates, res.prefs, [], true);
    } catch {
      push(msg({ kind: 'assistant', text: 'Something went wrong reaching the kitchen. Check your connection and try again.' }));
    } finally {
      setBusy(null);
    }
  }, [advance, loc, push]);

  const startCraving = useCallback((text: string) => {
    push(msg({ kind: 'user', text }));
    void runSearch(text);
  }, [push, runSearch]);

  const lastQuestion = [...messages].reverse().find((m) => m.kind === 'question') as Extract<Msg, { kind: 'question' }> | undefined;
  const awaitingAnswer = lastQuestion && lastQuestion.answered === undefined;

  const answerQuestion = useCallback((msgId: number, q: Question, optionId: string) => {
    if (!prefs) return;
    const opt = q.options.find((o) => o.id === optionId);
    if (!opt) return;
    setMessages((prev) => prev.map((m) => (m.id === msgId && m.kind === 'question' ? { ...m, answered: optionId } : m)));
    const p = { ...prefs, ...opt.patch };
    const a = [...asked, q.id];
    setPrefs(p);
    setAsked(a);
    api.track({ type: 'question_answered', action: `${q.id}:${optionId}` });
    advance(cands, p, a, false);
  }, [advance, asked, cands, prefs]);

  const skipQuestions = useCallback((msgId: number) => {
    if (!prefs) return;
    setMessages((prev) => prev.map((m) => (m.id === msgId && m.kind === 'question' ? { ...m, answered: 'skipped' } : m)));
    api.track({ type: 'questions_skipped' });
    const picks = rank(cands, prefs).filter((c) => c.signals.matchesDish !== false).slice(0, 3);
    push(msg({ kind: 'picks', picks, total: cands.filter((c) => c.signals.matchesDish !== false).length, title: picksTitle(prefs) }));
  }, [cands, prefs, push]);

  /** Free text after the first search: a reply to a question, or a follow-up about the picks. */
  const reply = useCallback(async (text: string) => {
    if (!prefs) { startCraving(text); return; }
    push(msg({ kind: 'user', text }));
    setBusy('thinking');
    try {
      if (awaitingAnswer && lastQuestion) {
        const res = await api.interpret(text, prefs);
        setMessages((prev) => prev.map((m) => (m.id === lastQuestion.id && m.kind === 'question' ? { ...m, answered: 'typed' } : m)));
        if (res.needsNewSearch) { setBusy(null); await runSearch(text, res.prefs); return; }
        const a = [...asked, lastQuestion.q.id];
        setPrefs(res.prefs);
        setAsked(a);
        advance(cands, res.prefs, a, false);
        return;
      }
      const ans = await api.ask(text, prefs, ranked);
      if (ans.error) { push(msg({ kind: 'assistant', text: ans.error })); return; }
      push(msg({ kind: 'answer', answer: ans }));
      if (ans.patch) {
        if (ans.needsNewSearch) { setBusy(null); await runSearch(text, ans.patch); return; }
        setPrefs(ans.patch);
        const usable = rank(cands, ans.patch).filter((c) => c.signals.matchesDish !== false);
        push(msg({ kind: 'picks', picks: usable.slice(0, 3), total: usable.length, title: picksTitle(ans.patch) }));
      }
    } catch {
      push(msg({ kind: 'assistant', text: "I couldn't answer that just now. Try again in a moment." }));
    } finally {
      setBusy(null);
    }
  }, [advance, asked, awaitingAnswer, cands, lastQuestion, prefs, push, ranked, runSearch, startCraving]);

  const submit = useCallback((text: string) => (prefs ? void reply(text) : startCraving(text)), [prefs, reply, startCraving]);

  const useMyLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { text: '', lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLoc(next);
        setLocating(false);
        if (pendingText) { const t = pendingText; setPendingText(null); void runSearch(t, undefined, next); }
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  }, [pendingText, runSearch]);

  const submitLocation = useCallback((text: string) => {
    const next = { text };
    setLoc(next);
    if (pendingText) { const t = pendingText; setPendingText(null); push(msg({ kind: 'user', text })); void runSearch(t, undefined, next); }
  }, [pendingText, push, runSearch]);

  // Voice
  const openVoice = useCallback(() => {
    voiceDone.current = false;
    setVoiceOpen(true);
    speech.start();
    api.track({ type: 'voice_used' });
  }, [speech]);
  const voiceSubmit = useCallback((text: string) => {
    if (voiceDone.current) return;
    voiceDone.current = true;
    speech.cancel();
    setVoiceOpen(false);
    if (text.trim()) submit(text.trim());
  }, [speech, submit]);
  const voiceToText = useCallback((text: string) => {
    voiceDone.current = true;
    speech.cancel();
    setVoiceOpen(false);
    setDraft(text);
  }, [speech]);

  const openDetails = useCallback((id: string) => {
    setDetailsId(id);
    history.pushState({ details: id }, '');
    window.scrollTo({ top: 0 });
    const c = cands.find((x) => x.id === id);
    api.track({ type: 'details_opened', placeId: id, placeName: c?.name });
  }, [cands]);
  const closeDetails = useCallback(() => { if (history.state?.details) history.back(); else setDetailsId(null); }, []);

  const newCraving = useCallback(() => {
    setMessages([]); setPrefs(null); setCands([]); setAsked([]); setDetailsId(null); setPendingText(null);
  }, []);

  const detail = detailsId ? ranked.find((c) => c.id === detailsId) : undefined;
  const detailRank = detail ? ranked.findIndex((c) => c.id === detail.id) + 1 : 0;
  const firstUserText = (messages.find((m) => m.kind === 'user') as Extract<Msg, { kind: 'user' }> | undefined)?.text;

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <button className="brand" onClick={newCraving} aria-label="Pickd home">
            <span className="brand__name">Pickd</span>
            <span className="mono muted small">{origin || 'Bay Area · Biryani'}</span>
          </button>
          {started && <button className="btn btn--outline btn--sm" onClick={newCraving}><SlidersIcon /> New craving</button>}
        </div>
      </header>

      {demo && (
        <div className="demo-banner" role="status">Demo mode: these restaurants and reviews are made up. Add API keys to search for real.</div>
      )}

      {!started ? (
        <main className="start">
          <div className="start__inner">
            <span className="pill">Biryani concierge</span>
            <h1 className="display-xl">What kind of biryani are you craving tonight?</h1>
            <p className="muted lead">Describe the style, meat, spice or oiliness in plain words. I'll check nearby kitchens and read the reviews for you.</p>

            <div className="card loc">
              <div className="row-between">
                <label htmlFor="loc" className="label">Where are we looking?</label>
                <button className="link-btn" onClick={useMyLocation} disabled={locating}>{locating ? 'Locating…' : loc.lat ? 'Using your location ✓' : 'Use my location'}</button>
              </div>
              <div className="input-icon">
                <PinIcon color="var(--secondary)" />
                <input id="loc" value={loc.text} placeholder={loc.lat ? 'Current location' : 'City or neighborhood, e.g. Fremont'} onChange={(e) => setLoc({ text: e.target.value })} />
              </div>
            </div>

            <Composer large placeholder="Tell me what you're craving…" onSubmit={submit} onMic={speech.supported ? openVoice : undefined} value={draft} onChange={setDraft} />

            <div className="starters">
              <span className="label muted">Try something like</span>
              <div className="starters__grid">
                {STARTERS.map((s) => <button key={s} className="starter" onClick={() => submit(s)}>“{s}”</button>)}
              </div>
              <div className="chips">
                {STYLES.map((s) => <button key={s} className="chip chip--btn" onClick={() => submit(`${s} biryani`)}>{s}</button>)}
              </div>
            </div>
          </div>
        </main>
      ) : (
        <div className="layout">
          {prefs && (
            <aside className="rail">
              <span className="mono accent-text">Your craving</span>
              {firstUserText && <p className="rail__quote">“{firstUserText}”</p>}
              <dl className="rail__list">
                {prefsSummary(prefs).map(([k, v]) => (<div key={k}><dt>{k}</dt><dd className="mono">{v}</dd></div>))}
              </dl>
            </aside>
          )}

          <main className="thread-col">
            {detail ? (
              <Details c={detail} rank={detailRank} prefs={prefs!} onBack={closeDetails} />
            ) : (
              <div className="thread">
                {messages.map((m) => {
                  switch (m.kind) {
                    case 'user': return <div key={m.id} className="bubble">{m.text}</div>;
                    case 'assistant': return (
                      <div key={m.id} className="assistant">
                        <span className="mono accent-text">Pickd{m.tag ? ` · ${m.tag}` : ''}</span>
                        <p className="assistant__text">{m.text}</p>
                      </div>
                    );
                    case 'question': return (
                      <QuestionCard key={m.id} q={m.q} answered={m.answered} onPick={(o) => answerQuestion(m.id, m.q, o)} onSkip={() => skipQuestions(m.id)} />
                    );
                    case 'picks': return <Picks key={m.id} picks={m.picks} total={m.total} title={m.title} onOpen={openDetails} />;
                    case 'answer': return <AnswerCard key={m.id} a={m.answer} onSuggest={(s) => void reply(s)} />;
                    case 'location': return (
                      <div key={m.id} className="card loc">
                        <form className="input-icon" onSubmit={(e) => { e.preventDefault(); const v = (e.currentTarget.elements.namedItem('loc2') as HTMLInputElement).value.trim(); if (v) submitLocation(v); }}>
                          <PinIcon color="var(--secondary)" />
                          <label className="sr-only" htmlFor="loc2">City or neighborhood</label>
                          <input id="loc2" name="loc2" placeholder="City or neighborhood" />
                        </form>
                        <button className="link-btn" onClick={useMyLocation}>{locating ? 'Locating…' : 'Use my location'}</button>
                      </div>
                    );
                  }
                })}
                {busy === 'searching' && <Thinking chips={prefs ? prefsSummary(prefs).filter(([k]) => k !== 'Location').map(([, v]) => v).slice(0, 4) : []} />}
                {busy === 'thinking' && <div className="assistant"><span className="mono accent-text">Pickd</span><p className="typing" aria-label="Thinking"><span /><span /><span /></p></div>}
                <div ref={threadEnd} className="thread-end" />
              </div>
            )}

            <div className="dock">
              <Composer
                placeholder={detail ? `Ask about ${detail.name}: parking, family packs…` : awaitingAnswer ? 'Or answer in your own words…' : 'Ask a follow-up: biggest portion? least oily?'}
                onSubmit={(t) => { const about = detail ? `${t} (about ${detail.name})` : t; if (detail) closeDetails(); void reply(about); }}
                onMic={speech.supported ? openVoice : undefined}
                disabled={busy !== null}
                value={draft}
                onChange={setDraft}
              />
              <p className="fineprint">Restaurant info and reviews from Google. Pickd reads them with AI and can make mistakes. Check details with the restaurant.</p>
            </div>
          </main>
        </div>
      )}

      {voiceOpen && (
        <Listening
          listening={speech.listening}
          transcript={speech.transcript}
          error={speech.error}
          onDone={voiceSubmit}
          onTypeInstead={voiceToText}
          onRetry={speech.start}
        />
      )}
    </div>
  );
}
