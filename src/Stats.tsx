import { estimate } from "./services/pace";
import { useLiveQuery } from "dexie-react-hooks";
import type { Book } from "./model";
import { db, preference, initial } from "./db";
import { day } from "./services/activity";
export default function Stats({ books }: { books: Book[] }) {
  const pace = estimate(books.flatMap((b) => b.pace ?? []));
  const entries = useLiveQuery(() => db.sessions.toArray()) ?? [];
  const { goal } = useLiveQuery(() => db.prefs.get("global")) ?? initial;
  const ids = new Set(books.map((b) => b.id)),
    sessions = entries.filter((e) => ids.has(e.book));
  const days = new Map<string, number>(),
    totals = new Map<string, number>();
  let sum = 0;
  for (const e of sessions) {
    const d = day(e.start);
    days.set(d, (days.get(d) ?? 0) + e.seconds);
    totals.set(e.book, (totals.get(e.book) ?? 0) + e.seconds);
    sum += e.seconds;
  }
  const date = (i: number) => {
    const now = new Date();
    return day(now.setDate(now.getDate() - i));
  };
  const time = (n: number) =>
    Math.floor(n / 60) + "m " + Math.floor(n % 60) + "s";
  const period = (n: number) =>
    time(
      Array.from({ length: n }, (_, i) => days.get(date(i)) ?? 0).reduce(
        (a, b) => a + b,
        0,
      ),
    );
  let streak = 0;
  while (days.has(date(streak))) streak++;
  return (
    <section className="stack">
      <h1 className="heading">Statistics</h1>
      <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
        {Object.entries({
          Today: period(1),
          "Last 7 days": period(7),
          "Last 30 days": period(30),
          Completed: books.filter((b) => b.status === "Completed").length,
          Reading: books.filter((b) => b.status === "Reading").length,
          "Current streak": streak + " days",
          "Average session": time(sum / (sessions.length || 1)),
        }).map(([name, v]) => (
          <div key={name}>
            {name}
            <h2>{v}</h2>
          </div>
        ))}
      </div>
      <p>
        {pace
          ? "Estimated reading speed · " + pace + " words/min"
          : "Reading speed needs five measured EPUB page turns."}{" "}
        Uses the median of timed forward turns in paginated text. Skims and idle
        pages are excluded.
      </p>
      <label>
        Daily goal in minutes
        <input
          type="number"
          min="1"
          max="1440"
          defaultValue={goal}
          key={goal}
          onBlur={(e) => {
            if (e.target.checkValidity() && e.target.value)
              void preference({ goal: +e.target.value });
          }}
        />
      </label>
      <h3>Last 12 weeks</h3>
      <div className="grid grid-cols-12 gap-1">
        {Array.from({ length: 84 }, (_, i) => {
          const d = date(83 - i),
            s = days.get(d) ?? 0;
          return (
            <div
              className="h-5 rounded-sm"
              key={d}
              title={d + " · " + time(s)}
              style={{
                background: s
                  ? "rgba(153,63,33," +
                    Math.min(1, 0.25 + s / (goal * 60)) +
                    ")"
                  : "#e9e6df",
              }}
            />
          );
        })}
      </div>
      <p className="small">
        Darker days approach your goal. Active time pauses in hidden tabs and
        after two minutes of inactivity.
      </p>
      {books.map((b) => (
        <div className="row" key={b.id}>
          {b.title}
          <span>{time(totals.get(b.id) ?? 0)}</span>
        </div>
      ))}
    </section>
  );
}
