import { useState } from "react";
import { Link } from "react-router-dom";
import type { Mark } from "../model";
import { db } from "../db";
import { Choose } from "./ui";
export const colors = ["#ffd45c", "#92d7ad", "#ff9da5", "#a7bafa"];
const labels = ["Yellow", "Green", "Pink", "Blue"];
export function Notes({
  marks,
  go,
}: {
  marks: Mark[];
  go?: (m: Mark) => void;
}) {
  const [q, search] = useState(""),
    [color, filter] = useState("All colours"),
    [chapter, pick] = useState("All chapters");
  return (
    <div className="stack">
      <input
        type="search"
        placeholder="Search notes and highlights"
        aria-label="Search notes and highlights"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <div className="row">
        <Choose
          name="Chapter"
          value={chapter}
          options={[
            "All chapters",
            ...new Set(marks.map((m) => m.position.chapter)),
          ]}
          onChange={pick}
        />
        <Choose
          name="Colour"
          value={color}
          options={["All colours", ...labels]}
          onChange={filter}
        />
      </div>
      {!marks.length && <p>No saved passages yet.</p>}
      {marks
        .filter(
          (m) =>
            (m.text + m.note).toLowerCase().includes(q.toLowerCase()) &&
            (color === "All colours" ||
              m.color === colors[labels.indexOf(color)]) &&
            (chapter === "All chapters" || m.position.chapter === chapter),
        )
        .sort((a, b) => a.position.index - b.position.index)
        .map((m) => {
          const label = (
            <>
              <small>
                {m.position.chapter} ·{" "}
                {new Date(m.created).toLocaleDateString()}
              </small>
              <p>{m.text}</p>
              <strong>{m.note}</strong>
            </>
          );
          return (
            <div
              key={m.id}
              style={{ borderLeft: "4px solid " + m.color, paddingLeft: 12 }}
            >
              {go ? (
                <button className="block text-left" onClick={() => go(m)}>
                  {label}
                </button>
              ) : (
                <Link to={"/read/" + m.book + "?mark=" + m.id}>{label}</Link>
              )}
              <div className="flex">
                <button
                  onClick={() => {
                    const note = prompt(
                      m.text ? "Edit note" : "Rename bookmark",
                      m.note,
                    );
                    if (note !== null) void db.marks.update(m.id, { note });
                  }}
                >
                  Edit
                </button>
                {m.text && (
                  <button
                    onClick={() =>
                      void db.marks.update(m.id, {
                        color:
                          colors[(colors.indexOf(m.color) + 1) % colors.length],
                      })
                    }
                  >
                    Recolour
                  </button>
                )}
                <button
                  className="red"
                  onClick={() => {
                    if (confirm("Remove this entry?"))
                      void db.marks.delete(m.id);
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          );
        })}
    </div>
  );
}
