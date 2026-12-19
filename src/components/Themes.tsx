import { t } from "../i18n";
import type { ReadSettings } from "../types";
import { themes } from "../defaults";
import { Check, Minus, Plus } from "lucide-react";
import { Range, Switch, IconButton } from "./Primitives";
export function Themes({
  settings: s,
  onChange,
}: {
  settings: ReadSettings;
  onChange: (s: ReadSettings) => void;
}) {
  const update = (patch: Partial<ReadSettings>) => onChange({ ...s, ...patch });
  return (
    <div className="theme-popover" role="dialog" aria-label={t("Themes and settings")}>
      <div className="text-size">
        <IconButton
          label={t("Decrease font size")}
          disabled={s.size <= 14}
          onClick={() => update({ size: Math.max(14, s.size - 1) })}
        >
          <span style={{ fontSize: 15 }}>A</span>
        </IconButton>
        <input
          aria-label={t("Reading font size")}
          type="range"
          min={14}
          max={38}
          value={s.size}
          onChange={(e) => update({ size: Number(e.target.value) })}
        />
        <IconButton
          label={t("Increase font size")}
          disabled={s.size >= 38}
          onClick={() => update({ size: Math.min(38, s.size + 1) })}
        >
          <span style={{ fontSize: 24 }}>A</span>
        </IconButton>
      </div>
      <div className="theme-grid">
        {Object.entries(themes).map(([id, theme]) => (
          <button
            aria-label={t("{0} theme", [t(theme.name)])}
            aria-pressed={s.theme === id}
            key={id}
            className={s.theme === id ? "selected" : ""}
            onClick={() => update({ theme: id as ReadSettings["theme"] })}
          >
            <span style={{ background: theme.bg, color: theme.fg }}>
              {s.theme === id ? <Check /> : "Aa"}
            </span>
            <small>{t(theme.name)}</small>
          </button>
        ))}
      </div>
      <label className="setting-row">
        <span>{t("Page transition")}</span>
        <select
          aria-label={t("Page transition")}
          value={s.pageTurn}
          disabled={s.scroll}
          onChange={(e) =>
            update({ pageTurn: e.target.value as ReadSettings["pageTurn"] })
          }
        >
          <option value="curl">{t("Page curl")}</option>
          <option value="slide">{t("Slide")}</option>
          <option value="fade">{t("Fade")}</option>
          <option value="none">{t("None")}</option>
        </select>
      </label>
      <Range
        label={t("Transition duration")}
        min={250}
        max={1000}
        step={50}
        value={s.turnDuration}
        suffix=" ms"
        disabled={s.scroll || s.pageTurn === "none"}
        onChange={(turnDuration) => update({ turnDuration })}
      />
      {s.scroll ? (
        <p className="help">{t("Page animations are disabled while scrolling vertically.")}</p>
      ) : null}
      <label className="setting-row">
        <span>{t("Font")}</span>
        <select
          value={s.font}
          aria-label={t("Reading font")}
          onChange={(e) => update({ font: e.target.value })}
        >
          <option value="apple">Apple SD Gothic Neo</option>
          <option value="sans">Noto Sans Korean</option>
          <option value="serif">Noto Serif Korean</option>
          <option value="original">{t("Book default")}</option>
        </select>
      </label>
      <Range
        label={t("Line spacing")}
        min={1.2}
        max={2.6}
        step={0.1}
        value={s.lineHeight}
        onChange={(lineHeight) => update({ lineHeight })}
      />
      <Range
        label={t("Letter spacing")}
        min={0}
        max={4}
        step={0.2}
        value={s.letterSpacing}
        onChange={(letterSpacing) => update({ letterSpacing })}
      />
      <Range
        label={t("Paragraph spacing")}
        min={0}
        max={2}
        step={0.1}
        value={s.paragraphSpacing}
        onChange={(paragraphSpacing) => update({ paragraphSpacing })}
      />
      <Range
        label={t("Page brightness")}
        min={0.4}
        max={1}
        step={0.05}
        value={s.brightness}
        onChange={(brightness) => update({ brightness })}
      />
      <div className="setting-row">
        <span>{t("Allow two-page spreads")}</span>
        <Switch
          label={t("Allow two-page spreads")}
          checked={s.spread}
          onChange={(spread) => update({ spread })}
        />
      </div>
      <div className="setting-row">
        <span>{t("Vertical scrolling")}</span>
        <Switch
          label={t("Vertical scrolling")}
          checked={s.scroll}
          onChange={(scroll) => update({ scroll })}
        />
      </div>
      <label className="setting-row">
        <span>{t("Text alignment")}</span>
        <select
          aria-label={t("Reading text alignment")}
          value={s.alignment}
          onChange={(e) =>
            update({ alignment: e.target.value as ReadSettings["alignment"] })
          }
        >
          <option value="justify">{t("Justified")}</option>
          <option value="left">{t("Left")}</option>
        </select>
      </label>
    </div>
  );
}
