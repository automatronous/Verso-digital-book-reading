import { themes, fonts, type Settings } from "../model";
import { Choose } from "./ui";
const controls = {
  size: [14, 36, 1],
  weight: [400, 700, 300],
  line: [1.15, 2.4, 0.05],
  letter: [0, 3, 0.1],
  word: [0, 10, 0.5],
  spacing: [0, 3, 0.1],
  indent: [0, 4, 0.1],
  width: [320, 960, 20],
  margin: [4, 80, 2],
  vertical: [0, 90, 2],
  crop: [0, 22, 1],
  zoom: [0.4, 4, 0.1],
};
const names = {
  size: "Font size",
  weight: "Weight",
  line: "Line height",
  letter: "Letter spacing",
  word: "Word spacing",
  spacing: "Paragraph spacing",
  indent: "Indent",
  width: "Text width",
  margin: "Side margins",
  vertical: "Vertical margins",
  crop: "Crop %",
  zoom: "Scale",
};
export function Appearance({
  s,
  change,
  pdf,
  fixed,
  local,
  toggle,
}: {
  s: Settings;
  change: (v: Partial<Settings>) => void;
  pdf: boolean;
  fixed: boolean;
  local: boolean;
  toggle: () => void;
}) {
  const flow = !fixed && (!pdf || s.mode === "Reflow");
  function range(k: keyof typeof controls) {
    const [min, max, step] = controls[k];
    return (
      <label className="row" key={k}>
        {names[k]} {s[k]}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={s[k]}
          onChange={(e) => change({ [k]: +e.target.value })}
        />
      </label>
    );
  }
  function choose(k: keyof Settings, name: string, options: readonly string[]) {
    return (
      <label className="row">
        {name}
        <Choose
          name={name}
          value={String(s[k])}
          options={options}
          onChange={(v) => change({ [k]: v })}
        />
      </label>
    );
  }
  function check(k: keyof Settings, name: string) {
    return (
      <label>
        <input
          type="checkbox"
          checked={!!s[k]}
          onChange={() => change({ [k]: !s[k] })}
        />{" "}
        {name}
      </label>
    );
  }
  return (
    <>
      <label>
        <input type="checkbox" checked={local} onChange={toggle} /> Use separate
        settings for this book
      </label>
      {pdf && choose("mode", "PDF mode", ["Original", "Smart Fit", "Reflow"])}
      {pdf && s.mode === "Reflow" && (
        <p>
          Experimental text only. Reading order can be wrong. Images, tables,
          equations and highlights require Original.
        </p>
      )}
      {!fixed &&
        !(pdf && flow) &&
        choose("layout", "Layout", ["Auto", "Single", "Spread", "Scroll"])}
      {pdf && !flow && (
        <>
          {choose("fit", "Fit", ["Page", "Width", "Manual"])}
          {s.fit === "Manual" && range("zoom")}
          {s.mode === "Smart Fit" && range("crop")}
          {choose("filter", "Page filter", ["None", "Invert", "Sepia"])}
          <button onClick={() => change({ rotation: (s.rotation + 90) % 360 })}>
            Rotate 90°
          </button>
        </>
      )}
      {choose("theme", "Theme", Object.keys(themes))}
      {s.theme === "Custom" &&
        (["fg", "bg"] as const).map((k) => (
          <label key={k} className="row">
            {k === "bg" ? "Background" : "Text"}
            <input
              type="color"
              value={s[k]}
              onChange={(e) => change({ [k]: e.target.value })}
            />
          </label>
        ))}
      {flow && (
        <>
          {!pdf && check("publisher", "Keep publisher typography")}
          {(pdf || !s.publisher) && (
            <>
              {choose("font", "Typeface", fonts)}
              {(
                [
                  "weight",
                  "line",
                  "letter",
                  "word",
                  "spacing",
                  "indent",
                ] as const
              ).map(range)}
              {check("justify", "Justify text")}
              {check("hyphens", "Hyphenation")}
            </>
          )}
          {(["size", "width", "margin", "vertical"] as const).map(range)}
        </>
      )}
      {check("click", "Tap edges to turn pages")}
      {check("focus", "Focus line")}
      {check("animate", "Animate page turns")}
      {s.animate && check("physical", "Use a physical page tilt")}
    </>
  );
}
