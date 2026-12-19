import { t } from "../i18n";
import { useEffect, useState } from "react";
import {
  FolderOpen,
  Cloud,
  Volume2,
  Captions,
  Monitor,
  Check,
  Download,
} from "lucide-react";
import type {
  AppSettings,
  SubtitleSettings,
  Voice,
  VoiceSettings,
} from "../types";
import { subtitleDefaults, voiceDefaults } from "../defaults";
import { Dialog, Range, Switch } from "./Primitives";
import { ModelManager } from "./ModelManager";
import { FormatSettings } from "./FormatSettings";
import { MacSync } from "./MacSync";
import { Updates } from "./Updates";
import { Sources } from "./Sources";
import type { LibraryData } from "../types";
export function Settings({
  initialTab = "voice",
  settings,
  root,
  voices,
  onChange,
  onChoose,
  onClose,
  onPreview,
  previewing,
  onShowOverlay,
  onError,
  data,
  onData,
}: {
  initialTab?: string;
  settings: AppSettings;
  root: string;
  voices: Voice[];
  onChange: (patch: Partial<AppSettings>) => void;
  onChoose: () => void;
  onClose: () => void;
  onPreview: () => void;
  previewing: boolean;
  onShowOverlay: () => void;
  onError: (message: string) => void;
  data: LibraryData | null;
  onData: (data: LibraryData) => void;
}) {
  const [tab, setTab] = useState(initialTab);
  const voice = { ...voiceDefaults, ...settings.voice };
  const subtitle = { ...subtitleDefaults, ...settings.subtitles };
  const updateVoice = (patch: Partial<VoiceSettings>) =>
    onChange({ voice: { ...voice, ...patch } });
  const updateSubtitle = (patch: Partial<SubtitleSettings>) =>
    onChange({ subtitles: { ...subtitle, ...patch } });
  const [models, setModels] = useState<import("../types").ModelInfo[]>([]);
  const selectedModel = models.find((m) => m.id === voice.modelId);
  const engineVoices =
    voice.engine === "neural" && selectedModel
      ? selectedModel.voices.map(([id, name]) => ({
          id: String(id),
          name,
          lang: voice.language,
        }))
      : voices.filter(
          (v) =>
            v.engine === voice.engine &&
            v.lang.startsWith(voice.language) &&
            (v.engine !== "neural" || v.modelId === voice.modelId),
        );
  useEffect(() => {
    const refresh = () =>
      window.reader
        ?.models()
        .then(setModels)
        .catch(() => {});
    refresh();
    return window.reader?.onModelProgress((p) => {
      if (p.phase === "installed" || p.phase === "removed") refresh();
    });
  }, []);
  return (
    <Dialog title={t("Settings")} onClose={onClose} wide>
      <div className="settings-tabs">
        {[
          ["library", t("Library"), FolderOpen],
          ["mac", t("Mac Sync"), Cloud],
          ["formats", t("Formats"), FolderOpen],
          ["voice", t("Narration"), Volume2],
          ["subtitles", t("Desktop Subtitles"), Captions],
          ["updates", t("Updates"), Download],
        ].map(([id, text, Icon]) => (
          <button
            key={String(id)}
            className={tab === id ? "selected" : ""}
            onClick={() => setTab(String(id))}
          >
            {typeof Icon !== "string" ? <Icon size={18} /> : null}
            {String(text)}
          </button>
        ))}
      </div>
      <div className="settings-content">
        {tab === "updates" ? (
          <Updates settings={settings} onChange={onChange} onError={onError} />
        ) : null}
        {tab === "mac" ? (
          <MacSync onError={onError} onMode={(mac) => onChange({ mac })} />
        ) : null}
        {tab === "library" ? (
          <>
            <Sources data={data} onData={onData} onError={onError} />
            <p className="help">
              {t(
                "Choose a local folder synced by iCloud Drive, OneDrive, Dropbox, Google Drive, Nutstore, Syncthing or a similar client. On Mac and Windows, select local copies of the same library. No cloud sign-in is needed in Chaek. Sync both books and reader-state; keep JSON folders available offline.",
              )}
            </p>
            <div className="notice">
              <Check size={17} />
              <p>
                {t(
                  "Your cloud client uploads files after they are saved. On Mac, enable Apple Books background sync and position updates in Mac Sync.",
                )}
              </p>
            </div>
            <h3>{t("Downloads and local storage")}</h3>
            <label className="setting-row">
              <span>{t("Remove inactive downloads")}</span>
              <select
                aria-label={t("Remove inactive downloads")}
                value={settings.storage?.retentionDays ?? 7}
                onChange={(e) =>
                  onChange({
                    storage: { retentionDays: Number(e.target.value) },
                  })
                }
              >
                <option value="0">{t("Manually only")}</option>
                {[1, 7, 14, 30, 90].map((n) => (
                  <option value={n} key={n}>
                    {t("After {0} days unread", [n])}
                  </option>
                ))}
              </select>
            </label>
            <p className="help">
              {t(
                "Browsing reads only the catalog and small covers. Book content is read when opened. Use “Download and keep offline” in the book menu. Automatic cleanup runs only while the app is open and skips books being read, pinned offline or not yet synced.",
              )}
            </p>
            <button
              className="storage-clean"
              onClick={() =>
                window.reader
                  ?.sweep()
                  .then((r) =>
                    onError(
                      t("Removed {0} downloads; kept {1} due to cloud status or offline settings", [
                        r.released,
                        r.skipped,
                      ]),
                    ),
                  )
                  .catch((e) => onError(String(e)))
              }
            >
              {t("Clean up inactive downloads now")}
            </button>
            <p className="help">
              {t(
                "Windows uses Cloud Files; Mac iCloud Drive uses the system download-removal API. For other providers, remove downloads in the cloud client. Only uploaded content without conflicts is removed. Chaek protects items kept offline. Cloud books, catalog, covers, progress and annotations are retained.",
              )}
            </p>
            <h3>{t("Keyboard shortcuts")}</h3>
            <dl className="shortcuts">
              <dt>{t("Previous / next page")}</dt>
              <dd>← / →</dd>
              <dt>{t("Play / pause narration")}</dt>
              <dd>Space</dd>
              <dt>{t("Global play / pause")}</dt>
              <dd>Ctrl / ⌘ + Shift + Space</dd>
              <dt>{t("Show / hide subtitles")}</dt>
              <dd>Ctrl / ⌘ + Shift + D</dd>
              <dt>{t("Lock / unlock subtitles")}</dt>
              <dd>Ctrl / ⌘ + Shift + L</dd>
              <dt>{t("Back to library / close panel")}</dt>
              <dd>Esc</dd>
            </dl>
          </>
        ) : tab === "formats" ? (
          <FormatSettings
            settings={settings}
            onChange={onChange}
            onError={onError}
          />
        ) : tab === "voice" ? (
          <>
            <h3>{t("Narration")}</h3>
            <label className="setting-row">
              <span>{t("Language")}</span>
              <select
                aria-label={t("Narration language")}
                value={voice.language}
                onChange={(e) => {
                  const language = e.target.value as VoiceSettings["language"];
                  const first = voices.find(
                    (v) => v.engine === voice.engine && v.lang.startsWith(language),
                  );
                  updateVoice({
                    language,
                    voice:
                      voice.engine === "neural"
                        ? String(selectedModel?.defaultVoice ?? 0)
                        : first?.id || "",
                  });
                }}
              >
                <option value="ko">한국어</option>
                <option value="en">English</option>
              </select>
            </label>
            <div className="engine-tabs">
              {[
                ["edge", t("Online")],
                ["neural", t("Local neural")],
                ["native", t("System")],
              ].map(([id, label]) => (
                <button
                  className={voice.engine === id ? "selected" : ""}
                  key={id}
                  onClick={() => {
                    const first = voices.find(
                      (v) => v.engine === id && v.lang.startsWith(voice.language),
                    );
                    updateVoice({
                      engine: id as VoiceSettings["engine"],
                      voice:
                        id === "neural"
                          ? String(selectedModel?.defaultVoice ?? 0)
                          : first?.id || "",
                    });
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="help">
              {voice.engine === "native"
                ? t("Use an installed system voice offline. Voice availability depends on this computer.")
                : voice.engine === "neural"
                  ? t("Generate Korean or English narration on this computer. No text is uploaded. The first sentence takes longer while the model loads.")
                  : t("Use Microsoft neural voices online. Narration text is sent to Microsoft and requires a network connection.")}
            </p>
            <label className="setting-row">
              <span>{t("Voice")}</span>
              <select
                aria-label={t("Narration voice")}
                value={voice.voice}
                onChange={(e) => updateVoice({ voice: e.target.value })}
              >
                <option value="">
                  {engineVoices.length ? t("Choose a voice") : t("No voices found for this language")}
                </option>
                {engineVoices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {t(v.name)}
                  </option>
                ))}
              </select>
            </label>
            {voice.engine === "neural" ? (
              <>
                <label className="setting-row">
                  <span>{t("Synthesis quality")}</span>
                  <select
                    aria-label={t("Synthesis quality")}
                    value={voice.quality}
                    onChange={(e) => updateVoice({ quality: e.target.value as VoiceSettings["quality"] })}
                  >
                    <option value="fast">{t("Fast")}</option>
                    <option value="balanced">{t("Balanced")}</option>
                    <option value="high">{t("High")}</option>
                  </select>
                </label>
                <label className="setting-row">
                  <span>{t("CPU threads")}</span>
                  <select
                    aria-label={t("Local speech performance")}
                    value={voice.threads}
                    onChange={(e) => updateVoice({ threads: Number(e.target.value) })}
                  >
                    <option value="1">1</option>
                    <option value="2">2</option>
                    <option value="4">4</option>
                  </select>
                </label>
              </>
            ) : null}
            <Range
              label={t("Speed")}
              min={0.5}
              max={2}
              step={0.05}
              value={voice.rate}
              suffix="×"
              onChange={(rate) => updateVoice({ rate })}
            />
            {voice.engine === "edge" ? (
              <Range
                label={t("Pitch")}
                min={-50}
                max={50}
                step={1}
                value={voice.pitch}
                suffix=" Hz"
                onChange={(pitch) => updateVoice({ pitch })}
              />
            ) : null}
            <Range
              label={t("Volume")}
              min={0}
              max={100}
              value={Math.round(voice.volume * 100)}
              suffix="%"
              onChange={(volume) => updateVoice({ volume: volume / 100 })}
            />
            <label className="setting-row">
              <span>{t("Sleep timer")}</span>
              <select
                aria-label={t("Sleep timer")}
                value={voice.sleep}
                onChange={(e) => updateVoice({ sleep: Number(e.target.value) })}
              >
                {[0, 5, 10, 15, 30, 45, 60, 90].map((n) => (
                  <option key={n} value={n}>
                    {n ? t("Stop after {0} minutes", [n]) : t("Off")}
                  </option>
                ))}
              </select>
            </label>
            <div className="setting-row">
              <span>{t("Follow narration in the reader")}</span>
              <Switch
                label={t("Follow narration in the reader")}
                checked={voice.follow}
                onChange={(follow) => updateVoice({ follow })}
              />
            </div>
            <button
              className="primary preview-button"
              onClick={onPreview}
              disabled={
                !voice.voice ||
                (voice.engine === "neural" && !selectedModel?.installed)
              }
            >
              <Volume2 size={16} />
              {previewing ? t("Stop preview") : t("Preview voice")}
            </button>
            <p className="help">
              {t("Online and system voices can follow word timings when available. Local narration follows complete sentences and prefetches the next one.")}
            </p>
            <ModelManager
              onError={onError}
              onUse={(m) => updateVoice({ engine: "neural", modelId: m.id, voice: String(m.defaultVoice) })}
            />
          </>
        ) : tab === "subtitles" ? (
          <>
            <h3>{t("Desktop Subtitles")}</h3>
            <div
              className="subtitle-preview"
              style={{
                background: `rgba(30,28,26,${Math.max(0.5, subtitle.background)})`,
                color: subtitle.color,
                fontFamily: subtitle.font,
              }}
            >
              <span>{t("Make room for reading.")}</span>
              <strong style={{ color: subtitle.activeColor }}>
                {t("Look up and keep listening.")}
              </strong>
            </div>
            <Range
              label={t("Font size")}
              min={16}
              max={64}
              value={subtitle.size}
              suffix=" px"
              onChange={(size) => updateSubtitle({ size })}
            />
            <Range
              label={t("Background opacity")}
              min={0}
              max={90}
              value={Math.round(subtitle.background * 100)}
              suffix="%"
              onChange={(background) =>
                updateSubtitle({ background: background / 100 })
              }
            />
            <Range
              label={t("Text outline")}
              min={0}
              max={4}
              step={0.5}
              value={subtitle.outline}
              suffix=" px"
              onChange={(outline) => updateSubtitle({ outline })}
            />
            <label className="setting-row">
              <span>{t("Subtitle lines")}</span>
              <select
                aria-label={t("Subtitle lines")}
                value={subtitle.lines}
                onChange={(e) =>
                  updateSubtitle({ lines: Number(e.target.value) })
                }
              >
                {[1, 2, 3, 4].map((n) => (
                  <option value={n} key={n}>
                    {t("{0} lines", [n])}
                  </option>
                ))}
              </select>
            </label>
            <label className="setting-row">
              <span>{t("Font")}</span>
              <select
                aria-label={t("Subtitle font")}
                value={subtitle.font}
                onChange={(e) => updateSubtitle({ font: e.target.value })}
              >
                <option value="sans-serif">{t("System sans-serif")}</option>
                <option value="monospace">{t("Monospace")}</option>
              </select>
            </label>
            <label className="setting-row">
              <span>{t("Alignment")}</span>
              <select
                aria-label={t("Subtitle alignment")}
                value={subtitle.align}
                onChange={(e) =>
                  updateSubtitle({
                    align: e.target.value as SubtitleSettings["align"],
                  })
                }
              >
                <option value="center">{t("Center")}</option>
                <option value="left">{t("Left")}</option>
              </select>
            </label>
            <div className="setting-row">
              <span>{t("Text / active word color")}</span>
              <div className="colors">
                <input
                  type="color"
                  aria-label={t("Subtitle text color")}
                  value={subtitle.color}
                  onChange={(e) => updateSubtitle({ color: e.target.value })}
                />
                <input
                  type="color"
                  aria-label={t("Subtitle highlight color")}
                  value={subtitle.activeColor}
                  onChange={(e) =>
                    updateSubtitle({ activeColor: e.target.value })
                  }
                />
              </div>
            </div>
            <button className="primary preview-button" onClick={onShowOverlay}>
              <Monitor size={16} />
              {t("Show desktop subtitles")}
            </button>
            <p className="help">
              {t(
                "Drag subtitles to move them and drag the window edge to resize. Locking passes mouse clicks through; press Ctrl / ⌘ + Shift + L to unlock. Subtitles stay on top. These settings affect subtitles only.",
              )}
            </p>
          </>
        ) : null}
      </div>
    </Dialog>
  );
}
