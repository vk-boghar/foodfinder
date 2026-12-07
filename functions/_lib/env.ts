/// <reference types="@cloudflare/workers-types" />

export interface Env {
  /** Google Maps Platform key with Places API (New) and Geocoding API enabled. Missing = demo mode. */
  GOOGLE_MAPS_KEY?: string;
  /** Key for an OpenAI-compatible chat API. Default provider: Google Gemini. Missing = keyword fallback. */
  LLM_API_KEY?: string;
  /** Defaults to Gemini's OpenAI-compatible endpoint. */
  LLM_BASE_URL?: string;
  /** Defaults to gemini-2.5-flash-lite (cheapest capable model at time of writing). */
  LLM_MODEL?: string;
  /** Cloudflare D1 database for anonymous usage events. Optional. */
  DB?: D1Database;
  /** Secret for GET /api/stats?key=… */
  STATS_KEY?: string;
  /** Max real (paid) searches per UTC day across all users. Default 40 (about Google's free monthly allowance). */
  DAILY_SEARCH_CAP?: string;
}

export const DEFAULT_LLM_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
export const DEFAULT_LLM_MODEL = 'gemini-2.5-flash-lite';
