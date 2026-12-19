import { t, tm } from "../i18n";
import { useCallback, useEffect, useState } from "react";
import { Download, Check, Trash2, X, LoaderCircle } from "lucide-react";
import type { ModelInfo, ModelProgress } from "../types";
export function ModelManager({
  onError,
  onUse,
}: {
  onError: (text: string) => void;
  onUse: (model: ModelInfo) => void;
}) {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [progress, setProgress] = useState<Record<string, ModelProgress>>({});
  const refresh = useCallback(
    () =>
      window.reader
        ?.models()
        .then(setModels)
        .catch((e) => onError(String(e))),
    [onError],
  );
  useEffect(() => {
    refresh();
    return window.reader?.onModelProgress((p) => {
      setProgress((old) => ({ ...old, [p.id]: p }));
      if (["installed", "removed", "error", "cancelled"].includes(p.phase))
        refresh();
    });
  }, [refresh]);
  const install = async (model: ModelInfo) => {
    try {
      await window.reader?.installModel(model.id);
      await refresh();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <section className="model-manager" aria-label={t("Offline Korean and English model")}>
      <h3>{t("Offline Korean & English model")}</h3>
      <p className="help">
        {t(
          "Read aloud offline after downloading. No Python or program paths are needed. Models stay on this computer and synthesis does not send book text to the cloud.",
        )}
      </p>
      {models.map((m) => {
        const p = progress[m.id] || m.progress,
          busy = p?.phase === "downloading" || p?.phase === "extracting";
        return (
          <article className="model-card" key={m.id}>
            <div>
              <strong>{t(m.name)}</strong>
              <span>
                {t("{0} MiB download · {1}", [
                  Math.round(m.size / 1048576),
                  t(m.license),
                ])}
              </span>
              <p>{t(m.description)}</p>
            </div>
            <div className="model-actions">
              {busy ? (
                <>
                  <button
                    onClick={() => window.reader?.cancelModel(m.id)}
                    aria-label={t("Cancel download of {0}", [t(m.name)])}
                  >
                    <X size={14} />
                    {t("Cancel")}
                  </button>
                  <small>
                    <LoaderCircle size={12} className="spin" />
                    {p.phase === "extracting"
                      ? t("Verified. Extracting…")
                      : `${Math.round(((p.received || 0) / Math.max(1, p.total || m.size)) * 100)}%`}
                  </small>
                </>
              ) : m.installed ? (
                <>
                  <button className="model-use" onClick={() => onUse(m)}>
                    <Check size={14} />
                    {t("Use")}
                  </button>
                  <button
                    onClick={() =>
                      window.reader
                        ?.removeModel(m.id)
                        .then(() => refresh())
                        .catch((e) => onError(String(e)))
                    }
                    aria-label={t("Remove model {0}", [t(m.name)])}
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              ) : (
                <button onClick={() => install(m)}>
                  <Download size={14} />
                  {m.license.startsWith("OpenRAIL") ? t("Accept license & download") : t("Download")}
                </button>
              )}
            </div>
            {busy ? (
              <progress
                max={p.total || m.size}
                value={p.received || 0}
                aria-label={t("Download progress for {0}", [t(m.name)])}
              />
            ) : null}
            {p?.phase === "error" ? (
              <p className="model-error" role="status">
                {t("{0}. You can download it again.", [tm(p.error || "")])}
              </p>
            ) : null}
            <div className="model-links">
              <button
                onClick={() => window.reader?.openModelPage(m.id, "source")}
              >
                {t("Model source")}
              </button>
              <button
                onClick={() => window.reader?.openModelPage(m.id, "license")}
              >
                {t("License and model card")}
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
