// POST /api/interpret — a free-text reply mid-conversation ("needs parking",
// "make it chicken"). Updates preferences; says whether a new search is needed.

import type { InterpretRequest, InterpretResponse } from '../../shared/types';
import { interpret } from '../_lib/ai';
import { logEvent } from '../_lib/analytics';
import type { Env } from '../_lib/env';
import { clientIp, clip, json, readJson } from '../_lib/http';
import { allow } from '../_lib/ratelimit';

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const body = await readJson<InterpretRequest>(request);
  const text = clip(body?.text, 300);
  if (!body || !text || !body.prefs || typeof body.prefs.dish !== 'string') return json({ error: 'bad request' }, 400);
  if (!allow(`${clientIp(request)}:ai`, 40, 10 * 60_000)) return json({ error: 'Slow down a little and try again.' }, 429);

  const result = await interpret(env, text, body.prefs);
  waitUntil(logEvent(env, { type: 'refine', session: body.session, query: text, meta: { newSearch: result.needsNewSearch } }));
  const res: InterpretResponse = { prefs: result.prefs, needsNewSearch: result.needsNewSearch };
  return json(res);
};
