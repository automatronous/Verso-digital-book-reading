self.onmessage = async ({ data }: { data: Blob }) => {
  try {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      await data.arrayBuffer(),
    );
    self.postMessage(
      Array.from(new Uint8Array(digest), (v) =>
        v.toString(16).padStart(2, "0"),
      ).join(""),
    );
  } catch {
    self.postMessage(null);
  }
};
