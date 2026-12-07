import { useEffect } from 'react';
import { KeyboardIcon, MicIcon } from './Icons';

interface Props {
  listening: boolean;
  transcript: string;
  error: string | null;
  onDone: (text: string) => void;
  onTypeInstead: (text: string) => void;
  onRetry: () => void;
}

const BARS = [10, 18, 26, 14, 22, 28, 16, 24, 12, 20, 26, 14, 18, 10];

/** Bottom sheet shown only after the mic is tapped. */
export function Listening({ listening, transcript, error, onDone, onTypeInstead, onRetry }: Props) {
  // Finish automatically when the browser stops hearing speech.
  useEffect(() => {
    if (!listening && transcript && !error) {
      const t = setTimeout(() => onDone(transcript), 700);
      return () => clearTimeout(t);
    }
  }, [listening, transcript, error, onDone]);

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="Voice input">
      <section className="sheet">
        <span className="sheet__handle" />
        <div className="sheet__status">
          <span className={`dot${listening ? ' dot--pulse' : ''}`} />
          <span className="mono accent-text">{listening ? 'Listening…' : error ? 'Mic stopped' : transcript ? 'Got it' : 'Starting mic…'}</span>
        </div>
        <div className="mic-orb">
          {listening && <span className="mic-orb__halo" />}
          <span className="mic-orb__ring" />
          <button className="mic-orb__core" aria-label={listening ? 'Listening' : 'Listen again'} onClick={listening ? undefined : onRetry}>
            <MicIcon size={30} color="#fff" />
          </button>
        </div>
        {listening && (
          <div className="wave" aria-hidden="true">
            {BARS.map((h, i) => <span key={i} style={{ height: h, animationDelay: `${(i * 0.07).toFixed(2)}s` }} />)}
          </div>
        )}
        <p className="sheet__transcript">
          {transcript ? `“${transcript}”` : error ?? 'Say something like “spicy goat biryani for pickup near Fremont”.'}
        </p>
        <div className="sheet__actions">
          <button className="btn btn--outline" onClick={() => onTypeInstead(transcript)}><KeyboardIcon /> Type instead</button>
          <button className="btn btn--primary" disabled={!transcript} onClick={() => onDone(transcript)}>Done</button>
        </div>
      </section>
    </div>
  );
}
