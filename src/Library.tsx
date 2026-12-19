import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState, lazy } from "react";
import { useLocation, Link } from "react-router-dom";
import {
  LibraryBig,
  Heart,
  BookOpen,
  Clock3,
  History,
  Folder,
  Plus,
  Settings2,
  NotebookPen,
  ChartNoAxesColumn,
  Search,
  LayoutGrid,
  List,
  Menu,
  X,
  SlidersHorizontal,
  ArrowUpFromLine,
  PenLine,
  Trash2,
  ShieldCheck,
} from "lucide-react";
import { motion } from "motion/react";
import { brand, type Book } from "./model";
import { db, initial, preference } from "./db";
import { report } from "./messages";
import { importBook } from "./services/import";
import { Edit, Tile } from "./components/Book";
import { Choose, Icon, Dialog } from "./components/ui";
const Notebook = lazy(() => import("./Notebook")),
  Stats = lazy(() => import("./Stats")),
  Storage = lazy(() => import("./Storage"));
const nav = [
  ["All books", LibraryBig],
  ["Continue reading", BookOpen],
  ["Recently added", Clock3],
  ["Favourites", Heart],
  ["Reading history", History],
  ["Notebook", NotebookPen],
  ["Statistics", ChartNoAxesColumn],
] as const;
export default function Library() {
  const view =
    decodeURIComponent(useLocation().pathname.slice(1)) || "All books";
  const groups = useLiveQuery(() => db.collections.toArray()) ?? [];
  const group = groups.find((g) => g.id === view);
  const data = useLiveQuery(() => db.books.toArray());
  const { list } = useLiveQuery(() => db.prefs.get("global")) ?? initial;
  const picker = useRef<HTMLInputElement>(null);
  const [modal, setModal] = useState(""),
    [edit, setEdit] = useState<Book>(),
    [busy, setBusy] = useState(""),
    [drag, dragging] = useState(false),
    [menu, toggle] = useState(false);
  const [sort, order] = useState("Recently read"),
    [query, search] = useState(""),
    [format, filter] = useState("All formats"),
    [status, setStatus] = useState("All statuses"),
    [limit, more] = useState(60);
  useEffect(() => {
    toggle(false);
    search("");
    more(60);
    filter("All formats");
    setStatus("All statuses");
    order(view === "Recently added" ? "Recently added" : "Recently read");
  }, [view]);
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.toLowerCase()), 140);
    return () => clearTimeout(timer);
  }, [query]);
  const all = data ?? [];
  const shown = all
    .filter(
      (b) =>
        (group
          ? b.collections.includes(view)
          : view === "Favourites"
            ? b.favorite
            : view === "Continue reading"
              ? b.status === "Reading"
              : view === "Reading history"
                ? b.last
                : true) &&
        (format === "All formats" || format === b.format) &&
        (status === "All statuses" || status === b.status) &&
        (b.title + " " + b.author).toLowerCase().includes(term),
    )
    .sort((a, b) =>
      sort === "Title"
        ? a.title.localeCompare(b.title)
        : sort === "Author"
          ? a.author.localeCompare(b.author)
          : sort === "Progress"
            ? (b.pos?.fraction ?? 0) - (a.pos?.fraction ?? 0)
            : (sort === "Recently read" ? b.last - a.last : 0) ||
              b.added - a.added,
    );
  async function add(files: File[]) {
    dragging(false);
    for (const [i, file] of files.entries()) {
      setBusy("Importing " + (i + 1) + " of " + files.length);
      try {
        await importBook(file);
      } catch (e) {
        report(file.name + " · " + String(e));
      }
    }
    setBusy("");
  }
  function collection(rename = false) {
    const name = prompt(
      rename ? "Rename collection" : "Collection name",
      rename ? group?.name : "",
    )?.trim();
    if (name)
      void db.collections.put({
        id: rename && group ? group.id : crypto.randomUUID(),
        name,
      });
  }
  const pick = () => picker.current?.click();
  const button = (
    <button className="primary" disabled={!!busy} onClick={pick}>
      <Plus />
      {busy || "Import books"}
    </button>
  );
  return (
    <div
      className="shell"
      onDragOver={(e) => {
        e.preventDefault();
        dragging(true);
      }}
      onDrop={(e) => {
        e.preventDefault();
        void add([...e.dataTransfer.files]);
      }}
    >
      <input
        hidden
        ref={picker}
        type="file"
        multiple
        accept=".epub,.pdf"
        onChange={(e) => {
          void add([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      {drag && (
        <div className="drop" onDragLeave={() => dragging(false)}>
          Drop EPUB or PDF files here
        </div>
      )}
      {menu && (
        <button
          aria-label="Dismiss sidebar"
          className="veil"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={menu ? "show" : ""}>
        <Link className="brand" to="/">
          <img src="/icon.svg" alt="" />
          {brand}
        </Link>
        <nav>
          {nav.map(([name, I], i) => (
            <Link
              key={name}
              to={i ? "/" + name : "/"}
              className={view === name ? "active" : ""}
              onClick={() => toggle(false)}
            >
              <I />
              {name}
              {!i && <small>{all.length}</small>}
            </Link>
          ))}
          <div className="row eyebrow">
            Collections
            <Icon name="New collection" action={() => collection()}>
              <Plus />
            </Icon>
          </div>
          {groups.map((g) => (
            <Link
              to={"/" + g.id}
              className={group === g ? "active" : ""}
              key={g.id}
            >
              <Folder />
              {g.name}
            </Link>
          ))}
          {!groups.length && (
            <button onClick={() => collection()}>
              <Plus />
              New collection
            </button>
          )}
        </nav>
        <button className="storage" onClick={() => setModal("storage")}>
          <Settings2 />
          Settings & backup
        </button>
      </aside>
      <main className="library">
        <div className="top">
          <Icon name="Menu" action={() => toggle(true)}>
            <Menu />
          </Icon>
          <label className="search">
            <Search />
            <input
              aria-label="Search library"
              placeholder={
                innerWidth < 580 ? "Search" : "Search by title or author"
              }
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {query && (
              <Icon name="Clear" action={() => search("")}>
                <X />
              </Icon>
            )}
          </label>
          {button}
        </div>
        {view === "Notebook" ? (
          <Notebook books={shown} />
        ) : view === "Statistics" ? (
          <Stats books={shown} />
        ) : (
          <>
            <div className="heading">
              <h1>{group?.name ?? view}</h1>
              {group && (
                <>
                  <Icon
                    name="Rename collection"
                    action={() => collection(true)}
                  >
                    <PenLine />
                  </Icon>
                  <Icon
                    name="Delete collection"
                    action={async () => {
                      if (confirm("Delete collection? Books will be kept.")) {
                        await db.transaction(
                          "rw",
                          db.books,
                          db.collections,
                          async () => {
                            await db.books
                              .where("collections")
                              .equals(view)
                              .modify((b) => {
                                b.collections = b.collections.filter(
                                  (i) => i !== view,
                                );
                              });
                            await db.collections.delete(view);
                          },
                        );
                        location.assign("/");
                      }
                    }}
                  >
                    <Trash2 />
                  </Icon>
                </>
              )}
              <div className="tools">
                <Choose
                  name="Sort books"
                  options={[
                    "Recently read",
                    "Recently added",
                    "Title",
                    "Author",
                    "Progress",
                  ]}
                  value={sort}
                  onChange={order}
                />
                <Icon
                  name="Filter books"
                  active={format !== "All formats" || status !== "All statuses"}
                  action={() => setModal("filter")}
                >
                  <SlidersHorizontal />
                </Icon>
                <div className="segment">
                  <Icon
                    name="Grid view"
                    active={!list}
                    action={() => void preference({ list: false })}
                  >
                    <LayoutGrid />
                  </Icon>
                  <Icon
                    name="List view"
                    active={list}
                    action={() => void preference({ list: true })}
                  >
                    <List />
                  </Icon>
                </div>
              </div>
            </div>
            {!data ? (
              <div className="loading">Loading library…</div>
            ) : shown.length ? (
              <>
                <div className={list ? "rows" : "shelf"}>
                  {shown.slice(0, limit).map((b) => (
                    <Tile key={b.id} book={b} edit={() => setEdit(b)} />
                  ))}
                </div>
                {limit < shown.length && (
                  <button onClick={() => more(limit + 60)}>Show more</button>
                )}
              </>
            ) : !all.length && view === "All books" ? (
              <motion.section
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="empty"
              >
                <img src="/shelf.svg" alt="" />
                <h2>Your library awaits</h2>
                <p>
                  Drag and drop your EPUBs and PDFs here
                  <br />
                  or choose files from your device.
                </p>
                <button className="primary" onClick={pick} disabled={!!busy}>
                  <ArrowUpFromLine />
                  Choose files
                </button>
              </motion.section>
            ) : (
              <section className="empty">
                <BookOpen />
                <h2>No books here yet</h2>
                <p>
                  {group
                    ? "Open Book details in All books to add a title."
                    : "Check your search and filters, or import a book."}
                </p>
              </section>
            )}
            {!all.length && (
              <div className="privacy">
                <ShieldCheck />
                Private by default. Your books stay on this device.
              </div>
            )}
          </>
        )}
      </main>
      {edit && <Edit b={edit} close={() => setEdit(undefined)} />}
      {modal === "filter" && (
        <Dialog title="Filter books" close={() => setModal("")}>
          <Choose
            name="Format"
            value={format}
            options={["All formats", "PDF", "EPUB"]}
            onChange={filter}
          />
          <Choose
            name="Status"
            value={status}
            options={["All statuses", "Reading", "Unread", "Completed"]}
            onChange={setStatus}
          />
          <button className="primary" onClick={() => setModal("")}>
            Show books
          </button>
        </Dialog>
      )}
      {modal === "storage" && <Storage close={() => setModal("")} />}
    </div>
  );
}
