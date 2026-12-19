const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { Models } = require("../desktop/models.cjs");
const { MODELS } = require("../desktop/model-catalog.cjs");
const digest = (data) => crypto.createHash("sha256").update(data).digest("hex");
async function fixture(run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "booksplus-model-test-"));
  const originalFetch = global.fetch;
  const archive = Buffer.from("download fixture");
  const model = {
    id: "test-download",
    url: "https://example.invalid/model",
    folder: "test-model",
    size: archive.length + 4,
    archiveSize: archive.length,
    sha256: digest(archive),
    extras: [
      { name: "voice.wav", url: "https://example.invalid/voice", size: 4, sha256: digest(Buffer.from("good")) },
    ],
  };
  MODELS.push(model);
  const models = new Models(dir);
  try {
    await run({ dir, models, model, archive });
  } finally {
    global.fetch = originalFetch;
    MODELS.splice(MODELS.indexOf(model), 1);
    models.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
}
test("a valid archive cannot install when its separate voice asset is corrupt", async () =>
  fixture(async ({ dir, models, model, archive }) => {
    const requested = [];
    global.fetch = async (url) => {
      requested.push(url);
      return new Response(url === model.url ? archive : Buffer.from("bad!"));
    };
    await assert.rejects(models.install(model.id), /SHA-256/);
    assert.deepEqual(requested, [model.url, model.extras[0].url]);
    assert.deepEqual(await fs.readdir(dir), []);
    assert.equal(models.jobs.size, 0);
  }));
test("cancelling the separate voice download leaves no partial installation", async () =>
  fixture(async ({ dir, models, model, archive }) => {
    const progress = [];
    models.notify = (p) => {
      progress.push(p);
      if (p.received > archive.length && p.phase === "downloading") models.cancel(model.id);
    };
    global.fetch = async (url) => new Response(url === model.url ? archive : Buffer.from("good"));
    await models.install(model.id);
    assert.equal(progress.at(-1).phase, "cancelled");
    assert.deepEqual(await fs.readdir(dir), []);
    assert.equal(models.jobs.size, 0);
  }));
test("Supertonic is the only curated model and includes its license", async () => {
  assert.deepEqual(MODELS.map((m) => m.id), ["supertonic-3"]);
  const [model] = MODELS;
  assert.deepEqual(model.languages, ["ko", "en"]);
  assert.equal(model.voices.length, 10);
  assert.ok(model.requiredFiles.includes("LICENSE"));
  assert.match(model.sha256, /^[a-f0-9]{64}$/);
  assert.ok(model.size > 100 * 1024 * 1024);
  const models = new Models(await fs.mkdtemp(path.join(os.tmpdir(), "chaek-catalog-")));
  await assert.rejects(models.generate({ modelId: model.id, voice: 0, language: "zh", text: "test", rate: 1, file: "unused" }), /Korean or English/);
  models.close();
});
