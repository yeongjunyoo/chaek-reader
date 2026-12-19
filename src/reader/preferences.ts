import type { ReadSettings } from "../types";

// Replace the old font stacks once, then retain deliberate choices.
export function migrateReadingPreferences(
  defaults: ReadSettings,
  saved?: Partial<ReadSettings>,
): ReadSettings {
  const settings = { ...defaults, ...saved };
  if ((saved?.fontPresetVersion ?? 0) < 1) {
    settings.font = defaults.font;
    settings.fontPresetVersion = 1;
  }
  return settings;
}

export function resolveReadingPreferences(
  defaults: ReadSettings,
  global?: Partial<ReadSettings>,
  book?: Partial<ReadSettings>,
): ReadSettings {
  const settings = migrateReadingPreferences(defaults, global);
  if (book && (book.fontPresetVersion ?? 0) < 1) {
    return { ...settings, ...book, font: defaults.font, fontPresetVersion: 1 };
  }
  return { ...settings, ...book };
}
