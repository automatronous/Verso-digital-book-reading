import "foliate-js/view.js";
import { Overlayer } from "foliate-js/overlayer.js";
import { epub } from "./epub";
import {
  type Context,
  type ReaderEngine,
  type Item,
  typography,
} from "./types";
import type { Mark, Settings } from "../model";
import type { EPUB } from "foliate-js/epub.js";
interface View extends HTMLElement {
  open(b: EPUB): Promise<void>;
  init(o: { lastLocation?: string }): Promise<void>;
  close(): void;
  isFixedLayout: boolean;
  renderer: HTMLElement & { setStyles(css: string): void };
  getCFI(i: number, r: Range): string;
  goTo(t: number | string): Promise<unknown>;
  goToFraction(n: number): void;
  next(): void;
  prev(): void;
  addAnnotation(
    a: { value: string; mark: Mark },
    remove: boolean,
  ): Promise<unknown>;
  clearSearch(): void;
  search(o: {
    query: string;
  }): AsyncIterable<{
    label?: string;
    subitems?: {
      cfi: string;
      excerpt: { pre: string; match: string; post: string };
    }[];
  }>;
}
const fontFiles = import.meta.glob(
  "/node_modules/@fontsource/*/files/*-latin-{400,700}-{normal,italic}.woff2",
  { eager: true, query: "?url", import: "default" },
) as Record<string, string>;
export async function open(c: Context): Promise<ReaderEngine> {
  const { book, close } = await epub(c.file);
  const v = document.createElement("foliate-view") as View;
  c.host.append(v);
  const toc: Item[] = [];
  function flatten(items: EPUB["toc"], depth = 0) {
    for (const item of items ?? []) {
      if (item.href) toc.push({ title: item.label, target: item.href, depth });
      flatten(item.subitems, depth + 1);
    }
  }
  flatten(book.toc);
  let marks: Mark[] = [],
    current = c.position,
    sectionProgress = 0;
  function draw(m: Mark, remove = false) {
    if (m.position.cfi && m.text)
      void v
        .addAnnotation({ value: m.position.cfi, mark: m }, remove)
        .catch(c.error);
  }
  v.addEventListener("external-link", (e) => e.preventDefault());
  v.addEventListener("draw-annotation", (e) => {
    const { range, annotation, draw } = (e as CustomEvent).detail;
    if (annotation.mark && range.toString().trim() === annotation.mark.text)
      draw(Overlayer.highlight, { color: annotation.mark.color });
    else c.error(Error("Could not verify highlight location"));
  });
  v.addEventListener("create-overlay", () =>
    queueMicrotask(() => marks.forEach((m) => draw(m))),
  );
  v.addEventListener("load", (e) => {
    const { doc, index } = (e as CustomEvent<{ doc: Document; index: number }>)
      .detail;
    doc.addEventListener("keydown", c.key);
    doc.addEventListener("pointerdown", c.active);
    doc.addEventListener("wheel", c.active, { passive: true });
    doc.addEventListener("click", (ev) => {
      if (
        !(ev.target as Element).closest("a") &&
        !doc.getSelection()?.toString()
      )
        c.tap(ev.clientX / (doc.defaultView?.innerWidth || 1));
    });
    doc.addEventListener("selectionchange", () => {
      const sel = doc.getSelection(),
        text = sel?.toString().trim();
      if (sel && text && current)
        c.select({
          text,
          position: {
            ...current,
            index,
            cfi: v.getCFI(index, sel.getRangeAt(0)),
          },
        });
      else c.select(null);
    });
  });
  v.addEventListener("relocate", (e) => {
    const { section, tocItem, cfi, fraction, time } = (e as CustomEvent).detail;
    const index = section?.current ?? 0;
    current = {
      index,
      section: sectionProgress,
      minutes: Number.isFinite(time?.total)
        ? Math.max(0, time.total)
        : undefined,
      chapterMinutes: Number.isFinite(time?.section)
        ? Math.max(0, time.section)
        : undefined,
      chapter:
        tocItem?.label ||
        toc.find(
          (t) => String(t.target).split("#")[0] === book.sections[index]?.id,
        )?.title ||
        "Section " + (index + 1),
      cfi,
      fraction: Math.min(1, Math.max(0, fraction || 0)),
    };
    c.move(current);
  });
  function style(s: Settings) {
    if (v.isFixedLayout) return;
    const r = v.renderer;
    r.setAttribute("flow", s.layout === "Scroll" ? "scrolled" : "paginated");
    r.setAttribute(
      "max-column-count",
      s.layout === "Single" || (s.layout === "Auto" && innerWidth < 1150)
        ? "1"
        : "2",
    );
    r.setAttribute("max-inline-size", s.width + "px");
    r.setAttribute("margin", s.vertical + "px");
    r.setAttribute(
      "gap",
      Math.min(36, (200 * s.margin) / Math.min(s.width, c.host.clientWidth)) +
        "%",
    );
    const font = Object.entries(fontFiles)
      .filter(([k]) =>
        k.includes("/" + s.font.toLowerCase().replaceAll(" ", "-") + "/"),
      )
      .map(([name, url]) => {
        const weight = name.includes("-700-") ? 700 : 400;
        const style = name.includes("-italic.") ? "italic" : "normal";
        return (
          '@font-face{font-family:"' +
          s.font +
          '";font-weight:' +
          weight +
          ";font-style:" +
          style +
          ';src:url("' +
          new URL(url, location.href) +
          '")}'
        );
      })
      .join("");
    r.setStyles(font + typography(s, "body"));
  }
  try {
    await v.open(book);
    v.renderer.addEventListener(
      "relocate",
      (e) => {
        const { fraction, size } = (e as CustomEvent).detail;
        sectionProgress = Math.max(
          0,
          Math.min(1, (fraction || 0) + (size || 0)),
        );
      },
      true,
    );
    style(c.settings);
    await v.init({ lastLocation: c.position?.cfi });
  } catch (e) {
    close();
    v.remove();
    throw e;
  }
  return {
    toc,
    count: book.sections.length,
    fixed: v.isFixedLayout,
    go: (t) => void v.goTo(t),
    turn: (d) => (d > 0 ? v.next() : v.prev()),
    seek: (f) => v.goToFraction(f),
    style,
    annotate(ms) {
      marks.forEach((m) => draw(m, true));
      marks = ms;
      marks.forEach((m) => draw(m));
    },
    async search(query) {
      const hits: Item[] = [];
      if (!query) {
        v.clearSearch();
        return hits;
      }
      for await (const r of v.search({ query })) {
        for (const { excerpt: x, cfi } of r.subitems ?? [])
          hits.push({
            title: [r.label, x.pre + x.match + x.post].join(" "),
            target: cfi,
          });
        if (c.signal.aborted) break;
      }
      return hits;
    },
    close() {
      v.close();
      close();
      v.remove();
    },
  };
}
