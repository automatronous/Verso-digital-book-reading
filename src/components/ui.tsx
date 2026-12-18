import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
export function Icon({
  name,
  children,
  action,
  active = false,
  disabled = false,
}: {
  name: string;
  children: ReactNode;
  action: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      className={"icon " + (active ? "active" : "")}
      aria-label={name}
      title={name}
      onClick={action}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
export function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section className="stack">
        <div className="row">
          <h2>{title}</h2>
          <Icon name="Close" action={close}>
            <X />
          </Icon>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export function useUrl(blob?: Blob | null) {
  const [url, set] = useState("");
  useEffect(() => {
    const u = blob ? URL.createObjectURL(blob) : "";
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}
export function download(file: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export function Choose({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <select
      aria-label={name}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}
