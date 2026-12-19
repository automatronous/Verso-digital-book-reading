import { themes, type Settings, type Mark, type Position } from "../model";
export type Item = { title: string; target: string | number; depth?: number };
export type Passage = Pick<Mark, "position" | "text" | "rects">;
export interface Context {
  host: HTMLElement;
  file: Blob;
  settings: Settings;
  position?: Position;
  signal: AbortSignal;
  move: (p: Position) => void;
  select: (p: Passage | null) => void;
  error: (e: unknown) => void;
  key: (e: KeyboardEvent) => void;
  tap: (fraction: number) => void;
  sample: (wpm: number) => void;
  active: () => void;
}
export interface ReaderEngine {
  count: number;
  fixed: boolean;
  toc: Item[];
  go: (target: number | string, offset?: number) => void;
  turn: (dir: number) => void;
  seek: (fraction: number) => void;
  style: (s: Settings) => void;
  search: (query: string) => Promise<Item[]>;
  annotate: (marks: Mark[]) => void;
  close: () => void;
  scan?: (i: number) => Promise<HTMLCanvasElement>;
  thumb?: (i: number) => Promise<Blob | null>;
}
export function palette(s: Settings) {
  return s.theme === "System"
    ? themes[
        matchMedia("(prefers-color-scheme:dark)").matches ? "Dark" : "Light"
      ]
    : s.theme === "Custom"
      ? [s.bg, s.fg]
      : themes[s.theme];
}
export function typography(s: Settings, root: string) {
  const [bg, fg] = palette(s);
  return (
    root +
    "{background:" +
    bg +
    "!important;color:" +
    fg +
    "!important;font-size:" +
    s.size +
    "px!important}" +
    root +
    " :where(p,span,div,h1,h2,h3,h4,li,blockquote){color:inherit!important;background-color:transparent!important}" +
    root +
    " a{color:inherit!important;text-decoration:underline}" +
    (s.publisher && root === "body"
      ? ""
      : root +
        " ," +
        root +
        " :is(p,li,blockquote,div){font-family:" +
        (s.font.endsWith("serif") ? s.font : '"' + s.font + '",serif') +
        "!important;font-weight:" +
        s.weight +
        "!important;line-height:" +
        s.line +
        "!important;letter-spacing:" +
        s.letter +
        "px!important;word-spacing:" +
        s.word +
        "px!important;hyphens:" +
        (s.hyphens ? "auto" : "manual") +
        "!important}" +
        root +
        " :is(strong,b){font-weight:bolder}" +
        root +
        " :is(h1,h2,h3,h4){line-height:1.24!important;break-after:avoid;overflow-wrap:anywhere}" +
        root +
        " img{max-width:100%;object-fit:contain}" +
        root +
        " p{font-size:1em!important;text-align:" +
        (s.justify ? "justify" : "start") +
        "!important;margin-block:" +
        s.spacing +
        "em!important;text-indent:" +
        s.indent +
        "em!important}")
  );
}
