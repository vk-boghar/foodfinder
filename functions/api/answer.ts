// POST /api/answer — follow-up questions about the picks ("which has the biggest
// portion?"). Uses the analysed data the browser already has; no new search.

import type { AnswerRequest, Candidate } from '../../shared/types';
import { answer } from '../_lib/ai';
import { logEvent } from '../_lib/analytics';
import type { Env } from '../_lib/env';
import { clientIp, clip, json, readJson } from '../_lib/http';
import { allow } from '../_lib/ratelimit';

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const body = await readJson<AnswerRequest>(request, 200_000);
  const question = clip(body?.question, 300);
  if (!body || !question || !body.prefs || !Array.isArray(body.candidates)) return json({ error: 'bad request' }, 400);
  if (!allow(`${clientIp(request)}:ai`, 40, 10 * 60_000)) return json({ error: 'Slow down a little and try again.' }, 429);

  const candidates = body.candidates
    .filter((c): c is Candidate => !!c && typeof c.id === 'string' && typeof c.name === 'string' && !!c.signals)
    .slice(0, 10);
  const result = await answer(env, question, body.prefs, candidates);
  waitUntil(logEvent(env, { type: 'followup', session: body.session, query: question, meta: { newSearch: !!result.needsNewSearch } }));
  return json(result);
};
