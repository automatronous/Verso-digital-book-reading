export function digest(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const worker = new Worker(new URL("./hash.worker.ts", import.meta.url));
    worker.onmessage = (e) => {
      worker.terminate();
      if (e.data) resolve(e.data);
      else reject(Error("Could not hash file"));
    };
    worker.onerror = () => {
      worker.terminate();
      reject(Error("File worker failed"));
    };
    worker.postMessage(file);
  });
}
