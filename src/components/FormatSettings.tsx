import { t } from "../i18n";
import { useEffect, useState } from "react";
import type { AppSettings } from "../types";
export function FormatSettings({
  settings,
  onChange,
  onError,
}: {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  onError: (text: string) => void;
}) {
  const [info, setInfo] = useState<{
    builtin: string[];
    calibre: string[];
    converter: string | null;
  } | null>(null);
  useEffect(() => {
    let active = true;
    window.reader
      ?.formats()
      .then((v) => {
        if (active) setInfo(v);
      })
      .catch((e) => onError(e.message));
    return () => {
      active = false;
    };
  }, [settings.formats?.calibrePath]);
  const update = (patch: NonNullable<AppSettings["formats"]>) =>
    onChange({ formats: { ...settings.formats, ...patch } });
  return (
    <>
      <h3>{t("Built-in formats")}</h3>
      <p className="format-list">
        {info?.builtin.map((f) => f.toUpperCase()).join(" · ")}
      </p>
      <p className="help">
        {t(
          "Books are converted for reading when opened; original files stay in your cloud folder. TXT supports automatic UTF-8, UTF-16 and GB18030 detection. Comic pages use natural sorting. Scanned PDFs and image-only comics cannot be read aloud.",
        )}
      </p>
      <label className="setting-row">
        <span>{t("Text encoding")}</span>
        <select
          aria-label={t("Text encoding")}
          value={settings.formats?.textEncoding || "auto"}
          onChange={(e) => update({ textEncoding: e.target.value })}
        >
          {[
            ["auto", t("Auto-detect")],
            ["utf-8", "UTF-8"],
            ["utf-16le", "UTF-16 LE"],
            ["gb18030", "GB18030 / GBK"],
            ["big5", "Big5"],
            ["shift_jis", "Shift JIS"],
          ].map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <h3>{t("Open with Calibre")}</h3>
      <p className="format-list">
        {info?.calibre.map((f) => f.toUpperCase()).join(" · ")}
      </p>
      <div className="notice">
        <p>
          {info?.converter
            ? t("Converter detected: ") + info.converter
            : t(
                "Calibre was not found. Install it for automatic detection, or select ebook-convert manually.",
              )}
        </p>
      </div>
      <div className="format-actions">
        <button
          onClick={() =>
            window.reader
              ?.pickConverter()
              .then((p) => {
                if (p) update({ calibrePath: p });
              })
              .catch((e) => onError(e.message))
          }
        >
          {t("Choose ebook-convert…")}
        </button>
        <button
          onClick={() =>
            window.reader?.downloadConverter().catch((e) => onError(e.message))
          }
        >
          {t("Download Calibre")}
        </button>
        {settings.formats?.calibrePath ? (
          <button onClick={() => update({ calibrePath: "" })}>
            {t("Detect automatically")}
          </button>
        ) : null}
      </div>
      <p className="help">
        {t(
          "Install Calibre separately. Conversion happens on first open and may change the layout. DRM-protected books cannot be opened. DJVU needs a text layer. Remote HTML/Markdown images are not fetched; keep local images alongside the document in your cloud folder.",
        )}
      </p>
    </>
  );
}
