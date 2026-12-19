import { Ocr } from "./components/Ocr";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  List,
  Search,
  Type,
  Bookmark,
  NotebookPen,
  Maximize,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Eye,
} from "lucide-react";
import { activity } from "./services/activity";
import { Icon, Dialog } from "./components/ui";
import { Selection } from "./components/Selection";
import { Notes, colors } from "./components/Notes";
import { Contents } from "./components/Contents";
import { Appearance } from "./components/Appearance";
import { palette } from "./engines/types";
import { preference } from "./db";
import { useParams, Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { db, original, initial } from "./db";
import { report } from "./messages";
import type { ReaderEngine, Passage } from "./engines/types";
import type { Book, Position, Settings } from "./model";
export default function Reader() {
  const { id } = useParams();
  const host = useRef<HTMLDivElement>(null);
  const [engine, set] = useState<ReaderEngine>(),
    [position, move] = useState<Position>(),
    [book, load] = useState<Book>(),
    [settings, style] = useState<Settings>(initial.settings),
    [passage, select] = useState<Passage | null>(null);
  const [failure, fail] = useState(false);
  const [panel, show] = useState(""),
    [quiet, hide] = useState(false),
    [local, override] = useState(false);
  const marks = useLiveQuery(
    () => db.marks.where("book").equals(id!).toArray(),
    [id],
  );
  const callback = useRef({
    key: (e: KeyboardEvent) => {
      void e;
    },
    tap: (n: number) => {
      void n;
    },
  });
  const pdf = book?.format === "PDF";
  const [background, color] = palette(settings);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme:dark)");
    function update() {
      if (settings.theme === "System") {
        style({ ...settings });
        engine?.style(settings);
      }
    }
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [settings, engine]);
  function change(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    style(next);
    engine?.style(next);
    if (local) void db.books.update(id!, { prefs: next });
    else void preference({ settings: next });
  }
  async function save(text = "", note = "Bookmark", color = colors[0]) {
    if (!position) return;
    const anchor = position;
    await db.transaction("rw", db.books, db.marks, async () => {
      if (!(await db.books.get(id!)))
        throw Error("This book was removed in another tab.");
      await db.marks.add({
        id: crypto.randomUUID(),
        book: id!,
        position: text && passage ? passage.position : anchor,
        text,
        note,
        color,
        created: Date.now(),
        rects: text ? passage?.rects : undefined,
      });
    });
    select(null);
    if (!text) show("Notebook");
  }
  function turn(dir: number) {
    if (passage) select(null);
    engine?.turn(dir);
    if (
      settings.animate &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      host.current?.animate(
        settings.physical
          ? [
              {
                transformOrigin: dir > 0 ? "left center" : "right center",
                transform: "perspective(1500px) rotateY(" + dir * 5 + "deg)",
                filter: "brightness(.93)",
              },
              {
                transformOrigin: dir > 0 ? "left center" : "right center",
                transform: "perspective(1500px) rotateY(0deg)",
                filter: "brightness(1)",
              },
            ]
          : [{ opacity: 0.78 }, { opacity: 1 }],
        {
          duration: 150,
        },
      );
  }
  callback.current = {
    key(e) {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        panel ||
        /INPUT|TEXTAREA|SELECT/.test((e.target as Element)?.tagName) ||
        (e.key === " " && /BUTTON|A/.test((e.target as Element)?.tagName))
      )
        return;
      const keys: Record<string, () => void> = {
        ArrowRight: () => turn(1),
        PageDown: () => turn(1),
        ArrowLeft: () => turn(-1),
        PageUp: () => turn(-1),
        b: () => save(),
        f: () => show("Search"),
        a: () => show("Appearance"),
        Escape: () => hide(false),
        " ": () => hide((v) => !v),
      };
      if (Object.hasOwn(keys, e.key)) {
        e.preventDefault();
        keys[e.key]();
      }
    },
    tap(n) {
      if (!settings.click || passage) return;
      if (n < 0.22) turn(-1);
      else if (n > 0.78) turn(1);
      else hide((v) => !v);
    },
  };
  useEffect(() => {
    if (marks && engine) engine.annotate(marks);
  }, [marks, engine]);
  useEffect(() => {
    const ac = new AbortController();
    let reader: ReaderEngine | undefined;
    let pending: Position | undefined, timer: number;
    function save() {
      if (pending && id) {
        void db.books.update(id, { pos: pending, last: Date.now() });
        pending = undefined;
      }
    }
    document.addEventListener("visibilitychange", save, { signal: ac.signal });
    window.addEventListener("pagehide", save, { signal: ac.signal });
    async function start() {
      const b = await db.books.get(id!);
      if (!b) throw Error("Book unavailable");
      const prefs =
        b.prefs ?? (await db.prefs.get("global"))?.settings ?? initial.settings;
      load(b);
      style(prefs);
      override(!!b.prefs);
      const file = await original(b.hash);
      const adapter =
        b.format === "EPUB"
          ? await import("./engines/flow")
          : await import("./engines/pages");
      if (ac.signal.aborted) return;
      let track: () => void = () => {};
      const active = () => track();
      const key = (e: KeyboardEvent) => {
        active();
        callback.current.key(e);
      };
      window.addEventListener("keydown", key, { signal: ac.signal });
      reader = await adapter.open({
        file,
        host: host.current!,
        position: b.pos,
        settings: prefs,
        signal: ac.signal,
        select,
        error: report,
        move(p) {
          if (ac.signal.aborted) return;
          move(p);
          pending = p;
          clearTimeout(timer);
          timer = window.setTimeout(save, 200);
        },
        key,
        tap: (n) => callback.current.tap(n),
        sample(wpm) {
          void db.books
            .where("id")
            .equals(b.id)
            .modify((item) => {
              item.pace = [...(item.pace ?? []), wpm].slice(-30);
            });
        },
        active,
      });
      if (ac.signal.aborted) return reader.close();
      const mark = new URLSearchParams(location.search).get("mark");
      if (mark) {
        const m = await db.marks.get(mark);
        if (m && m.book === id)
          reader.go(m.position.cfi ?? m.position.index, m.position.offset);
        history.replaceState(history.state, "", location.pathname);
      }
      track = activity(b.id, ac.signal);
      set(reader);
      await db.books.update(b.id, {
        last: Date.now(),
        status: b.status === "Unread" ? "Reading" : b.status,
      });
    }
    void start().catch((e) => {
      if (!ac.signal.aborted) {
        fail(true);
        report(e);
      }
    });
    return () => {
      ac.abort();
      clearTimeout(timer);
      save();
      reader?.close();
    };
  }, [id]);
  const index = position?.index ?? 0;
  const touch = useRef(0);
  const close = () => show("");
  return (
    <main
      className={"reader " + (quiet ? "quiet" : "")}
      style={{ background, color }}
    >
      <header>
        <Link aria-label="Library" to="/">
          <ArrowLeft />
        </Link>
        <strong>{book?.title}</strong>
        <Icon name="Contents" action={() => show("Contents")}>
          <List />
        </Icon>
        <Icon name="Search" action={() => show("Search")}>
          <Search />
        </Icon>
        <Icon name="Appearance" action={() => show("Appearance")}>
          <Type />
        </Icon>
        <Icon name="Bookmark" action={() => save()}>
          <Bookmark />
        </Icon>
        <Icon name="Notebook" action={() => show("Notebook")}>
          <NotebookPen />
        </Icon>
        {document.fullscreenEnabled && (
          <Icon
            name="Fullscreen"
            action={() =>
              void (document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen())
            }
          >
            <Maximize />
          </Icon>
        )}
        <Icon name="Options" action={() => show("Options")}>
          <MoreHorizontal />
        </Icon>
      </header>
      {!engine && (
        <div className="opening" role="status">
          {failure
            ? "Could not open this book. Return to the library."
            : "Opening book…"}
        </div>
      )}
      <div
        ref={host}
        className="viewport"
        onClick={(e) => {
          if (pdf && !getSelection()?.toString())
            callback.current.tap(e.clientX / innerWidth);
        }}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = touch.current - e.changedTouches[0].clientX;
          if (pdf && Math.abs(dx) > 80 && !passage && settings.fit === "Page")
            turn(Math.sign(dx));
        }}
      />
      {quiet && (
        <button
          className="reveal"
          aria-label="Show controls"
          onClick={() => hide(false)}
        >
          <Eye />
        </button>
      )}
      {settings.focus && <div className="focusline" />}
      {pdf && settings.mode === "Reflow" && (
        <button
          className="reveal original"
          onClick={() => change({ mode: "Original" })}
        >
          Experimental · Original PDF ↩
        </button>
      )}
      <footer>
        <Icon name="Previous" action={() => turn(-1)}>
          <ChevronLeft />
        </Icon>
        <span>
          {position?.chapter}
          {!pdf && !!position?.section && (
            <span className="hidden md:inline">
              {" "}
              · {Math.round(position.section * 100)}% of section
            </span>
          )}
        </span>
        <input
          aria-label="Reading progress"
          type="range"
          min={0}
          max={1000}
          value={Math.round((position?.fraction ?? 0) * 1000)}
          onChange={(e) => engine?.seek(+e.target.value / 1000)}
        />
        {Math.round((position?.fraction ?? 0) * 100)}%
        <Icon name="Next" action={() => turn(1)}>
          <ChevronRight />
        </Icon>
      </footer>
      {passage && !panel && (
        <Selection
          p={passage}
          close={() => select(null)}
          save={(color, note) => save(passage.text, note, color)}
        />
      )}
      {panel && engine && (
        <Dialog title={panel} close={close}>
          {panel === "Recognize text" ? (
            <Ocr engine={engine} index={index} />
          ) : panel === "Appearance" ? (
            <Appearance
              {...{ pdf, local, change }}
              fixed={engine.fixed}
              s={settings}
              toggle={async () => {
                const next = local
                  ? ((await db.prefs.get("global"))?.settings ??
                    initial.settings)
                  : settings;
                await db.books.update(id!, {
                  prefs: local ? undefined : settings,
                });
                override(!local);
                style(next);
                engine.style(next);
              }}
            />
          ) : panel === "Notebook" ? (
            <Notes
              marks={marks ?? []}
              go={(m) => {
                engine.go(
                  m.position.cfi ?? m.position.index,
                  m.position.offset,
                );
                close();
              }}
            />
          ) : panel === "Options" ? (
            <>
              <button
                onClick={() => {
                  close();
                  hide(true);
                }}
              >
                Hide controls
              </button>
              {!pdf && (
                <div className="row">
                  <button
                    disabled={!index}
                    onClick={() => {
                      engine.go(index - 1);
                      close();
                    }}
                  >
                    Previous section
                  </button>
                  <button
                    disabled={index + 1 >= engine.count}
                    onClick={() => {
                      engine.go(index + 1);
                      close();
                    }}
                  >
                    Next section
                  </button>
                </div>
              )}
              {engine.scan && (
                <button onClick={() => show("Recognize text")}>
                  Recognize this page offline
                </button>
              )}
              {position?.minutes != null && (
                <p>
                  Estimated from section sizes ·{" "}
                  {Math.ceil(position.chapterMinutes ?? 0)} min left in section
                  · {Math.ceil(position.minutes)} min left in book
                </p>
              )}
              <h3>Keyboard shortcuts</h3>
              <p>
                ← / → Turn pages
                <br />
                Space · Toggle controls
                <br />B · Bookmark
                <br />F · Search
                <br />A · Appearance
                <br />
                Esc · Show controls
              </p>
            </>
          ) : (
            <Contents
              engine={engine}
              search={panel === "Search"}
              index={index}
              go={(t) => {
                engine.go(t);
                close();
              }}
            />
          )}
        </Dialog>
      )}
    </main>
  );
}
