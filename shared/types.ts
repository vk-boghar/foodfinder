// Shared types used by the browser app and the Cloudflare functions.

export type Mode = 'pickup' | 'delivery' | 'dinein' | 'any';

/** What the person wants. Anything left undefined is "not said yet". */
export interface Prefs {
  /** The search phrase sent to Places, e.g. "goat dum biryani". */
  dish: string;
  /** Regional style if mentioned: Hyderabadi, Ambur, Dindigul, Lucknowi, Kolkata… */
  style?: string;
  protein?: 'goat' | 'mutton' | 'chicken' | 'lamb' | 'veg' | 'egg' | 'shrimp' | 'fish' | 'beef' | 'paneer';
  /** 1 = mild … 5 = very hot */
  heat?: number;
  /** 'light' when they asked for not oily / not greasy */
  oil?: 'light' | 'any';
  mode: Mode;
  partySize?: number;
  /** Free-text place, e.g. "Fremont" or "Livermore, CA" */
  locationText?: string;
  boneIn?: boolean | 'either';
  /** Max drive minutes they accept */
  maxMinutes?: number;
  /** Things they asked for that don't fit a field: "big portions", "salan included", "parking"… */
  extras?: string[];
}

export interface Review {
  text: string;
  rating?: number;
  when?: string;
  /** Reviewer display name, shown with any quote (Google requires attribution). */
  author?: string;
}

export interface Quote {
  text: string;
  author?: string;
}

/** A restaurant as returned by Places (or the demo data), before analysis. */
export interface Place {
  id: string;
  name: string;
  address?: string;
  lat: number;
  lng: number;
  rating?: number;
  ratingCount?: number;
  priceLevel?: number; // 1–4
  openNow?: boolean;
  hoursToday?: string;
  phone?: string;
  website?: string;
  mapsUrl?: string;
  delivery?: boolean;
  takeout?: boolean;
  dineIn?: boolean;
  reviews: Review[];
}

/** One review-derived attribute. level is 1–5 or null when reviews don't say. */
export interface Signal {
  level: number | null;
  mentions: number;
}

export interface Signals {
  /** Does this place actually serve what they asked for, per menu/review evidence? */
  matchesDish: boolean | null;
  heat: Signal; // 1 mild … 5 very hot
  oil: Signal; // 1 light … 5 greasy
  tenderness: Signal; // 1 tough … 5 fall-apart
  rice: Signal; // 1 mushy … 5 long separate grains
  portion: Signal; // 1 small … 5 huge
  boneIn: boolean | null;
  waitMentions: number;
  summary: string;
  loved: string[];
  watch: string[];
  /** Short verbatim snippets from reviews (checked to exist in the review text). */
  quotes: Quote[];
}

export interface Candidate extends Place {
  distanceMi: number;
  minutes: number; // estimated drive time
  signals: Signals;
}

export interface Scored extends Candidate {
  match: number; // 0–100
}

export interface QuestionOption {
  id: string;
  label: string;
  count: number;
  patch: Partial<Prefs>;
}

export interface Question {
  id: string;
  prompt: string;
  options: QuestionOption[];
}

export interface CompareRow {
  id: string;
  name: string;
  value: number; // 0–100 bar width
  note: string;
}

export interface Answer {
  text: string;
  compare?: CompareRow[];
  /** Short follow-up suggestions the user can tap. */
  suggestions?: string[];
  /** Full updated preferences when the question changed what they want, e.g. "make it chicken". */
  patch?: Prefs;
  /** True when the patch needs a brand-new search (new dish or new place). */
  needsNewSearch?: boolean;
}

export interface SearchRequest {
  text: string;
  lat?: number;
  lng?: number;
  locationText?: string;
  /** Preferences already known from earlier turns (for a re-search). */
  prefs?: Partial<Prefs>;
  session?: string;
}

export interface SearchResponse {
  prefs: Prefs;
  origin: { lat: number; lng: number; label: string };
  candidates: Candidate[];
  demo: boolean;
  /** Set when the search could not run, with a message to show. */
  error?: string;
}

export interface InterpretRequest {
  text: string;
  prefs: Prefs;
  session?: string;
}

export interface InterpretResponse {
  prefs: Prefs;
  needsNewSearch: boolean;
}

export interface AnswerRequest {
  question: string;
  prefs: Prefs;
  candidates: Candidate[];
  session?: string;
}

export type TrackType =
  | 'page_view'
  | 'outbound'
  | 'question_answered'
  | 'questions_skipped'
  | 'details_opened'
  | 'voice_used';

export interface TrackEvent {
  type: TrackType;
  session?: string;
  placeId?: string;
  placeName?: string;
  action?: string;
  meta?: Record<string, string | number | boolean>;
}
