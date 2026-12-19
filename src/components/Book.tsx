import { getCover, coverRecord } from "../db";
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { Link } from "react-router-dom";
import { db, original, removeBook } from "../db";
import type { Book } from "../model";
import { Icon, Dialog, download, useUrl, Choose } from "./ui";
import { Ellipsis, Heart, Download, Trash2 } from "lucide-react";
function Cover({ book: b }: { book: Book }) {
  const blob = useLiveQuery(() => getCover(b.id), [b.id]);
  const url = useUrl(blob);
  const [failed, fail] = useState("");
  return (
    <div
      className="cover"
      style={{
        backgroundColor: [
          "#264748",
          "#9b4834",
          "#435266",
          "#805d42",
          "#50634d",
        ][parseInt(b.hash[0], 16) % 5],
      }}
    >
      {url && failed !== url ? (
        <img loading="lazy" onError={() => fail(url)} src={url} alt="" />
      ) : (
        <div>
          <small>{b.author}</small>
          <em>✦</em>
          {b.title}
        </div>
      )}
    </div>
  );
}
export function Tile({ book: b, edit }: { book: Book; edit: () => void }) {
  return (
    <article className="tile">
      <Link to={"/read/" + b.id}>
        <Cover book={b} />
        <div className="info">
          <strong>{b.title}</strong>
          <span>{b.author || "Unknown author"}</span>
          <div className="small">
            {b.format} ·{" "}
            {b.status === "Reading"
              ? Math.round((b.pos?.fraction ?? 0) * 100) + "%"
              : b.status}
          </div>
          {b.pos && (
            <progress aria-label="Reading progress" value={b.pos.fraction} />
          )}
        </div>
      </Link>
      <div className="flex">
        <Icon
          active={b.favorite}
          name="Favourite"
          action={() => void db.books.update(b.id, { favorite: !b.favorite })}
        >
          <Heart fill={b.favorite ? "currentColor" : "none"} />
        </Icon>
        <Icon name="Book details" action={edit}>
          <Ellipsis />
        </Icon>
      </div>
    </article>
  );
}
export function Edit({ b, close }: { b: Book; close: () => void }) {
  const [data, set] = useState(b),
    [cover, replace] = useState<File>();
  const groups = useLiveQuery(() => db.collections.toArray());
  return (
    <Dialog title="Book details" close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const record = cover ? await coverRecord(b.id, cover) : null;
          await db.transaction("rw", db.books, db.covers, async () => {
            await db.books.update(b.id, {
              title: data.title,
              author: data.author,
              description: data.description,
              status: data.status,
              collections: data.collections,
              ...(data.status === "Unread" ? { pos: undefined, last: 0 } : {}),
            });
            if (record) await db.covers.put(record);
          });
          close();
        }}
      >
        {(["title", "author", "description"] as const).map((k) => (
          <label className="block capitalize" key={k}>
            {k}
            <input
              required={k === "title"}
              maxLength={100000}
              value={data[k] ?? ""}
              onChange={(e) => set({ ...data, [k]: e.target.value })}
            />
          </label>
        ))}
        <label>
          Replace cover
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => replace(e.target.files?.[0])}
          />
        </label>
        <Choose
          name="Reading status"
          value={data.status}
          options={["Unread", "Reading", "Completed"]}
          onChange={(status) =>
            set({ ...data, status: status as Book["status"] })
          }
        />
        {groups?.map((g) => (
          <label key={g.id}>
            <input
              type="checkbox"
              checked={data.collections.includes(g.id)}
              onChange={(e) =>
                set({
                  ...data,
                  collections: e.target.checked
                    ? [...data.collections, g.id]
                    : data.collections.filter((i) => i !== g.id),
                })
              }
            />{" "}
            {g.name}
          </label>
        ))}
        <button className="primary">Save changes</button>
      </form>
      <div className="row">
        <button onClick={async () => download(await original(b.hash), b.name)}>
          <Download /> Original
        </button>
        <button
          className="red"
          onClick={async () => {
            if (confirm("Delete this book, annotations and reading history?")) {
              await removeBook(b.id);
              close();
            }
          }}
        >
          <Trash2 /> Delete
        </button>
      </div>
    </Dialog>
  );
}
