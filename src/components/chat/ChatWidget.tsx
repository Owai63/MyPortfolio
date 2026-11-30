import { useCallback, useEffect, useRef, useState } from 'react';
import { useUi, useLang } from '../../i18n/useContent';
import { downloadCv } from '../../lib/cv/downloadCv';
import {
  CHAT_ENDPOINT,
  claimScreen,
  probeChat,
  useChatState,
  useOverlayEvent,
} from '../../lib/overlays';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { useFocusTrap } from '../../lib/useFocusTrap';
import { getLenis } from '../../lib/useLenis';
import { Icon } from '../ui/Icon';
import styles from './ChatWidget.module.scss';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * The portfolio assistant.
 *
 * It only appears once the server behind it has answered a health check — on
 * a static mirror with no reachable backend there is simply no assistant,
 * rather than one that can only apologise. On a desktop it is a small
 * floating panel; on a phone it is a full-screen sheet opened from the dock.
 */
export function ChatWidget() {
  const ui = useUi();
  const { lang } = useLang();
  const state = useChatState();
  const narrow = useMediaQuery('(max-width: 899.98px)');

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const panelRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);

  // Probe once the page has settled — never in the way of first paint.
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const start = () => void probeChat();
    if (w.requestIdleCallback) w.requestIdleCallback(start, { timeout: 3000 });
    else window.setTimeout(start, 1500);
  }, []);

  useOverlayEvent('chat', useCallback(() => setOpen(true), []));

  // Auto-scroll to the newest message.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  // Esc closes; on a phone the sheet owns the screen.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    let release = () => {};
    if (narrow) {
      claimScreen('chat', true);
      const lenis = getLenis();
      lenis?.stop();
      const root = document.documentElement;
      const prev = root.style.overflow;
      root.style.overflow = 'hidden';
      release = () => {
        claimScreen('chat', false);
        lenis?.start();
        root.style.overflow = prev;
      };
    }
    return () => {
      window.removeEventListener('keydown', onKey);
      release();
    };
  }, [open, narrow]);

  useFocusTrap(panelRef, open && narrow, inputRef);
  useEffect(() => {
    if (open && !narrow) window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 120);
  }, [open, narrow]);

  const close = () => {
    setOpen(false);
    if (!narrow) fabRef.current?.focus({ preventScroll: true });
  };

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || busy) return;
    setError(false);
    setInput('');
    const next: Msg[] = [...messages, { role: 'user', content }];
    setMessages(next);
    setBusy(true);
    try {
      const res = await fetch(CHAT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next, lang }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        code?: string;
      };
      // A spent API quota is a wait-and-retry condition, not a dead assistant —
      // say so instead of claiming we could not reach it.
      if (res.status === 429 || data.code === 'rate_limited') {
        setError(true);
        setMessages((m) => [...m, { role: 'assistant', content: ui.chatBusy }]);
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      if (!data.reply) throw new Error('empty');
      setMessages((m) => [...m, { role: 'assistant', content: data.reply as string }]);
    } catch {
      setError(true);
      setMessages((m) => [...m, { role: 'assistant', content: ui.chatError }]);
    } finally {
      setBusy(false);
    }
  };

  if (state !== 'up') return null;

  const suggestions = [ui.chatSuggest1, ui.chatSuggest2, ui.chatSuggest3];

  return (
    <>
      {!narrow && (
        <button
          ref={fabRef}
          type="button"
          className={`${styles.fab} ${open ? styles.fabHidden : ''}`}
          aria-label={ui.chatOpen}
          aria-expanded={open}
          aria-controls="assistant"
          onClick={() => setOpen(true)}
        >
          <Icon name="spark" size={17} />
          <span>{ui.chatFab}</span>
        </button>
      )}

      <section
        id="assistant"
        ref={panelRef}
        className={`${styles.panel} ${open ? styles.panelOpen : ''}`}
        role="dialog"
        aria-modal={narrow ? 'true' : undefined}
        aria-labelledby="assistant-title"
        {...(open ? {} : { inert: '' })}
      >
        <header className={styles.head}>
          <span className={styles.avatar} aria-hidden="true">
            <Icon name="spark" size={18} />
          </span>
          <div className={styles.headText}>
            <h2 id="assistant-title" className={styles.title}>
              {ui.chatTitle}
            </h2>
            <p className={styles.subtitle}>{ui.chatSubtitle}</p>
          </div>
          <button type="button" className={styles.close} aria-label={ui.chatClose} onClick={close}>
            <Icon name="close" size={18} />
          </button>
        </header>

        <div className={styles.list} ref={listRef} aria-live="polite" data-lenis-prevent>
          <div className={`${styles.msg} ${styles.bot}`}>{ui.chatGreeting}</div>

          {messages.length === 0 && (
            <div className={styles.suggestions}>
              {suggestions.map((s) => (
                <button key={s} type="button" className={styles.chip} onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}

          {messages.map((m, i) => (
            <div
              key={i}
              className={`${styles.msg} ${m.role === 'user' ? styles.user : styles.bot} ${
                error && i === messages.length - 1 && m.role === 'assistant' ? styles.errMsg : ''
              }`}
            >
              {m.content}
            </div>
          ))}

          {busy && (
            <div className={`${styles.msg} ${styles.bot} ${styles.typing}`}>
              <span />
              <span />
              <span />
            </div>
          )}
        </div>

        <div className={styles.cvRow}>
          <button type="button" className={styles.cvChip} onClick={() => downloadCv(lang)}>
            <Icon name="download" size={15} />
            {ui.chatDownloadCv}
          </button>
        </div>

        <form
          className={styles.inputRow}
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input
            ref={inputRef}
            type="text"
            className={styles.input}
            placeholder={ui.chatPlaceholder}
            aria-label={ui.chatPlaceholder}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            enterKeyHint="send"
          />
          <button
            type="submit"
            className={styles.send}
            aria-label={ui.chatSend}
            disabled={busy || !input.trim()}
          >
            <Icon name="arrow" size={18} />
          </button>
        </form>

        <p className={styles.disclaimer}>{ui.chatDisclaimer}</p>
      </section>
    </>
  );
}
