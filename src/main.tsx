import { brand } from "./brand";
if (window.top !== window.self) throw Error("Framing Verso is forbidden");
document.title = brand;
import { Boundary } from "./components/Boundary";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import { collect, exclusive } from "./db";
import { create } from "zustand";
import "./style.css";
export const useApp = create<{ error: string }>(() => ({ error: "" }));
export function report(e: unknown) {
  useApp.setState({ error: String(e instanceof Error ? e.message : e) });
}
window.addEventListener("unhandledrejection", (e) => report(e.reason));
void exclusive(collect).catch(report);
const Library = lazy(() => import("./Library")),
  Reader = lazy(() => import("./Reader"));
function App() {
  const { error } = useApp();
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="loading">Opening…</div>}>
        <Routes>
          <Route path="/read/:id" element={<Reader />} />
          <Route path="*" element={<Library />} />
        </Routes>
      </Suspense>
      {error && (
        <button role="alert" className="toast" onClick={() => report("")}>
          {error} ×
        </button>
      )}
    </BrowserRouter>
  );
}
createRoot(document.getElementById("root")!).render(
  <Boundary>
    <App />
  </Boundary>,
);
