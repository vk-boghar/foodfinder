import { useState, type FormEvent } from 'react';
import { MicIcon, SendIcon } from './Icons';

interface Props {
  placeholder: string;
  onSubmit: (text: string) => void;
  onMic?: () => void;
  disabled?: boolean;
  large?: boolean;
  value?: string;
  onChange?: (v: string) => void;
  autoFocus?: boolean;
}

/** Text first; the mic is an optional extra next to Send. */
export function Composer({ placeholder, onSubmit, onMic, disabled, large, value, onChange, autoFocus }: Props) {
  const [own, setOwn] = useState('');
  const text = value ?? own;
  const setText = onChange ?? setOwn;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || disabled) return;
    onSubmit(t);
    setText('');
  };

  return (
    <form className={`composer${large ? ' composer--large' : ''}`} onSubmit={submit}>
      <label className="sr-only" htmlFor={large ? 'craving' : 'reply'}>{placeholder}</label>
      <input
        id={large ? 'craving' : 'reply'}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="send"
        autoFocus={autoFocus}
        maxLength={300}
      />
      {onMic && (
        <button type="button" className="icon-btn icon-btn--soft" aria-label="Speak instead" onClick={onMic} disabled={disabled}>
          <MicIcon color="var(--secondary)" />
        </button>
      )}
      <button type="submit" className="icon-btn icon-btn--primary" aria-label="Send" disabled={disabled || !text.trim()}>
        <SendIcon color="#fff" />
      </button>
    </form>
  );
}
