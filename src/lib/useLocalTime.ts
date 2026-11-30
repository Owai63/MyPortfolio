import { useEffect, useState } from 'react';

const FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Riyadh',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** Wall-clock time in Riyadh (HH:mm, Latin digits like every other figure on
 *  the site). Ticks on the minute, so it costs one render a minute. */
export function useRiyadhTime(): string {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer = 0;
    const tick = () => {
      setNow(new Date());
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    return () => window.clearTimeout(timer);
  }, []);

  return FORMAT.format(now);
}
