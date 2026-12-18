import { EPUB } from "foliate-js/epub.js";
import DOMPurify from "dompurify";
import { archive } from "../services/archive";
export function clean(text: string) {
  const xml = new DOMParser().parseFromString(text, "application/xml");
  if (xml.querySelector("parsererror")) throw Error("Malformed EPUB chapter");
  const root = xml.documentElement;
  DOMPurify.sanitize(root, {
    IN_PLACE: true,
    WHOLE_DOCUMENT: true,
    ADD_ATTR: ["epub:type", "xmlns:epub", "xml:lang"],
    ADD_TAGS: ["style", "link"],
    FORBID_TAGS: [
      "script",
      "iframe",
      "object",
      "embed",
      "form",
      "base",
      "meta",
      "foreignObject",
      "animate",
      "set",
      "audio",
      "video",
    ],
    FORBID_ATTR: [
      "srcset",
      "target",
      "ping",
      "download",
      "action",
      "autofocus",
    ],
  });
  for (const el of root.querySelectorAll("link"))
    if (el.getAttribute("rel") !== "stylesheet") el.remove();
  for (const el of [root, ...root.querySelectorAll("*")])
    for (const attr of [...el.attributes]) {
      if (
        ["href", "src", "poster"].includes(attr.localName) &&
        /^(?:[a-z]+:|\/\/)/i.test(attr.value.trim())
      )
        el.removeAttributeNode(attr);
    }
  return new XMLSerializer().serializeToString(root);
}
export async function epub(file: Blob) {
  const a = await archive(file);
  if (!a.entries.has("META-INF/container.xml"))
    throw Error("Missing EPUB container");
  if (a.entries.has("META-INF/encryption.xml"))
    throw Error("Encrypted resources or DRM are unsupported");
  const book = await new EPUB({
    loadBlob: a.read,
    getSize: (key) => a.entries.get(key)?.uncompressedSize ?? 0,
    async loadText(key) {
      const s = await (await a.read(key))?.text();
      if (!s) return;
      if (/<!ENTITY/i.test(s))
        throw Error("Custom XML entities are unsupported");
      if (/\.(x?html?|svg|xht)$/i.test(key) || /<(?:html|svg)\b/i.test(s))
        return clean(s);
      return s;
    },
  }).init();
  if (!book.sections.length) throw Error("Empty EPUB");
  return {
    book,
    close() {
      book.destroy();
      void a.close();
    },
  };
}
export function label(x: unknown): string {
  if (Array.isArray(x)) return x.map(label).join(", ");
  if (x && typeof x === "object")
    return label("name" in x ? x.name : Object.values(x)[0]);
  return typeof x === "string" ? x : "";
}
