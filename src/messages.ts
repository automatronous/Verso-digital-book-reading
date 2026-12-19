import { create } from "zustand";

export const useApp = create<{ error: string }>(() => ({ error: "" }));
export function report(e: unknown) {
  useApp.setState({ error: String(e instanceof Error ? e.message : e) });
}
