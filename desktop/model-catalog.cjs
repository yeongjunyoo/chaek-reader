const MODELS = [
  {
    id: "supertonic-3",
    name: "Supertonic 3 · Korean and English",
    description:
      "Local Korean and English narration with ten preset voices. Runs on CPU without a GPU. Speech is generated on this computer and is AI-generated. The upstream project is archived; this is a pinned model asset maintained through sherpa-onnx.",
    size: 128774318,
    archive: "sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2",
    folder: "sherpa-onnx-supertonic-3-tts-int8-2026-05-11",
    sha256: "82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427",
    kind: "supertonic",
    languages: ["ko", "en"],
    license: "OpenRAIL-M · Use restrictions",
    licenseUrl: "https://huggingface.co/supertone-oss-archive/supertonic-3/blob/main/LICENSE",
    source: "https://github.com/supertone-oss-archive/supertonic",
    qualitySteps: { fast: 4, balanced: 8, high: 16 },
    defaultVoice: 0,
    voices: Array.from({ length: 10 }, (_, id) => [
      id,
      `Preset ${id + 1}`,
      "ko/en",
    ]),
    requiredFiles: [
      "duration_predictor.int8.onnx",
      "text_encoder.int8.onnx",
      "vector_estimator.int8.onnx",
      "vocoder.int8.onnx",
      "tts.json",
      "unicode_indexer.bin",
      "voice.bin",
      "LICENSE",
      "README.md",
    ],
  },
].map((model) => ({
  ...model,
  url:
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/" +
    model.archive,
  archiveSize: model.size,
}));
module.exports = { MODELS };
