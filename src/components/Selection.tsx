import { lookup as definitions } from "../services/dictionary";
import { useEffect, useState } from "react";
import { BookA, Copy, NotebookPen, Volume2, X } from "lucide-react";
import type { Passage } from "../engines/types";
import { Icon } from "./ui";
import { colors } from "./Notes";
export function Selection({
  p,
  save,
  close,
}: {
  p: Passage;
  save: (color: string, note: string) => void;
  close: () => void;
}) {
  const [def, set] = useState(""),
    [speech, show] = useState(false),
    [voices, list] = useState<SpeechSynthesisVoice[]>([]),
    [voice, pick] = useState(""),
    [rate, speed] = useState(1),
    [pitch, tone] = useState(1),
    [index, move] = useState(0);
  const sentences = p.text.split(/(?<=[.!?])\s+/);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () =>
      list(speechSynthesis.getVoices().filter((v) => v.localService));
    update();
    speechSynthesis.addEventListener("voiceschanged", update);
    return () => {
      speechSynthesis.cancel();
      speechSynthesis.removeEventListener("voiceschanged", update);
    };
  }, []);
  async function lookup() {
    const word = p.text
      .trim()
      .toLowerCase()
      .replace(/^[^a-z]+|[^a-z]+$/g, "");
    const defs = await definitions(word);
    set(
      defs.join("\n") ||
        "No English definition available. Try a single word in its base form.",
    );
  }
  function play(i: number) {
    if (!voices.length) return;
    speechSynthesis.cancel();
    move(i);
    const u = new SpeechSynthesisUtterance(sentences[i]);
    u.voice = voices.find((v) => v.voiceURI === voice) ?? voices[0];
    u.rate = rate;
    u.pitch = pitch;
    u.onend = () => {
      if (i + 1 < sentences.length) play(i + 1);
    };
    u.onerror = (e) => {
      if (!["interrupted", "canceled"].includes(e.error))
        set("Speech failed on this device.");
    };
    speechSynthesis.speak(u);
  }
  return (
    <section
      className="selection stack"
      onMouseDown={(e) => {
        if ((e.target as Element).closest("button")) e.preventDefault();
      }}
    >
      <div className="actions">
        {colors.map((c, i) => (
          <button
            key={c}
            aria-label={"Highlight " + ["yellow", "green", "pink", "blue"][i]}
            style={{ background: c }}
            className="swatch"
            onClick={() => save(c, "")}
          />
        ))}
        <Icon
          name="Add note"
          action={() => {
            const note = prompt("Add note");
            if (note !== null) save(colors[0], note);
          }}
        >
          <NotebookPen />
        </Icon>
        <Icon
          name="Copy"
          action={async () => {
            await navigator.clipboard.writeText(p.text);
            set("Copied");
          }}
        >
          <Copy />
        </Icon>
        <Icon name="Dictionary" action={lookup}>
          <BookA />
        </Icon>
        <Icon name="Read aloud" action={() => show(!speech)}>
          <Volume2 />
        </Icon>
        <Icon name="Close selection" action={close}>
          <X />
        </Icon>
      </div>
      {def && <p className="whitespace-pre-line">{def}</p>}
      {speech &&
        (voices.length ? (
          <>
            <mark>{sentences[index]}</mark>
            <select
              aria-label="On-device voice"
              value={voice}
              onChange={(e) => pick(e.target.value)}
            >
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name}
                </option>
              ))}
            </select>
            <label>
              Speed{" "}
              <input
                type="range"
                min=".5"
                max="2"
                step=".1"
                value={rate}
                onChange={(e) => speed(+e.target.value)}
              />
            </label>
            <label>
              Pitch{" "}
              <input
                type="range"
                min=".5"
                max="2"
                step=".1"
                value={pitch}
                onChange={(e) => tone(+e.target.value)}
              />
            </label>
            <div className="flex flex-wrap">
              <button disabled={!index} onClick={() => play(index - 1)}>
                Previous
              </button>
              <button onClick={() => play(index)}>Play</button>
              <button
                onClick={() =>
                  speechSynthesis.paused
                    ? speechSynthesis.resume()
                    : speechSynthesis.pause()
                }
              >
                Pause / resume
              </button>
              <button onClick={() => speechSynthesis.cancel()}>Stop</button>
              <button
                disabled={index + 1 >= sentences.length}
                onClick={() => play(index + 1)}
              >
                Next
              </button>
            </div>
          </>
        ) : (
          <p>
            No local voice reported by this browser. Voice availability depends
            on your system.
          </p>
        ))}
    </section>
  );
}
