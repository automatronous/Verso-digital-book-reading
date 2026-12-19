import { db } from "../db";
export function day(ms: number) {
  return new Date(ms).toLocaleDateString("sv-SE");
}
export function activeSeconds(
  last: number,
  now: number,
  action: number,
  hidden: boolean,
) {
  return hidden
    ? 0
    : Math.max(
        0,
        Math.min(15000, Math.min(now, action + 120000) - last) / 1000,
      );
}
export function activity(book: string, signal: AbortSignal) {
  let start = Date.now(),
    id = crypto.randomUUID(),
    seconds = 0,
    last = start,
    action = start;
  const active = () => {
    action = Date.now();
  };
  function tick() {
    const now = Date.now();
    if (day(now) !== day(start) || now - action > 135000) {
      start = now;
      id = crypto.randomUUID();
      seconds = 0;
    }
    const delta = activeSeconds(last, now, action, document.hidden);
    last = now;
    if (delta) {
      seconds += delta;
      const row = { book, start, id, seconds };
      void db.transaction("rw", db.books, db.sessions, async () => {
        if (await db.books.get(book)) await db.sessions.put(row);
      });
    }
  }
  for (const event of [
    "pointerdown",
    "keydown",
    "scroll",
    "wheel",
    "touchstart",
  ])
    window.addEventListener(event, active, { signal, capture: true });
  document.addEventListener(
    "visibilitychange",
    () => {
      last = Date.now();
      if (!document.hidden) active();
    },
    { signal },
  );
  const timer = setInterval(tick, 10000);
  signal.addEventListener("abort", () => {
    clearInterval(timer);
    tick();
  });
  return active;
}
