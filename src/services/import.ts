import { coverRecord } from "../db";
import { db, exclusive, stage } from "../db";
import { book } from "../model";
import { digest } from "./hash";
export function format(name: string, magic: string) {
  if (/\.pdf$/i.test(name) && magic.startsWith("%PDF-")) return "PDF";
  if (/\.epub$/i.test(name) && magic.startsWith("PK\x03\x04")) return "EPUB";
  throw Error("Invalid file. Choose a valid PDF or EPUB.");
}
export async function metadata(f: Blob, type: "PDF" | "EPUB") {
  if (type === "PDF") {
    const { pdf, thumbnail } = await import("../engines/pdf");
    const { doc, close } = await pdf(f);
    try {
      const { info } = await doc.getMetadata();
      const { Title, Author } = info as { Title?: string; Author?: string };
      return {
        title: Title,
        author: Author,
        cover: await thumbnail(doc),
        description: "",
      };
    } finally {
      close();
    }
  }
  const { epub, label } = await import("../engines/epub");
  const { book: b, close } = await epub(f);
  try {
    return {
      title: label(b.metadata.title),
      author: label(b.metadata.author),
      description: b.metadata.description,
      cover: await b.getCover(),
    };
  } finally {
    close();
  }
}
export async function importBook(file: File) {
  const type = format(file.name, await file.slice(0, 8).text());
  if (file.size > 512 * 1024 ** 2) throw Error("Book exceeds 512 MiB limit");
  const hash = await digest(file);
  return exclusive(async () => {
    if (
      (await db.books.where({ hash }).count()) &&
      !confirm("Already in your library. Add another entry sharing this file?")
    )
      return;
    const m = await metadata(file, type);
    const id = crypto.randomUUID();
    const b = book.parse({
      id,
      hash,
      name: file.name,
      title: m.title || file.name.replace(/\.\w+$/, ""),
      author: m.author || "",
      description: m.description,
      format: type,
      size: file.size,
      added: Date.now(),
      last: 0,
      favorite: false,
      status: "Unread",
      collections: [],
    });
    const cover = m.cover ? await coverRecord(id, m.cover) : null;
    await stage(hash, file);
    await db.transaction("rw", db.books, db.covers, async () => {
      await db.books.add(b);
      if (cover) await db.covers.add(cover);
    });
    return b;
  });
}
