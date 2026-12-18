// A single static resource keeps lookup terms and prefixes off the network.
let dictionary: Promise<Map<string, Blob>> | undefined;
async function load() {
  const response = await fetch("/local/english.bin");
  if (!response.ok) throw Error("English dictionary unavailable");
  const blob = await response.blob();
  const length = new DataView(await blob.slice(0, 4).arrayBuffer()).getUint32(
    0,
  );
  const index: [string, number][] = JSON.parse(
    await blob.slice(4, length + 4).text(),
  );
  let start = length + 4;
  const chunks = new Map<string, Blob>();
  for (const [key, size] of index) {
    chunks.set(key, blob.slice(start, start + size));
    start += size;
  }
  return chunks;
}
export async function lookup(word: string): Promise<string[]> {
  const key = word.slice(0, 2).replace(/[^a-z]/g, "_");
  dictionary ??= load().catch((e) => {
    dictionary = undefined;
    throw e;
  });
  const chunk = (await dictionary).get(key);
  if (!chunk) return [];
  const stream = chunk.stream().pipeThrough(new DecompressionStream("gzip"));
  const data = await new Response(stream).json();
  return Object.hasOwn(data, word) ? data[word] : [];
}
