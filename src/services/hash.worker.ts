import { sha256 } from "@noble/hashes/sha2.js";
self.onmessage = async ({ data }: { data: Blob }) => {
  try {
    const hash = sha256.create();
    const reader = data.stream().getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      hash.update(value);
    }
    self.postMessage(
      Array.from(hash.digest(), (v) => v.toString(16).padStart(2, "0")).join(
        "",
      ),
    );
  } catch {
    self.postMessage(null);
  }
};
