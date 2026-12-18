import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
GlobalWorkerOptions.workerSrc = worker;
export async function pdf(file: Blob) {
  const url = URL.createObjectURL(file);
  const task = getDocument({
    url,
    enableXfa: false,
    useWasm: true,
    wasmUrl: location.origin + "/local/wasm/",
    iccUrl: location.origin + "/local/iccs/",
    maxImageSize: 32000000,
    cMapUrl: location.origin + "/local/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: location.origin + "/local/standard_fonts/",
  });
  task.onPassword = (update: (s: string) => void) => {
    const dialog = document.createElement("dialog");
    const form = document.createElement("form"),
      input = document.createElement("input"),
      button = document.createElement("button"),
      cancel = document.createElement("button");
    form.className = "stack p-6";
    form.textContent = "Enter the PDF password. It stays in memory only.";
    input.type = "password";
    input.autocomplete = "off";
    input.setAttribute("aria-label", "PDF password");
    button.textContent = "Unlock";
    button.className = "primary";
    cancel.type = "button";
    cancel.textContent = "Cancel";
    form.append(input, button, cancel);
    dialog.append(form);
    document.body.append(dialog);
    form.onsubmit = (e) => {
      e.preventDefault();
      update(input.value);
      dialog.remove();
    };
    cancel.onclick = dialog.oncancel = () => {
      dialog.remove();
      void task.destroy();
    };
    dialog.showModal();
  };
  const close = () => {
    URL.revokeObjectURL(url);
    void task.destroy();
  };
  try {
    return { doc: await task.promise, close };
  } catch (e) {
    close();
    throw e;
  }
}
export async function thumbnail(doc: PDFDocumentProxy, index = 0) {
  const page = await doc.getPage(index + 1);
  const viewport = page.getViewport({
    scale: 320 / page.getViewport({ scale: 1 }).width,
  });
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = Math.min(700, viewport.height);
  await page.render({ canvas, viewport }).promise;
  return new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
}
