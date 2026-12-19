import { matchesAnchor, rotateRect } from "./anchors";
import { TextLayer, type PDFPageProxy, type RenderTask } from "pdfjs-dist";
import { pdf, thumbnail } from "./pdf";
import {
  type ReaderEngine,
  type Context,
  type Item,
  typography,
} from "./types";
import type { Mark } from "../model";
import "../text.css";
export function reconstruct(
  lines: { str: string; height: number; transform: number[] }[],
) {
  const sizes = lines.map((l) => l.height).sort((a, b) => a - b),
    normal = sizes[Math.floor(sizes.length / 2)] || 12;
  const groups: { heading: boolean; text: string }[] = [];
  let y = Infinity;
  for (const l of lines) {
    const heading = l.height > normal * 1.24;
    if (!l.str.trim()) continue;
    if (
      !groups.length ||
      heading ||
      groups.at(-1)?.heading ||
      Math.abs(y - l.transform[5]) > normal * 1.7
    )
      groups.push({ heading, text: l.str });
    else groups.at(-1)!.text += " " + l.str;
    y = l.transform[5];
  }
  return groups;
}
async function lines(page: PDFPageProxy) {
  return (await page.getTextContent()).items.filter((x) => "str" in x);
}
export async function open(c: Context): Promise<ReaderEngine> {
  const { host, signal } = c;
  const { doc, close } = await pdf(c.file);
  const count = doc.numPages,
    toc: Item[] = [];
  async function outline(
    items: Awaited<ReturnType<typeof doc.getOutline>>,
    depth = 0,
  ) {
    for (const item of items ?? []) {
      const dest =
        typeof item.dest === "string"
          ? await doc.getDestination(item.dest)
          : item.dest;
      if (dest)
        toc.push({
          title: item.title,
          target:
            typeof dest[0] === "number"
              ? dest[0]
              : await doc.getPageIndex(dest[0]),
          depth,
        });
      await outline(item.items, depth + 1);
    }
  }
  await outline(await doc.getOutline()).catch(c.error);
  let s = c.settings,
    index = c.position?.index ?? 0,
    marks: Mark[] = [],
    query = "",
    rowHeight = 1;
  const deck = document.createElement("div"),
    css = document.createElement("style");
  host.append(deck, css);
  const mounted = new Map<number, { el: HTMLElement; cancel: () => void }>();
  function pos(i: number) {
    return {
      index: i,
      fraction: (i + 1) / count,
      chapter: "Page " + (i + 1),
      offset:
        i === index
          ? scroll()
            ? Math.max(
                0,
                (host.scrollTop - top(index)) /
                  (heights.get(index) ?? rowHeight),
              )
            : host.scrollTop / Math.max(host.scrollHeight, 1)
          : 0,
    };
  }
  function scroll() {
    return s.layout === "Scroll" && s.mode !== "Reflow";
  }
  function spread() {
    return (
      s.mode !== "Reflow" &&
      (s.layout === "Spread" ||
        (s.layout === "Auto" && host.clientWidth > 1200))
    );
  }
  function paint(el: HTMLElement, i: number) {
    el.querySelectorAll(".ink").forEach((n) => n.remove());
    const layer = el.querySelector<HTMLElement>(".sheet");
    if (!layer) return;
    for (const m of marks)
      if (
        m.position.index === i &&
        matchesAnchor(layer.textContent ?? "", m.text)
      )
        for (const rect of m.rects ?? []) {
          const [x, y, w, h] = rotateRect(rect, s.rotation);
          const box = document.createElement("b");
          box.className = "ink";
          Object.assign(box.style, {
            left: x + "%",
            top: y + "%",
            width: w + "%",
            height: h + "%",
            background: m.color,
          });
          layer.append(box);
        }
  }
  let pendingOffset = 0;
  function restoreOffset(i: number) {
    if (i !== index || scroll() || !pendingOffset) return;
    host.scrollTop = pendingOffset * host.scrollHeight;
    pendingOffset = 0;
    c.move(pos(index));
  }
  async function mount(i: number) {
    const el = document.createElement("section");
    el.className = "page";
    deck.append(el);
    let task: RenderTask | undefined, text: TextLayer | undefined;
    mounted.set(i, {
      el,
      cancel: () => {
        el.remove();
        task?.cancel();
        text?.cancel();
      },
    });
    if (scroll())
      Object.assign(el.style, {
        position: "absolute",
        top: top(i) + "px",
        height: (heights.get(i) ?? rowHeight) + "px",
        minWidth: "100%",
      });
    try {
      const page = await doc.getPage(i + 1);
      if (!el.isConnected) return;
      const record = mounted.get(i)!;
      const cancel = record.cancel;
      record.cancel = () => {
        cancel();
        page.cleanup();
      };
      if (s.mode === "Reflow") {
        el.classList.add("reflow");
        const items = reconstruct(await lines(page));
        if (!items.length)
          el.textContent =
            "No extractable text on this page. Return to Original.";
        for (const line of items) {
          const p = document.createElement(line.heading ? "h2" : "p");
          p.textContent = line.text;
          el.append(p);
        }
        restoreOffset(i);
        return;
      }
      const rotation = (page.rotate + s.rotation) % 360,
        base = page.getViewport({ scale: 1, rotation });
      const crop = s.mode === "Smart Fit" ? s.crop / 100 : 0,
        k = 1 - 2 * crop;
      const width = (host.clientWidth - 20) / (spread() ? 2 : 1);
      const scale =
        s.fit === "Manual"
          ? s.zoom
          : Math.min(
              width / base.width,
              s.fit === "Page"
                ? (host.clientHeight - 16) / base.height
                : Infinity,
            ) / k;
      if (
        !Number.isFinite(scale) ||
        scale <= 0 ||
        Math.max(base.width, base.height) * scale > 32768
      )
        throw Error("Page dimensions exceed browser limits. Choose Fit Page.");
      const viewport = page.getViewport({ scale, rotation }),
        { width: w, height: h } = viewport;
      measure(i, Math.max(150, h * k + 8));
      const frame = document.createElement("div"),
        layer = document.createElement("div"),
        canvas = document.createElement("canvas"),
        words = document.createElement("div");
      frame.className = "frame";
      layer.className = "sheet";
      words.className = "textLayer";
      Object.assign(frame.style, { width: w * k + "px", height: h * k + "px" });
      Object.assign(layer.style, {
        width: w + "px",
        height: h + "px",
        left: -w * crop + "px",
        top: -h * crop + "px",
      });
      layer.style.setProperty("--total-scale-factor", String(scale));
      const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(8000000 / (w * h)));
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      canvas.style.filter = s.filter === "None" ? "none" : s.filter + "(1)";
      el.append(frame);
      frame.append(layer);
      layer.append(canvas, words);
      restoreOffset(i);
      task = page.render({
        canvas,
        viewport,
        transform: [ratio, 0, 0, ratio, 0, 0],
      });
      text = new TextLayer({
        container: words,
        viewport,
        textContentSource: page.streamTextContent(),
      });
      await Promise.all([task.promise, text.render()]);
      if (query) {
        const spans = [...words.querySelectorAll("span")].filter((n) =>
          n.textContent?.trim(),
        );
        const source = spans.map((n) => n.textContent?.toLowerCase()).join(" ");
        let offset = 0,
          match = source.indexOf(query);
        for (const span of spans) {
          const end = offset + (span.textContent?.length ?? 0);
          while (match >= 0 && match + query.length <= offset)
            match = source.indexOf(query, match + query.length);
          if (match >= 0 && match < end) span.style.background = "#faa73580";
          offset = end + 1;
        }
      }
      paint(el, i);
    } catch (e) {
      if (el.isConnected && !signal.aborted) c.error(e);
    }
  }
  function refresh() {
    const from = scroll() ? Math.max(index - 1, 0) : index,
      to = Math.min(
        count,
        index +
          (scroll()
            ? Math.min(7, at(host.scrollTop + host.clientHeight) - index + 2)
            : spread()
              ? 2
              : 1),
      );
    for (const [i, m] of mounted)
      if (i < from || i >= to) {
        m.cancel();
        mounted.delete(i);
      }
    for (let i = from; i < to; i++) if (!mounted.has(i)) void mount(i);
    c.move(pos(index));
  }
  function clear() {
    mounted.forEach((m) => m.cancel());
    mounted.clear();
  }
  const first = await doc.getPage(1);
  // Use estimated scroll slots until a page's actual dimensions are known.
  const heights = new Map<number, number>();
  function top(i: number) {
    let result = i * rowHeight;
    for (const [k, h] of heights) if (k < i) result += h - rowHeight;
    return result;
  }
  function measure(i: number, h: number) {
    if (!scroll() || s.fit === "Page" || heights.get(i) === h) return;
    const before = top(index);
    heights.set(i, h);
    deck.style.height = top(count) + "px";
    mounted.forEach(({ el }, j) => {
      el.style.top = top(j) + "px";
      el.style.height = (heights.get(j) ?? rowHeight) + "px";
    });
    host.scrollTop += top(index) - before;
  }
  function at(y: number) {
    let lo = 0,
      hi = count;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1;
      if (top(mid) <= y + 0.5) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  function go(target: string | number, offset = 0) {
    index = Math.max(0, Math.min(count - 1, Number(target)));
    pendingOffset = offset;
    if (!scroll()) clear();
    const base = first.getViewport({
      scale: 1,
      rotation: (first.rotate + s.rotation) % 360,
    });
    rowHeight = Math.max(
      150,
      (s.fit === "Page"
        ? host.clientHeight
        : s.fit === "Width"
          ? ((host.clientWidth - 20) * base.height) / base.width
          : base.height * s.zoom) + 8,
    );
    deck.style.height = scroll() ? top(count) + "px" : "";
    if (scroll())
      host.scrollTop = top(index) + offset * (heights.get(index) ?? rowHeight);
    else host.scrollTop = 0;
    refresh();
  }
  function layout(offset = 0) {
    clear();
    heights.clear();
    css.textContent =
      typography(s, ".reflow") +
      ".reflow{max-width:" +
      s.width +
      "px;padding:" +
      s.vertical +
      "px " +
      s.margin +
      "px}";
    go(index, offset);
  }
  layout(c.position?.offset);
  let width = host.clientWidth,
    height = host.clientHeight;
  const observer = new ResizeObserver(() => {
    if (
      host.clientWidth &&
      (width !== host.clientWidth || height !== host.clientHeight)
    ) {
      width = host.clientWidth;
      height = host.clientHeight;
      layout(pos(index).offset);
    }
  });
  observer.observe(host);
  host.addEventListener(
    "scroll",
    () => {
      if (scroll()) {
        index = at(host.scrollTop);
        refresh();
      } else c.move(pos(index));
    },
    { signal },
  );
  document.addEventListener(
    "selectionchange",
    () => {
      const sel = getSelection(),
        str = sel?.toString().trim();
      if (!sel || !str) return c.select(null);
      for (const [i, { el }] of mounted) {
        const sheet = el.querySelector(".sheet");
        if (
          !sheet ||
          !sheet.contains(sel.anchorNode) ||
          !sheet.contains(sel.focusNode)
        )
          continue;
        const r = sheet.getBoundingClientRect(),
          rects = [...sel.getRangeAt(0).getClientRects()].map((a) => [
            (100 * (a.left - r.left)) / r.width,
            (100 * (a.top - r.top)) / r.height,
            (100 * a.width) / r.width,
            (100 * a.height) / r.height,
            s.rotation,
          ]);
        c.select({ text: str, position: pos(i), rects });
        return;
      }
    },
    { signal },
  );
  return {
    count,
    toc,
    fixed: false,
    go,
    turn(d) {
      const step = spread() ? 2 : 1;
      const target = index + d * step;
      if (target >= count || (index === 0 && d < 0)) return;
      go(Math.max(0, target));
    },
    seek: (f) => go(Math.round(f * count) - 1),
    style: (next) => {
      const offset = pos(index).offset;
      s = next;
      layout(offset);
    },
    annotate: (ms) => {
      marks = ms;
      mounted.forEach(({ el }, i) => paint(el, i));
    },
    thumb: (i) => thumbnail(doc, i),
    async scan(i) {
      const page = await doc.getPage(i + 1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: Math.min(3, Math.sqrt(5000000 / (base.width * base.height))),
      });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      return canvas;
    },
    async search(q) {
      query = q.toLowerCase();
      layout(pos(index).offset);
      const results: Item[] = [];
      for (let i = 0; q && i < count && !signal.aborted; i++) {
        const page = await doc.getPage(i + 1),
          str = (await lines(page)).map((l) => l.str).join(" ");
        const start = str.toLowerCase().indexOf(query);
        if (start >= 0)
          results.push({
            title:
              "Page " +
              (i + 1) +
              " · " +
              str.slice(Math.max(0, start - 24), start + 80),
            target: i,
          });
        if (!mounted.has(i)) page.cleanup();
      }
      return results;
    },
    close() {
      observer.disconnect();
      clear();
      close();
      deck.remove();
      css.remove();
    },
  };
}
