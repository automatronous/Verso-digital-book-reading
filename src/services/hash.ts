export function digest(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    // Vite dev serves the source imports, unlike the bundled production worker.
    const worker = new Worker(new URL("./hash.worker.ts", import.meta.url), {
      type: "module",
    });
    function fail(reason: string) {
      worker.terminate();
      reject(Error("SHA-256 file check failed. " + reason));
    }
    worker.onmessage = ({ data }) => {
      if (typeof data !== "string" || !/^[a-f0-9]{64}$/.test(data))
        return fail("Unable to read the selected file.");
      worker.terminate();
      resolve(data);
    };
    worker.onerror = (e) =>
      fail(
        e.message ||
          "Could not load the hashing module. Refresh and try again.",
      );
    worker.onmessageerror = () => fail("Invalid worker response.");
    try {
      worker.postMessage(file);
    } catch {
      fail("Unable to send file to worker.");
    }
  });
}
