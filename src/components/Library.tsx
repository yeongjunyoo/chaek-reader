import { t, tm } from "../i18n";
import {
  memo,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BookOpen,
  Clock3,
  Bookmark,
  LibraryBig,
  CircleCheck,
  FileText,
  Star,
  Settings,
  Cloud,
  RefreshCw,
  Search,
  LayoutGrid,
  List,
  MoreHorizontal,
  FolderOpen,
  Headphones,
  Plus,
  ArrowDownWideNarrow,
  Trash2,
} from "lucide-react";
import type { BookItem, LibraryData } from "../types";
import { Dialog, IconButton } from "./Primitives";
const coverCache = new Map<string, string | null>();
let coverQueue: (() => Promise<void>)[] = [],
  coverBusy = 0;
function schedule(work: () => Promise<void>) {
  coverQueue.push(work);
  pump();
}
function pump() {
  while (coverBusy < 2 && coverQueue.length) {
    coverBusy++;
    coverQueue.shift()!().finally(() => {
      coverBusy--;
      pump();
    });
  }
}
function Cover({ book }: { book: BookItem }) {
  const [url, setUrl] = useState(coverCache.get(book.coverKey));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setUrl(coverCache.get(book.coverKey));
    if (coverCache.has(book.coverKey) || !book.valid || !window.reader) return;
    let cancelled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        schedule(async () => {
          if (cancelled) return;
          try {
            const image = await window.reader!.cover(book.id);
            coverCache.set(book.coverKey, image);
            if (!cancelled) setUrl(image);
          } catch {
            coverCache.set(book.coverKey, null);
          }
        });
      },
      { rootMargin: "180px" },
    );
    if (ref.current) observer.observe(ref.current);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [book.id, book.coverKey, book.valid, book.format]);
  const hue =
    [...book.title].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 360;
  return (
    <div
      className="cover"
      ref={ref}
      style={{ "--cover-hue": hue } as React.CSSProperties}
    >
      {url ? (
        <img src={url} alt="" loading="lazy" />
      ) : (
        <div className="cover-fallback">
          <small>{book.format.toUpperCase()}</small>
          <strong>{book.title}</strong>
          <span>
            {book.author === "Unknown author" ? t("Unknown author") : book.author}
          </span>
        </div>
      )}
      <span className="spine" />
      {!book.valid ? (
        <span className="unvalidated">{t("Unverified backup")}</span>
      ) : null}
    </div>
  );
}
const BookCard = memo(function BookCard({
  book,
  onOpen,
  onStatus,
  onStorage,
  onDelete,
}: {
  book: BookItem;
  onOpen: (b: BookItem) => void;
  onStatus: (id: string, status: BookItem["state"]["status"]) => void;
  onStorage: (id: string, action: "offline" | "release") => void;
  onDelete: (book: BookItem) => void;
}) {
  const progress = Math.round(
    (book.state.reading?.progress ?? book.appleProgress) * 100,
  );
  const deleted = !!book.state.lifecycle?.deleted;
  return (
    <article className="book-card">
      <button
        className="open-book"
        onClick={() => onOpen(book)}
        aria-label={t("Read {0}", [book.title])}
        disabled={!book.valid || deleted}
      >
        <Cover book={book} />
      </button>
      <div className="book-meta">
        <button
          className="book-title"
          title={book.title}
          onClick={() => onOpen(book)}
          disabled={!book.valid || deleted}
        >
          {book.title}
        </button>
        <p>{book.author === "Unknown author" ? t("Unknown author") : book.author}</p>
        <span
          className={"book-storage " + book.storage.state}
          title={
            book.storage.supported
              ? t("Downloads are managed by your cloud client")
              : t("This provider does not support removing local downloads here")
          }
        >
          <Cloud size={11} />
          {book.storage.offline
            ? t("Keep offline")
            : book.storage.state === "cloud"
              ? t("In cloud")
              : book.storage.state === "downloaded"
                ? t("Downloaded")
                : book.storage.state === "local"
                  ? t("Local file")
                  : book.storage.state === "missing"
                    ? t("Waiting for cloud sync")
                    : t("Status unknown")}
        </span>
        <div
          className="book-progress"
          title={
            book.state.reading
              ? t("Chaek reading progress")
              : t("Progress imported from Apple Books")
          }
        >
          <span>
            {book.finished ? <CircleCheck size={12} /> : `${progress}%`}
          </span>
          <div>
            <i style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
      <details className="book-menu">
        <summary aria-label={t("More options for {0}", [book.title])}>
          <MoreHorizontal size={18} />
        </summary>
        <div>
          {deleted ? (
            <button onClick={() => onDelete(book)}>{t("Restore book")}</button>
          ) : (
            <>
              <button
                onClick={() => onStorage(book.id, "offline")}
                disabled={!book.valid}
              >
                {book.storage.offline ? t("Stop keeping offline") : t("Download and keep offline")}
              </button>
              <button
                onClick={() => onStorage(book.id, "release")}
                disabled={
                  !book.storage.supported ||
                  book.storage.offline ||
                  book.storage.state === "cloud"
                }
              >
                {t("Free up local space")}
              </button>
              <button
                onClick={() =>
                  onStatus(book.id, { favorite: !book.state.status?.favorite })
                }
              >
                {book.state.status?.favorite
                  ? t("Remove from Favorites")
                  : t("Add to Favorites")}
              </button>
              <button
                onClick={() =>
                  onStatus(book.id, { want: !book.state.status?.want })
                }
              >
                {book.state.status?.want ? t("Remove from Want to Read") : t("Add to Want to Read")}
              </button>
              <button
                onClick={() => onStatus(book.id, { finished: !book.finished })}
              >
                {book.finished ? t("Mark as unfinished") : t("Mark as finished")}
              </button>
              <button className="danger-text" onClick={() => onDelete(book)}>
                {t("Delete book…")}
              </button>
            </>
          )}
        </div>
      </details>
    </article>
  );
});
const nav = [
  ["recent", "Recent", Clock3],
  ["want", "Want to Read", Bookmark],
  ["all", "All Books", LibraryBig],
  ["finished", "Finished", CircleCheck],
  ["pdf", "PDF", FileText],
  ["favorites", "Favorites", Star],
  ["trash", "Recently Deleted", Trash2],
] as const;
export function Library({
  data,
  sync,
  busy,
  onOpen,
  onRefresh,
  onChoose,
  onImport,
  onSettings,
  onStatus,
  onStorage,
  onDelete,
}: {
  data: LibraryData;
  sync: string;
  busy: boolean;
  onOpen: (b: BookItem) => void;
  onRefresh: () => void;
  onChoose: () => void;
  onImport: (sourceId?: string) => void;
  onSettings: () => void;
  onStatus: (id: string, status: BookItem["state"]["status"]) => void;
  onStorage: (id: string, action: "offline" | "release") => void;
  onDelete: (id: string, deleted: boolean) => Promise<void>;
}) {
  const [deleting, setDeleting] = useState<BookItem | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const handleDelete = (book: BookItem) => {
    if (book.state.lifecycle?.deleted) void onDelete(book.id, false);
    else setDeleting(book);
  };
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [view, setView] = useState(data.settings.view || "grid");
  const [sort, setSort] = useState(data.settings.sort || "recent");
  const [sourceFilter, setSourceFilter] = useState("");
  const selectedSource = data.sources?.some((s) => s.id === sourceFilter)
    ? sourceFilter
    : "";
  const collections = useMemo(
    () =>
      [...new Set(data.books.flatMap((b) => b.collections))].filter(
        (c) =>
          ![
            "Library",
            "Books",
            "Downloaded",
            "Finished",
            "Want to Read",
            "My Samples",
            "Audiobooks",
            "PDF",
          ].includes(c),
      ),
    [data.books],
  );
  const books = useMemo(() => {
    const q = deferredQuery.toLocaleLowerCase().trim();
    return (tab === "trash" ? data.trash || [] : data.books)
      .filter((b) => {
        if (selectedSource && b.sourceId !== selectedSource) return false;
        if (q && !`${b.title} ${b.author}`.toLocaleLowerCase().includes(q))
          return false;
        if (tab === "recent")
          return !!b.state.reading || (b.appleProgress > 0 && !b.finished);
        if (tab === "want")
          return b.state.status?.want || b.collections.includes("Want to Read");
        if (tab === "finished") return b.finished;
        if (tab === "pdf") return b.format === "pdf";
        if (tab === "favorites") return b.state.status?.favorite;
        if (tab.startsWith("collection:"))
          return b.collections.includes(tab.slice(11));
        return true;
      })
      .sort((a, b) =>
        sort === "title"
          ? a.title.localeCompare(b.title, "en")
          : sort === "author"
            ? a.author.localeCompare(b.author, "en")
            : sort === "progress"
              ? (b.state.reading?.progress ?? b.appleProgress) -
                (a.state.reading?.progress ?? a.appleProgress)
              : (b.lastOpened || "").localeCompare(a.lastOpened || ""),
      );
  }, [
    data.books,
    data.trash,
    tab,
    deferredQuery,
    sort,
    selectedSource,
  ]);
  const title = tab.startsWith("collection:")
    ? tab.slice(11)
    : nav.find((n) => n[0] === tab)?.[1] || t("All Books");
  return (
    <div className="library-layout">
      <aside className="sidebar">
        <div className="brand">
          <div>
            <BookOpen size={26} />
          </div>
          <strong>Chaek</strong>
        </div>
        <nav>
          {nav.map(([id, label, Icon]) => (
            <button
              key={id}
              className={tab === id ? "selected" : ""}
              onClick={() => setTab(id)}
            >
              <Icon />
              <span>{t(label)}</span>
              {id === "all" ? <small>{data.books.length}</small> : null}
            </button>
          ))}
        </nav>
        {collections.length ? (
          <div className="collections">
            <h3>{t("My Collections")}</h3>
            {collections.map((c) => (
              <button
                className={tab === "collection:" + c ? "selected" : ""}
                key={c}
                onClick={() => setTab("collection:" + c)}
              >
                <FolderOpen size={16} />
                <span>{c}</span>
              </button>
            ))}
          </div>
        ) : null}
        <div className="sidebar-bottom">
          <div className="cloud-status">
            <Cloud size={20} />
            <div>
              <span>{t("Cloud Library")}</span>
              <small title={tm(sync)}>{tm(sync)}</small>
            </div>
            <IconButton
              label={t("Refresh library")}
              disabled={busy}
              onClick={onRefresh}
            >
              <RefreshCw className={busy ? "spin" : ""} size={14} />
            </IconButton>
          </div>
          <button onClick={onSettings}>
            <Settings />
            <span>{t("Settings")}</span>
          </button>
        </div>
      </aside>
      <main className="library-main">
        <header className="library-header">
          <div>
            <h1>{tab.startsWith("collection:") ? title : t(title)}</h1>
            <p>
              {deferredQuery
                ? t("Found {0} books", [books.length])
                : t("{0} books", [books.length])}
            </p>
          </div>
          <label className="search-field">
            <Search size={17} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search books or authors")}
              aria-label={t("Search books or authors")}
            />
            {query ? (
              <button onClick={() => setQuery("")} aria-label={t("Clear search")}>
                ×
              </button>
            ) : null}
          </label>
        </header>
        <div className="shelf-toolbar">
          <div className="source-filter">
            {data.sources?.length ? (
              <select
                aria-label={t("Library source")}
                value={selectedSource}
                onChange={(e) => setSourceFilter(e.target.value)}
              >
                <option value="">{t("All folders")}</option>
                {data.sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            ) : null}
            {tab === "recent" ? <span>{t("Pick up where you left off")}</span> : null}
          </div>
          <div>
            <ArrowDownWideNarrow size={15} />
            <select
              value={sort}
              aria-label={t("Sort books")}
              onChange={(e) => {
                setSort(e.target.value);
                window.reader?.saveSettings({ sort: e.target.value });
              }}
            >
              <option value="recent">{t("Recent")}</option>
              <option value="title">{t("Title")}</option>
              <option value="author">{t("Author")}</option>
              <option value="progress">{t("Reading progress")}</option>
            </select>
            <div className="segmented">
              <IconButton
                label={t("Grid view")}
                active={view === "grid"}
                onClick={() => {
                  setView("grid");
                  window.reader?.saveSettings({ view: "grid" });
                }}
              >
                <LayoutGrid size={17} />
              </IconButton>
              <IconButton
                label={t("List view")}
                active={view === "list"}
                onClick={() => {
                  setView("list");
                  window.reader?.saveSettings({ view: "list" });
                }}
              >
                <List size={19} />
              </IconButton>
            </div>
          </div>
        </div>
        {books.length ? (
          <div className={"book-shelf " + view}>
            {books.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onOpen={onOpen}
                onStatus={onStatus}
                onStorage={onStorage}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <BookOpen size={44} />
            <h2>{query ? t("No books found") : t("No books here yet")}</h2>
            <p>
              {query
                ? t("Try another title or author.")
                : tab === "want"
                  ? t("Use a book’s menu to add it to Want to Read.")
                  : tab === "favorites"
                    ? t("Use a book’s menu to add it to Favorites.")
                    : t("Try another category.")}
            </p>
            <button
              onClick={() => {
                setTab("all");
                setQuery("");
                setSourceFilter("");
              }}
            >
              {t("View all books")}
            </button>
          </div>
        )}
        <footer className="library-footer">
          <span>
            {t("{0} unverified backups kept in the library", [
              data.books.filter((b) => !b.valid).length,
            ])}
          </span>
          <button
            onClick={() => onImport(selectedSource || undefined)}
            disabled={busy}
          >
            <Plus size={14} />
            {t("Add books")}
          </button>
        </footer>
      </main>
      {deleting ? (
        <Dialog
          title={t("Delete book")}
          onClose={() => {
            if (!deletingBusy) setDeleting(null);
          }}
        >
          <div className="delete-confirm">
            <p>{t("Move “{0}” to Recently Deleted?", [deleting.title])}</p>
            <p className="help">
              {t(
                "This syncs to newer Chaek clients connected to this library. The original file, reading progress and annotations are kept and can be restored from Recently Deleted. Originals in Apple Books, including on iPhone, are not deleted.",
              )}
            </p>
            <div className="dialog-actions">
              <button disabled={deletingBusy} onClick={() => setDeleting(null)}>
                {t("Cancel")}
              </button>
              <button
                className="danger-button"
                disabled={deletingBusy}
                onClick={async () => {
                  setDeletingBusy(true);
                  try {
                    await onDelete(deleting.id, true);
                    setDeleting(null);
                  } finally {
                    setDeletingBusy(false);
                  }
                }}
              >
                {deletingBusy ? t("Deleting…") : t("Move to Recently Deleted")}
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
