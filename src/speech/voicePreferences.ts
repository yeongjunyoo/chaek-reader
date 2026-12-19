import type { Voice, VoiceSettings } from "../types";

// Apply the preferred engine once per upgrade, then retain deliberate choices.
export function migrateVoicePreferences(
  defaults: VoiceSettings,
  saved?: Partial<VoiceSettings>,
  available: Voice[] = [],
): VoiceSettings {
  const voice = { ...defaults, ...saved };
  if ((saved?.presetVersion ?? 0) < 3) {
    const previous = available.find(
      (v) => v.id === saved?.voice && v.engine === saved?.engine,
    );
    const language =
      saved?.language === "en" ||
      saved?.voice?.startsWith("en-") ||
      previous?.lang.startsWith("en") ||
      ["kitten-mini-en", "pocket-en"].includes(saved?.modelId || "")
        ? "en"
        : "ko";
    voice.engine = "edge";
    voice.language = language;
    voice.voice = language === "en" ? "en-US-AriaNeural" : "ko-KR-SunHiNeural";
    voice.modelId = defaults.modelId;
    voice.presetVersion = 3;
  }
  return voice;
}
