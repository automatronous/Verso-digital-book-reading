import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { db } from "./db";
import type { Book } from "./model";
import { Notes } from "./components/Notes";
import { Choose, download } from "./components/ui";
export default function Notebook({ books }: { books: Book[] }) {
  const marks = useLiveQuery(() => db.marks.toArray()) ?? [];
  const [format, set] = useState("Markdown");
  const groups = books
    .map((b) => ({
      title: b.title,
      author: b.author,
      marks: marks
        .filter((m) => m.book === b.id)
        .sort((a, b) => a.position.index - b.position.index),
    }))
    .filter((g) => g.marks.length);
  function save() {
    const json = format === "JSON",
      md = format !== "Text";
    const out = json
      ? JSON.stringify(groups, null, 2)
      : groups
          .map(
            (g) =>
              (md ? "# " : "") +
              g.title +
              " — " +
              g.author +
              "\n\n" +
              g.marks
                .map(
                  (m) =>
                    (md ? "## " : "") +
                    m.position.chapter +
                    " · " +
                    new Date(m.created).toISOString() +
                    "\n\n" +
                    (md ? "> " : "") +
                    m.text +
                    "\n\n" +
                    m.note +
                    (format === "Obsidian" ? "\n^" + m.id : ""),
                )
                .join("\n\n"),
          )
          .join("\n\n");
    download(
      new Blob([out]),
      "Notebook." + (json ? "json" : md ? "md" : "txt"),
    );
  }
  return (
    <div className="stack">
      <div className="heading">
        <h1>Notebook</h1>
        <div className="tools">
          <Choose
            value={format}
            options={["Markdown", "Text", "JSON", "Obsidian"]}
            name="Export format"
            onChange={set}
          />
          <button className="primary" disabled={!groups.length} onClick={save}>
            Export
          </button>
        </div>
      </div>
      {!groups.length && (
        <div className="empty">
          <h2>Keep a passage</h2>Select text while reading to save highlights
          and notes.
        </div>
      )}
      {groups.map((g) => (
        <section key={g.marks[0].book} className="stack">
          <h2>{g.title}</h2>
          <Notes marks={g.marks} />
        </section>
      ))}
    </div>
  );
}
