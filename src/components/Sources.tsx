import { useState } from "react";
import { FolderPlus, FolderOpen } from "lucide-react";
import { t, tm } from "../i18n";
import type { LibraryData } from "../types";

export function Sources({
  data,
  onData,
  onError,
}: {
  data: LibraryData | null;
  onData: (data: LibraryData) => void;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  async function perform(work: () => Promise<LibraryData | null>) {
    setBusy(true);
    try {
      const next = await work();
      if (next) onData(next);
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  const sources = data?.sources || [];
  return (
    <section className="source-settings">
      <h3>{t("Library folders")}</h3>
      <p className="help">
        {t(
          "Add local or cloud folders to one shelf. Originals stay in place. Plain folders are scanned for supported books, including subfolders.",
        )}
      </p>
      <div className="source-list">
        {sources.map((source) => (
          <article className="source-card" key={source.id}>
            <FolderOpen size={18} />
            <div className="source-details">
              <strong>{source.name}</strong>
              <p className="source-path">{source.root}</p>
              <small>
                {source.appleBooks
                  ? t("Apple Books sync folder")
                  : t("Independent library folder")}{" "}
                · {t("{0} books", [source.count])}
              </small>
              {source.error ? (
                <p role="status" className="source-error">
                  {tm(source.error)}
                </p>
              ) : null}
              {!source.appleBooks && removing !== source.id ? (
                <button disabled={busy} onClick={() => setRemoving(source.id)}>
                  {t("Remove folder…")}
                </button>
              ) : null}
              {removing === source.id ? (
                <div className="source-remove-confirm">
                  <p>
                    {t(
                      "Remove this folder from this device’s shelf. Original files, progress and annotations are kept. You can add it again at any time.",
                    )}
                  </p>
                  <button disabled={busy} onClick={() => setRemoving(null)}>
                    {t("Cancel")}
                  </button>
                  <button
                    className="danger-text"
                    disabled={busy}
                    onClick={() =>
                      perform(async () => {
                        const next = await window.reader!.removeSource(
                          source.id,
                        );
                        setRemoving(null);
                        return next;
                      })
                    }
                  >
                    {t("Confirm folder removal")}
                  </button>
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>
      <button
        className="source-add"
        disabled={busy}
        onClick={() => perform(() => window.reader!.addSource())}
      >
        <FolderPlus size={16} />
        {busy ? t("Loading library…") : t("Add folder…")}
      </button>
      {sources.length ? (
        <>
          <label className="setting-row">
            <span>{t("Apple Books sync folder")}</span>
            <select
              aria-label={t("Apple Books sync folder")}
              disabled={busy}
              value={sources.find((s) => s.appleBooks)?.id || ""}
              onChange={(e) =>
                perform(() => window.reader!.setBridgeSource(e.target.value))
              }
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <p className="help">
            {t(
              "On Mac, Apple Books syncs only with the selected folder. Books in other folders are not imported into Apple Books. Each cloud client handles its own transfers.",
            )}
          </p>
          <label className="setting-row">
            <span>{t("Default destination for added books")}</span>
            <select
              aria-label={t("Default destination for added books")}
              disabled={busy}
              value={data?.importSourceId || ""}
              onChange={(e) =>
                perform(() => window.reader!.setImportSource(e.target.value))
              }
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : null}
    </section>
  );
}
