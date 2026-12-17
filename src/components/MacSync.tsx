import { t, tm } from "../i18n";
import { useEffect, useState } from "react";
import type { MacSettings, MacStatus } from "../types";
import { Switch } from "./Primitives";
export function MacSync({
  onError,
  onMode,
}: {
  onError: (text: string) => void;
  onMode?: (settings: MacSettings) => void;
}) {
  const [status, setStatus] = useState<MacStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [cloudId, setCloudId] = useState("");
  const [assetId, setAssetId] = useState("");
  const [books, setBooks] = useState<{ id: string; title: string }[]>([]);
  useEffect(() => {
    window.reader
      ?.macStatus()
      .then(setStatus)
      .catch((e) => onError(e.message));
    window.reader
      ?.load()
      .then((data) =>
        setBooks(
          data.books.filter(
            (book) =>
              !book.sourceId ||
              data.sources?.find((s) => s.appleBooks)?.id === book.sourceId,
          ),
        ),
      )
      .catch(() => {});
    return window.reader?.onMacStatus(setStatus);
  }, []);
  async function perform(work: () => Promise<MacStatus> | undefined) {
    setBusy(true);
    try {
      const next = await work();
      if (next) setStatus(next);
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  const update = (patch: Partial<MacSettings>) =>
    perform(async () => {
      const next = await window.reader!.macSettings({
        ...status!.settings,
        ...patch,
      });
      onMode?.(next.settings);
      return next;
    });
  if (!status) return <p>{t("Loading sync status…")}</p>;
  if (status.platform !== "darwin")
    return (
      <p>
        {t(
          "Apple Books sync and the menu bar service are available on macOS. This device can share reading progress through a cloud folder.",
        )}
      </p>
    );
  return (
    <section className="mac-sync">
      <h3>{t("Mac mode")}</h3>
      <label className="setting-row">
        <span>{t("Mode")}</span>
        <select
          aria-label={t("Mac mode")}
          disabled={busy}
          value={status.settings.mode}
          onChange={(e) =>
            update({ mode: e.target.value as MacSettings["mode"] })
          }
        >
          <option value="sync">{t("Sync only · Menu bar")}</option>
          <option value="reader">{t("Reader only")}</option>
          <option value="both">{t("Reader and sync")}</option>
        </select>
      </label>
      <p className="help">
        {t(
          "Sync-only mode runs in the menu bar after this window closes. Reader and sync mode also keeps syncing when the reader window closes. Press ⌘Q to quit.",
        )}
      </p>
      <div className="setting-row">
        <span>{t("Sync at login")}</span>
        <Switch
          label={t("Sync at login")}
          checked={status.settings.login}
          onChange={(value) => {
            if (!busy) update({ login: value });
          }}
        />
      </div>
      <p className="help">
        {!status.packaged
          ? t("Login items are not registered in development. Use the packaged Chaek.app.")
          : t("Login item: {0}. Manage it in System Settings → General → Login Items.", [
              status.login?.status ||
                (status.login?.openAtLogin ? t("Enabled") : t("Disabled")),
            ])}
      </p>
      <div className="setting-row">
        <span>{t("Automatically update Apple Books position")}</span>
        <Switch
          label={t("Automatically update Apple Books position")}
          checked={status.settings.writeback}
          onChange={(value) => {
            if (!busy) update({ writeback: value });
          }}
        />
      </div>
      <p className="help">
        {t(
          "Matching EPUB revisions use CFI deep links. Books opens and saves the position itself and may come to the foreground. Turning this off still imports new books and exports progress; use “Continue in Books” manually. PDFs support import and progress export only, with no page writeback. Annotations and completion status are only exported from Books.",
        )}
      </p>
      <h3>{t("Apple Books Sync")}</h3>
      <div className="notice">
        <p role="status">
          {(status.error && tm(status.error)) ||
            (status.running
              ? t("Syncing…")
              : status.enabled
                ? t("{0} books mapped · {1} positions awaiting confirmation", [
                    status.mappings.length,
                    status.pending,
                  ])
                : t("Sync disabled"))}
          {status.lastSyncedAt
            ? t(" · Last completed at {0}", [
                new Date(status.lastSyncedAt).toLocaleTimeString("en"),
              ])
            : ""}
        </p>
      </div>
      {status.watchError ? (
        <p className="help">
          {t("File watcher: {0}. Checks still retry every 30 seconds.", [tm(status.watchError)])}
        </p>
      ) : null}
      <div className="format-actions">
        <button
          disabled={busy || status.running || !status.enabled}
          onClick={() => perform(() => window.reader?.macSync())}
        >
          {t("Sync now")}
        </button>
        <button
          onClick={() =>
            window.reader?.macPermissions().catch((e) => onError(e.message))
          }
        >
          {t("Open Full Disk Access settings")}
        </button>
      </div>
      <p className="help">
        {t(
          "Allow Chaek to read Apple Books containers, then restart after changing permissions. Your cloud client uploads files after they are saved locally; this status does not confirm delivery to the server or other Apple devices.",
        )}
      </p>
      {status.issues.length ? (
        <details open>
          <summary>{t("Needs attention ({0})", [status.issues.length])}</summary>
          <ul>
            {status.issues.map((issue, i) => (
              <li key={i}>
                <strong>
                  {issue.title || issue.id || issue.assetId || t("Library")}
                </strong>
                <p>{tm(issue.error)}</p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {status.mappings.length ? (
        <details>
          <summary>{t("Book mappings and position updates")}</summary>
          <ul>
            {status.mappings.map((mapping) => (
              <li key={mapping.id}>
                <strong>{mapping.title}</strong>
                <p className="help">
                  {t("Cloud book {0}", [mapping.id])}
                  <br />
                  Apple asset {mapping.assetId}
                </p>
                <div className="format-actions">
                  <button
                    disabled={busy}
                    onClick={() =>
                      perform(() =>
                        window.reader?.macAction("continue", mapping.id),
                      )
                    }
                  >
                    {t("Continue in Books")}
                  </button>
                  {mapping.pending ? (
                    <>
                      <button
                        disabled={busy}
                        onClick={() =>
                          perform(() =>
                            window.reader?.macAction("retry", mapping.id),
                          )
                        }
                      >
                        {t("Retry position update")}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          perform(() =>
                            window.reader?.macAction("cancel", mapping.id),
                          )
                        }
                      >
                        {t("Cancel pending position update")}
                      </button>
                      {mapping.observedProgress != null ? (
                        <>
                          <p className="help">
                            {t(
                              "Books may save the start of a page. Check the displayed position in Books first.",
                            )}
                            <br />
                            {t("Requested: {0}", [mapping.requestedCfi])}
                            <br />
                            {t("Saved position: {0}", [
                              mapping.observedCfi ||
                                t("Progress {0}% (Books has not saved a CFI)", [
                                  Math.round(
                                    (mapping.observedProgress || 0) * 100,
                                  ),
                                ]),
                            ])}
                          </p>
                          <button
                            disabled={busy}
                            onClick={() =>
                              perform(() =>
                                window.reader?.macAction("accept", mapping.id),
                              )
                            }
                          >
                            {t("Confirm the position checked in Books")}
                          </button>
                        </>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {status.imports?.length ? (
        <details>
          <summary>{t("Waiting for Books to confirm imports")}</summary>
          <ul>
            {status.imports.map((id) => (
              <li key={id}>
                {id}{" "}
                <button
                  disabled={busy}
                  onClick={() =>
                    perform(() => window.reader?.macAction("retry-import", id))
                  }
                >
                  {t("Retry import")}
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <details>
        <summary>{t("Check mappings manually")}</summary>
        <p className="help">
          {t(
            "Only Apple assets with matching content and no other cloud mapping are allowed. Revisions with different content must be imported again.",
          )}
        </p>
        <label className="setting-row">
          <span>{t("Cloud book")}</span>
          <select
            aria-label={t("Map cloud book")}
            value={cloudId}
            onChange={(e) => setCloudId(e.target.value)}
          >
            <option value="">{t("Choose cloud book…")}</option>
            {books.map((book) => (
              <option key={book.id} value={book.id}>
                {book.title}· {book.id}
              </option>
            ))}
          </select>
        </label>
        <label className="setting-row">
          <span>{t("Apple Books item")}</span>
          <select
            aria-label={t("Map Apple asset")}
            value={assetId}
            onChange={(e) => setAssetId(e.target.value)}
          >
            <option value="">{t("Choose Apple asset…")}</option>
            {status.assets?.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.title}· {asset.id}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={busy || !cloudId || !assetId}
          onClick={() =>
            perform(() => window.reader?.macAction("map", cloudId, assetId))
          }
        >
          {t("Verify content and create mapping")}
        </button>
      </details>
    </section>
  );
}
