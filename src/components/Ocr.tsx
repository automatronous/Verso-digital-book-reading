import { useEffect, useState } from "react";
import type { ReaderEngine } from "../engines/types";
export function Ocr({
  engine,
  index,
}: {
  engine: ReaderEngine;
  index: number;
}) {
  const [status, update] = useState("Preparing page…"),
    [text, set] = useState("");
  useEffect(() => {
    let stopped = false,
      worker: import("tesseract.js").Worker | undefined;
    async function read() {
      const { createWorker, OEM } = await import("tesseract.js");
      const image = await engine.scan?.(index);
      if (!image || stopped) return;
      const base = location.origin + "/local/";
      worker = await createWorker("eng", OEM.LSTM_ONLY, {
        workerPath: base + "ocr.js",
        corePath: base + "ocr-core.js",
        langPath: base,
        workerBlobURL: false,
        logger: (e) =>
          update(e.status + " · " + Math.round(e.progress * 100) + "%"),
        errorHandler: (e) => update(String(e)),
      });
      try {
        if (!stopped) {
          const { data } = await worker.recognize(image);
          set(data.text);
          update(
            data.text.trim()
              ? "Check the result against the original."
              : "No text recognized.",
          );
        }
      } finally {
        await worker.terminate();
        worker = undefined;
      }
    }
    void read().catch((e) => update(String(e)));
    return () => {
      stopped = true;
      void worker?.terminate();
    };
  }, [engine, index]);
  return (
    <>
      <p>English · Page {index + 1} · Close to cancel</p>
      <p role="status">{status}</p>
      {text && (
        <textarea
          aria-label="Recognized text"
          rows={10}
          readOnly
          value={text}
        />
      )}
    </>
  );
}
