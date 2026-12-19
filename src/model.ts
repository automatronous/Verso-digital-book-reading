import { z } from "zod";
export { brand } from "./brand";
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/);
export const fonts = [
  "Literata",
  "EB Garamond",
  "Source Serif 4",
  "Atkinson Hyperlegible",
  "Inter",
  "serif",
  "sans-serif",
] as const;
export const themes = {
  Paper: ["#faf6ec", "#352f26"],
  Light: ["#ffffff", "#242524"],
  Sepia: ["#efdeb9", "#463723"],
  Dark: ["#222629", "#dededb"],
  OLED: ["#000000", "#ebebeb"],
  System: ["", ""],
  Custom: ["", ""],
};
const n = z.number().nonnegative();
const settings = z.object({
  font: z.enum(fonts),
  size: n.min(12).max(80),
  weight: n.max(900),
  line: n.max(4),
  letter: n.max(10),
  word: n.max(20),
  spacing: n.max(5),
  indent: n.max(5),
  width: n.max(1500),
  margin: n.max(120),
  vertical: n.max(120),
  justify: z.boolean(),
  hyphens: z.boolean(),
  publisher: z.boolean(),
  layout: z.enum(["Auto", "Single", "Spread", "Scroll"]),
  theme: z.enum(Object.keys(themes) as (keyof typeof themes)[]),
  fg: color,
  bg: color,
  click: z.boolean(),
  focus: z.boolean(),
  animate: z.boolean(),
  physical: z.boolean().optional(),
  filter: z.enum(["None", "Invert", "Sepia"]),
  mode: z.enum(["Original", "Smart Fit", "Reflow"]),
  crop: n.max(25),
  fit: z.enum(["Page", "Width", "Manual"]),
  zoom: n.min(0.2).max(5),
  rotation: n.multipleOf(90).max(270),
});
export type Settings = z.infer<typeof settings>;
export const defaults: Settings = {
  font: "Literata",
  size: 20,
  weight: 400,
  line: 1.65,
  letter: 0,
  word: 0,
  spacing: 0.7,
  indent: 0,
  width: 680,
  margin: 24,
  vertical: 32,
  justify: false,
  hyphens: true,
  publisher: false,
  layout: "Auto",
  theme: "Paper",
  fg: "#242424",
  bg: "#ffffff",
  click: true,
  focus: false,
  animate: true,
  filter: "None",
  mode: "Original",
  crop: 7,
  fit: "Page",
  zoom: 1,
  rotation: 0,
};
const id = z.uuid(),
  hash = z.string().regex(/^[a-f0-9]{64}$/),
  str = z.string().max(100000);
export const position = z.object({
  index: n.int(),
  fraction: n.max(1),
  cfi: str.optional(),
  chapter: str,
  offset: n.optional(),
  section: n.optional(),
  minutes: n.optional(),
  chapterMinutes: n.optional(),
});
export type Position = z.infer<typeof position>;
export const book = z.object({
  id,
  hash,
  name: str,
  title: str,
  author: str,
  format: z.enum(["EPUB", "PDF"]),
  size: n,
  added: n,
  last: n,
  status: z.enum(["Unread", "Reading", "Completed"]),
  favorite: z.boolean(),
  collections: z.array(id),
  pos: position.optional(),
  prefs: settings.optional(),
  pace: z.array(n.max(650)).max(30).optional(),
  description: str.optional(),
});
export type Book = z.infer<typeof book>;
export const mark = z.object({
  id,
  book: id,
  position,
  text: str,
  note: str,
  color,
  created: n,
  rects: z.array(z.array(z.number().min(-100).max(360)).length(5)).optional(),
});
export type Mark = z.infer<typeof mark>;
export const collection = z.object({ id, name: str });
export const session = z.object({ id, book: id, start: n, seconds: n });
export const prefs = z.object({
  id: z.literal("global"),
  goal: n,
  settings,
  list: z.boolean(),
});
export const manifest = z.object({
  version: z.literal(1),
  books: z.array(book),
  marks: z.array(mark),
  collections: z.array(collection),
  sessions: z.array(session),
  prefs: z.array(prefs),
  covers: z.record(id, hash),
});
