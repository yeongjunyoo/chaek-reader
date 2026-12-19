const { test } = require("node:test");
const assert = require("node:assert/strict");
const { migrateVoicePreferences } = require("../src/speech/voicePreferences.ts");
const { resolveReadingPreferences } = require("../src/reader/preferences.ts");
const { readingDefaults, voiceDefaults, fontFamilies } = require("../src/defaults.ts");
const { Speech } = require("../desktop/speech.cjs");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

test("fresh Korean defaults and old preferences migrate once", () => {
  assert.deepEqual(migrateVoicePreferences(voiceDefaults), voiceDefaults);
  const voice = migrateVoicePreferences(voiceDefaults, {
    engine: "neural",
    voice: "48",
    modelId: "removed-legacy-model",
    rate: 1.4,
    volume: 0.4,
  });
  assert.equal(voice.engine, "edge");
  assert.equal(voice.language, "ko");
  assert.equal(voice.voice, "ko-KR-SunHiNeural");
  assert.equal(voice.modelId, "supertonic-3");
  assert.equal(voice.rate, 1.4);
  assert.equal(voice.volume, 0.4);
  assert.equal(voice.presetVersion, 3);
  const chosen = { ...voice, engine: "neural", voice: "4" };
  assert.deepEqual(migrateVoicePreferences(voiceDefaults, chosen), chosen);
});

test("English preference and deliberate local choices survive migration", () => {
  const voice = migrateVoicePreferences(voiceDefaults, {
    engine: "edge",
    voice: "en-GB-SoniaNeural",
  });
  assert.equal(voice.language, "en");
  assert.equal(voice.voice, "en-US-AriaNeural");
  const local = { ...voiceDefaults, presetVersion: 3, engine: "neural", language: "en", voice: "2" };
  assert.deepEqual(migrateVoicePreferences(voiceDefaults, local), local);
});

test("legacy reader fonts migrate to Korean defaults once", () => {
  const migrated = resolveReadingPreferences(readingDefaults, { font: "serif" });
  assert.equal(migrated.font, "apple");
  assert.equal(migrated.fontPresetVersion, 1);
  assert.match(fontFamilies[migrated.font], /Apple SD Gothic Neo/);
  assert.match(fontFamilies.sans, /Noto Sans KR Variable/);
  assert.match(fontFamilies.serif, /Noto Serif KR Variable/);
  const serif = { ...migrated, font: "serif" };
  assert.deepEqual(resolveReadingPreferences(readingDefaults, serif), serif);
  const globalSerif = { font: "serif", fontPresetVersion: 1 };
  assert.equal(resolveReadingPreferences(readingDefaults, globalSerif).font, "serif");
  assert.equal(resolveReadingPreferences(readingDefaults, globalSerif, { font: "serif" }).font, "apple");
  assert.equal(resolveReadingPreferences(readingDefaults, globalSerif, { font: "serif", fontPresetVersion: 1 }).font, "serif");
});

test("migration uses actual native voice language and English-only legacy models", () => {
  const native = migrateVoicePreferences(voiceDefaults, { engine: "native", voice: "Samantha" }, [
    { id: "Samantha", name: "Samantha", lang: "en-US", engine: "native" },
  ]);
  assert.equal(native.language, "en");
  for (const modelId of ["kitten-mini-en", "pocket-en"]) {
    assert.equal(migrateVoicePreferences(voiceDefaults, { engine: "neural", voice: "0", modelId }).language, "en");
  }
});

test("speech cache keys separate Korean and English synthesis", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "chaek-speech-key-"));
  const speech = new Speech(dir, "unused");
  const calls = [];
  speech.render = async (hash, request) => {
    calls.push({ hash, language: request.language });
    return { file: path.join(dir, `${hash}.wav`), cues: [], timing: "sentence" };
  };
  t.after(async () => {
    speech.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const request = { ...voiceDefaults, text: "Same text", modelId: "supertonic-3" };
  await speech.generate({ ...request, engine: "neural", language: "ko" });
  await speech.generate({ ...request, engine: "neural", language: "en" });
  assert.equal(calls.length, 2);
  assert.notEqual(calls[0].hash, calls[1].hash);
  assert.deepEqual(calls.map((c) => c.language), ["ko", "en"]);
});
