import { BlobWriter, TextReader, ZipWriter } from "@zip.js/zip.js";
import { PDFDocument } from "pdf-lib";
export async function books(pages = 5) {
  const zip = new ZipWriter(new BlobWriter());
  const add = (n: string, s: string) =>
    zip.add(n, new TextReader(s), { level: 0 });
  await add("mimetype", "application/epub+zip");
  await add(
    "META-INF/container.xml",
    '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  await add(
    "book.opf",
    '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>The Island Journal</dc:title><dc:creator>M. River</dc:creator><dc:identifier id="id">island</dc:identifier><dc:language>en</dc:language></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/><item id="b" href="b.xhtml" media-type="application/xhtml+xml"/><item id="nav" properties="nav" href="nav.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>',
  );
  const html = (s: string) =>
    '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Island</title></head><body>' +
    s +
    "</body></html>";
  await add(
    "nav.xhtml",
    html(
      '<nav epub:type="toc"><ol><li><a href="a.xhtml">Harbour</a></li><li><a href="b.xhtml">Arrival</a></li></ol></nav>',
    ),
  );
  for (const n of ["a", "b"])
    await add(
      n + ".xhtml",
      html(
        "<h1>" +
          (n === "a" ? "Harbour" : "Arrival") +
          '</h1><script>parent.hacked=1</script><a href="javascript:void(0)"></a><a href="https://example.invalid/link"></a><iframe src="https://example.invalid/frame"></iframe><img onerror="parent.hacked=1"/><img src="https://example.invalid/bad"/>' +
          "<p>The heron walked across the shallows. Beyond the island, a white sail rose above the waves.</p>".repeat(
            40,
          ),
      ),
    );
  const epub = Buffer.from(await (await zip.close()).arrayBuffer());
  const doc = await PDFDocument.create();
  doc.setTitle("The Coast");
  doc.setAuthor("L. Shore");
  for (let i = 1; i <= pages; i++)
    doc
      .addPage([450, 610])
      .drawText("Field notes on tide " + i, { x: 40, y: 500 });
  return [
    { name: "island.epub", mimeType: "application/epub+zip", buffer: epub },
    {
      name: "coast.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await doc.save()),
    },
  ];
}
