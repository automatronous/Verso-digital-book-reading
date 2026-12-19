import { useEffect, useState } from "react";
import type { Item, ReaderEngine } from "../engines/types";
import { useUrl } from "./ui";
import { report } from "../messages";
function Thumb({ engine, i }: { engine: ReaderEngine; i: number }) {
  const [image, set] = useState<Blob | null>();
  const url = useUrl(image);
  useEffect(() => {
    void engine.thumb?.(i).then(set).catch(report);
  }, [engine, i]);
  return (
    <>
      {/* Reserve space so asynchronous previews cannot move the Go button. */}
      <span className="block h-28 w-full max-w-[90px]">
        {url && (
          <img className="h-full w-full object-contain" alt="" src={url} />
        )}
      </span>
      {i + 1}
    </>
  );
}
export function Contents({
  engine,
  search,
  go,
  index,
}: {
  engine: ReaderEngine;
  search: boolean;
  go: (t: string | number) => void;
  index: number;
}) {
  const [hits, set] = useState<Item[]>(),
    [busy, wait] = useState(false),
    [start, page] = useState(Math.floor(index / 6) * 6);
  return (
    <>
      {search ? (
        <form
          className="flex"
          onSubmit={async (e) => {
            e.preventDefault();
            wait(true);
            try {
              set(
                await engine.search(
                  String(new FormData(e.currentTarget).get("q")).trim(),
                ),
              );
            } finally {
              wait(false);
            }
          }}
        >
          <input
            name="q"
            type="search"
            aria-label="Search book"
            placeholder="Search book"
          />
          <button disabled={busy}>{busy ? "Searching…" : "Find"}</button>
        </form>
      ) : (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            go(Number(new FormData(e.currentTarget).get("n")) - 1);
          }}
        >
          <input
            name="n"
            type="number"
            aria-label="Location"
            min="1"
            max={engine.count}
            defaultValue={index + 1}
            required
          />
          of {engine.count}
          <button>Go</button>
        </form>
      )}
      {search && hits?.length === 0 && <p>No matches</p>}
      {(search ? (hits ?? []) : engine.toc).map((item, i) => (
        <button
          className="text-left justify-start"
          style={{ paddingLeft: 12 + (item.depth ?? 0) * 14 }}
          key={i}
          onClick={() => go(item.target)}
        >
          {item.title}
        </button>
      ))}
      {!search && engine.thumb && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {Array.from(
              { length: Math.min(6, engine.count - start) },
              (_, j) => (
                <button
                  className="flex-col"
                  key={start + j}
                  onClick={() => go(start + j)}
                >
                  <Thumb engine={engine} i={start + j} />
                </button>
              ),
            )}
          </div>
          <div className="row">
            <button disabled={start === 0} onClick={() => page(start - 6)}>
              Previous
            </button>
            <button
              disabled={start + 6 >= engine.count}
              onClick={() => page(start + 6)}
            >
              More pages
            </button>
          </div>
        </>
      )}
    </>
  );
}
