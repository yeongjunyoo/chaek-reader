import { t, tm } from "../i18n";
import { useEffect, useState } from "react";
import type { AppSettings, UpdateStatus } from "../types";
import { Switch } from "./Primitives";
function useUpdateStatus() {
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  useEffect(() => {
    let live = true;
    let receivedEvent = false;
    const off = window.reader?.onUpdate((s) => {
      receivedEvent = true;
      if (live) setStatus(s);
    });
    window.reader
      ?.updateStatus()
      .then((s) => {
        if (live && !receivedEvent) setStatus(s);
      })
      .catch(() => {});
    return () => {
      live = false;
      off?.();
    };
  }, []);
  return status;
}
export function UpdateNotice({ onOpen }: { onOpen: () => void }) {
  const status = useUpdateStatus();
  if (!status || !["available", "downloaded"].includes(status.phase))
    return null;
  return (
    <button className="update-notice" onClick={onOpen}>
      Chaek {status.version}{" "}
      {status.phase === "downloaded"
        ? t("Downloaded · Restart to update")
        : t("Available · View update")}
    </button>
  );
}
export function Updates({
  settings,
  onChange,
  onError,
}: {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  onError: (message: string) => void;
}) {
  const status = useUpdateStatus();
  const [working, setWorking] = useState(false);
  const perform = async (work: () => Promise<unknown> | undefined) => {
    setWorking(true);
    try {
      await work();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setWorking(false);
    }
  };
  if (!status) return <p>{t("Loading update status…")}</p>;
  const labels = {
    idle: t("Not checked yet"),
    checking: t("Checking for updates…"),
    current: t("You’re up to date"),
    available: t("Version {0} is available", [status.version]),
    downloading: t("Downloading {0}%", [Math.floor(status.percent || 0)]),
    downloaded: t("Version {0} is ready to install", [status.version]),
    error: t("Update failed. You can retry."),
  };
  return (
    <section className="update-settings">
      <h3>{t("Updates")}</h3>
      <p>{t("Current version: Chaek {0}", [status.currentVersion])}</p>
      <div className="setting-row">
        <span>{t("Check for updates automatically")}</span>
        <Switch
          label={t("Check for updates automatically")}
          checked={settings.updates?.autoCheck !== false}
          onChange={(autoCheck) =>
            onChange({ updates: { ...settings.updates, autoCheck } })
          }
        />
      </div>
      {status.mode === "automatic" ? (
        <div className="setting-row">
          <span>{t("Download updates automatically")}</span>
          <Switch
            label={t("Download updates automatically")}
            checked={settings.updates?.autoDownload !== false}
            onChange={(autoDownload) =>
              onChange({ updates: { ...settings.updates, autoDownload } })
            }
          />
        </div>
      ) : null}
      <p className="help">
        {t(
          "Checks for stable releases after startup and every 6 hours. Reading progress is saved before installation. You choose when to restart.",
        )}
      </p>
      {status.mode === "migration" ? (
        <p className="help">
          {t(
            "This is the portable edition. Updating migrates to the installed edition with automatic updates. Your settings and library are kept.",
          )}
        </p>
      ) : null}
      {status.mode === "manual" ? (
        <p className="help">
          {t(
            "This Mac build uses a local signature and supports update checks only. Automatic installation requires a Developer ID signed build. Download updates from the releases page.",
          )}
        </p>
      ) : null}
      {status.mode === "development" ? (
        <p className="help">
          {t("Development mode checks versions only. Use the packaged app to install updates.")}
        </p>
      ) : null}
      <p role="status">{labels[status.phase]}</p>
      {status.phase === "downloading" ? (
        <progress
          aria-label={t("Update download progress")}
          max={100}
          value={status.percent || 0}
        />
      ) : null}
      {status.error ? (
        <p role="alert" className="update-error">
          {tm(status.error)}
        </p>
      ) : null}
      <div className="dialog-actions">
        <button
          disabled={
            working ||
            ["checking", "downloading", "downloaded"].includes(status.phase)
          }
          onClick={() => perform(() => window.reader?.checkUpdates())}
        >
          {t("Check for updates")}
        </button>
        {["available", "error"].includes(status.phase) &&
        status.version &&
        ["automatic", "migration"].includes(status.mode) ? (
          <button
            className="primary"
            disabled={working}
            onClick={() => perform(() => window.reader?.downloadUpdate())}
          >
            {t("Download update")}
          </button>
        ) : null}
        {status.phase === "downloaded" ? (
          <button
            className="primary"
            disabled={working}
            onClick={() => perform(() => window.reader?.installUpdate())}
          >
            {t("Save and restart to install")}
          </button>
        ) : null}
        <button onClick={() => perform(() => window.reader?.updatePage())}>
          {t("Release notes")}
        </button>
      </div>
    </section>
  );
}
