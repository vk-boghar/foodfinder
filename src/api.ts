import type {
  Answer, AnswerRequest, Candidate, InterpretResponse, Prefs, SearchRequest, SearchResponse, TrackEvent,
} from '../shared/types';

/** Random per-tab id so analytics can count journeys. Not stored anywhere else. */
function makeSession(): string {
  try {
    const existing = sessionStorage.getItem('pickd.session');
    if (existing) return existing;
    const id = crypto.randomUUID();
    sessionStorage.setItem('pickd.session', id);
    return id;
  } catch {
    return Math.random().toString(36).slice(2);
  }
}
export const session = makeSession();

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok && !data.error) throw new Error(`Request failed (${res.status})`);
  return data;
}

export function search(req: Omit<SearchRequest, 'session'>): Promise<SearchResponse> {
  return post('/api/search', { ...req, session });
}

export function interpret(text: string, prefs: Prefs): Promise<InterpretResponse & { error?: string }> {
  return post('/api/interpret', { text, prefs, session });
}

export function ask(question: string, prefs: Prefs, candidates: Candidate[]): Promise<Answer & { error?: string }> {
  const body: AnswerRequest = { question, prefs, candidates: candidates.slice(0, 8), session };
  return post('/api/answer', body);
}

export function track(e: Omit<TrackEvent, 'session'>): void {
  const payload = JSON.stringify({ ...e, session });
  try {
    if (navigator.sendBeacon?.('/api/track', new Blob([payload], { type: 'text/plain' }))) return;
  } catch { /* fall back to fetch */ }
  fetch('/api/track', { method: 'POST', body: payload, keepalive: true }).catch(() => {});
}
