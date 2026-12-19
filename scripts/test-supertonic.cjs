const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const { Models } = require("../desktop/models.cjs");
const { MODELS } = require("../desktop/model-catalog.cjs");

async function main() {
  const archivePath = path.resolve(
    process.env.SUPERTONIC_ARCHIVE || ".qa/supertonic-3.tar.bz2",
  );
  const archive = await fs.readFile(archivePath);
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "chaek-supertonic-"));
  const server = http.createServer((_, response) => response.end(archive));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const models = new Models(path.join(base, "models"));
  const model = MODELS[0];
  const originalUrl = model.url;
  model.url = `http://127.0.0.1:${server.address().port}/model.tar.bz2`;
  try {
    await models.install(model.id);
    assert.equal((await models.list())[0].installed, true);
    for (const [language, text] of [
      ["ko", "책을 펼치면 새로운 이야기가 시작됩니다. 한국어 낭독을 확인합니다."],
      ["en", "Open a book and let the story come to you. This is an English narration test."],
    ]) {
      const file = path.join(base, `${language}.wav`);
      const started = performance.now();
      const result = await models.generate({
        modelId: model.id,
        voice: 0,
        language,
        text,
        rate: 1,
        threads: 2,
        quality: "fast",
        file,
      });
      const wav = await fs.readFile(file);
      assert.equal(wav.subarray(0, 4).toString(), "RIFF");
      assert.equal(wav.subarray(8, 12).toString(), "WAVE");
      assert.ok(wav.length > 10_000);
      console.log(JSON.stringify({
        language,
        bytes: wav.length,
        elapsedMs: Math.round(performance.now() - started),
        inferenceMs: result.elapsedMs,
      }));
    }
    console.log("SUPERTONIC_INTEGRATION_OK");
  } finally {
    model.url = originalUrl;
    models.close();
    server.close();
    await fs.rm(base, { recursive: true, force: true });
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
