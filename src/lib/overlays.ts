/* ============================================================================
   overlays — open the palette / assistant from anywhere, and know whether the
   assistant can actually answer
   ----------------------------------------------------------------------------
   The header, the mobile dock, the command palette, the contact section and
   the chat widget all live in different subtrees. They talk through two
   window events rather than a context, so none of them has to sit inside
   another's provider.

   The assistant needs a server (it holds the Gemini key). The static GitHub
   Pages build calls the droplet; a local `npm run dev` calls whatever runs on
   :8080. Either can be down, and an assistant that can only ever reply "sorry,
   I could not reach the assistant" is worse than no assistant. So the server's
   /api/health is probed once per session, and every entry point to the chat
   is shown only once that probe has said yes.
   ========================================================================== */

import { useEffect, useSyncExternalStore } from 'react';

type OverlayName = 'palette' | 'chat';

export function openOverlay(name: OverlayName) {
  window.dispatchEvent(new CustomEvent(`overlay:${name}`));
}
export const openPalette = () => openOverlay('palette');
export const openChat = () => openOverlay('chat');

export function useOverlayEvent(name: OverlayName, handler: () => void) {
  useEffect(() => {
    const h = () => handler();
    window.addEventListener(`overlay:${name}`, h);
    return () => window.removeEventListener(`overlay:${name}`, h);
  }, [name, handler]);
}

/* Which overlay currently owns the screen, mirrored onto <html data-overlay>
   so unrelated chrome (the dock, the header) can step aside in CSS alone. */
const owners = new Set<string>();
export function claimScreen(owner: string, on: boolean) {
  if (on) owners.add(owner);
  else owners.delete(owner);
  const root = document.documentElement;
  if (owners.size) root.dataset.overlay = [...owners].join(' ');
  else delete root.dataset.overlay;
}

/* --- assistant availability --------------------------------------------- */

export const CHAT_ENDPOINT =
  (import.meta.env.VITE_CHAT_ENDPOINT as string | undefined) || '/api/chat';

/** The health route sits beside the chat route on the same server. An
 *  endpoint that does not end in /chat cannot be probed, and is trusted. */
const HEALTH = /\/chat\/?$/.test(CHAT_ENDPOINT)
  ? CHAT_ENDPOINT.replace(/\/chat\/?$/, '/health')
  : null;

export type ChatState = 'unknown' | 'up' | 'down';

let state: ChatState = 'unknown';
const subscribers = new Set<() => void>();
let probe: Promise<void> | null = null;

function set(next: ChatState) {
  state = next;
  subscribers.forEach((fn) => fn());
}

export function probeChat(): Promise<void> {
  if (probe) return probe;
  probe = (async () => {
    if (!HEALTH) return set('up');
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 7000);
    try {
      const res = await fetch(HEALTH, {
        signal: ctrl.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        // 404 from a static host, 5xx from a broken one: no assistant
        set('down');
        return;
      }
      const data = (await res.json().catch(() => undefined)) as
        | { ok?: boolean; keyConfigured?: boolean }
        | undefined;
      /* A 200 that is not JSON is this app's own Express server answering
         from its SPA fallback — a server that predates the health route but
         still serves /api/chat. Trust it rather than hide a working
         assistant. A health route that says the key is missing is believed. */
      set(data === undefined || (data.ok && data.keyConfigured !== false) ? 'up' : 'down');
    } catch {
      set('down');
    } finally {
      window.clearTimeout(timer);
    }
  })();
  return probe;
}

function subscribe(fn: () => void) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function useChatState(): ChatState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}
