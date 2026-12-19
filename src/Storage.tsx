import { useState, useEffect } from "react";
import { Dialog, Choose, download } from "./components/ui";
import { backup, restore } from "./services/backup";
import { report } from "./messages";
export default function Storage({ close }: { close: () => void }) {
  const [usage, set] = useState(""),
    [busy, wait] = useState(false),
    [msg, progress] = useState(""),
    [mode, choose] = useState("Merge");
  useEffect(() => {
    void navigator.storage
      ?.estimate?.()
      .then((x) =>
        set(
          Math.round((x.usage ?? 0) / 1048576) +
            " MB used of " +
            Math.round((x.quota ?? 0) / 1048576) +
            " MB available quota",
        ),
      );
  }, [busy]);
  async function run(f?: File) {
    if (
      f &&
      mode === "Replace" &&
      !confirm(
        "Replace the entire local library, settings and notes with this backup?",
      )
    )
      return;
    wait(true);
    try {
      if (f) progress(await restore(f, mode === "Replace", progress));
      else {
        download(
          await backup(progress),
          "Verso-" + new Date().toISOString().slice(0, 10) + ".zip",
        );
        progress("Backup created");
      }
    } catch (e) {
      progress(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog title="Settings & backup" close={close}>
      <p>{usage}</p>
      <p>
        Clearing browser data can erase all books and notes. Keep a backup
        outside this browser. Archives are unencrypted.
      </p>
      {navigator.storage?.persist && (
        <button
          onClick={() =>
            navigator.storage
              .persist()
              .then((ok) =>
                progress(
                  ok
                    ? "Persistent storage granted"
                    : "Browser declined persistence",
                ),
              )
              .catch(report)
          }
        >
          Request persistent storage
        </button>
      )}
      <button disabled={busy} className="primary" onClick={() => run()}>
        Export backup
      </button>
      <h3>Restore library</h3>
      <Choose
        name="Restore mode"
        options={["Merge", "Replace"]}
        value={mode}
        onChange={choose}
      />
      <p>
        Merge keeps existing books and skips their incoming notes and history.
        Replace overwrites the whole library.
      </p>
      <input
        aria-label="Restore archive"
        type="file"
        accept=".zip"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void run(f);
          e.target.value = "";
        }}
      />
      <p role="status">{msg}</p>
      <a
        className="underline"
        href="/local/notices.txt"
        target="_blank"
        rel="noreferrer"
      >
        Licences and acknowledgements
      </a>
    </Dialog>
  );
}
