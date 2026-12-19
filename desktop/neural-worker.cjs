const path = require("node:path");
const sherpa = require("sherpa-onnx-node");
let tts, key;
const port = process.parentPort;
const reply = (value) => (port ? port.postMessage(value) : process.send(value));
if (!port) process.on("disconnect", () => process.exit(0));
const onMessage = (handler) =>
  port
    ? port.on("message", ({ data }) => handler(data))
    : process.on("message", handler);
onMessage(({ id, model, dir, text, voice, language, rate, threads, quality, file }) => {
  try {
    const nextKey = dir + ":" + threads;
    if (key !== nextKey) {
      const modelPath = (name) => path.join(dir, name);
      tts = new sherpa.OfflineTts({
        model: {
          supertonic: {
            durationPredictor: modelPath("duration_predictor.int8.onnx"),
            textEncoder: modelPath("text_encoder.int8.onnx"),
            vectorEstimator: modelPath("vector_estimator.int8.onnx"),
            vocoder: modelPath("vocoder.int8.onnx"),
            ttsJson: modelPath("tts.json"),
            unicodeIndexer: modelPath("unicode_indexer.bin"),
            voiceStyle: modelPath("voice.bin"),
          },
          debug: false,
          numThreads: threads,
          provider: "cpu",
        },
      });
      key = nextKey;
    }
    const started = Date.now();
    const generationConfig = new sherpa.GenerationConfig({
      sid: Number(voice),
      numSteps: model.qualitySteps[quality] ?? model.qualitySteps.balanced,
      speed: rate,
      extra: { lang: language },
    });
    const audio = tts.generate({ text, generationConfig });
    if (
      !audio.samples?.length ||
      !Number.isFinite(audio.sampleRate) ||
      audio.sampleRate <= 0
    )
      throw Error("The model generated no valid audio. Try a different voice or text language.");
    sherpa.writeWave(file, {
      samples: audio.samples,
      sampleRate: audio.sampleRate,
    });
    reply({
      id,
      result: {
        cues: [],
        timing: "sentence",
        pitchSupported: false,
        playbackRate: 1,
        elapsedMs: Date.now() - started,
      },
    });
  } catch (e) {
    reply({ id, error: e.message || String(e) });
  }
});
reply({ ready: true });
