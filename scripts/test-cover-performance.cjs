const { app, nativeImage } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
const { Library } = require("../desktop/library.cjs");

function sourceCover(index) {
  const width = 960, height = 1440;
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      pixels[at] = (index * 37 + x) & 255;
      pixels[at + 1] = (index * 61 + y) & 255;
      pixels[at + 2] = (index * 83 + x + y) & 255;
      pixels[at + 3] = 255;
    }
  }
  return nativeImage.createFromBitmap(pixels, { width, height }).toPNG();
}
function optimize(url) {
  const image = nativeImage.createFromDataURL(url);
  if (image.isEmpty()) throw Error("Invalid cover fixture");
  const thumbnail = image.getSize().width > 320
    ? image.resize({ width: 320, quality: "good" })
    : image;
  return `data:image/jpeg;base64,${thumbnail.toJPEG(85).toString("base64")}`;
}
async function main() {
  await app.whenReady();
  await fs.mkdir(path.resolve(".qa"), { recursive: true });
  const base = await fs.mkdtemp(path.resolve(".qa/cover-performance-"));
  const root = path.join(base, "library");
  const userDir = path.join(base, "profile");
  try {
    await fs.mkdir(path.join(root, "covers"), { recursive: true });
    const records = [];
    for (let i = 0; i < 24; i++) {
      const id = `book-${i}`;
      await fs.mkdir(path.join(root, "content", id), { recursive: true });
      await fs.writeFile(path.join(root, "content", id, "book.epub"), "epub");
      await fs.writeFile(path.join(root, "covers", `${id}.png`), sourceCover(i));
      records.push({ asset_id: id, title: id, file: `content/${id}/book.epub`, cover_file: `covers/${id}.png`, revision: "v1" });
    }
    await fs.writeFile(path.join(root, "library.json"), JSON.stringify(records));
    const library = await new Library(userDir).init();
    await library.configure(root);
    let optimizations = 0;
    const counted = (url) => { optimizations++; return optimize(url); };
    let started = performance.now();
    for (const record of records) {
      const raw = await library.loadCover(record.asset_id, library.items.get(record.asset_id));
      optimize(raw);
      optimize(raw);
    }
    const legacyRepeatMs = performance.now() - started;
    started = performance.now();
    await Promise.all(records.map((record) => library.cover(record.asset_id, counted)));
    const coldMs = performance.now() - started;
    assert.equal(optimizations, 24);
    library.close();

    const restarted = await new Library(userDir).init();
    await restarted.configure(root);
    started = performance.now();
    const warm = await Promise.all(records.map((record) => restarted.cover(record.asset_id, counted)));
    const warmMs = performance.now() - started;
    assert.equal(optimizations, 24, "restart must not decode source covers again");
    assert.ok(warm.every((url) => url.startsWith("data:image/jpeg;base64,")));
    assert.ok(warmMs < coldMs / 2, `warm ${warmMs}ms should be less than half cold ${coldMs}ms`);
    const cacheFiles = await fs.readdir(path.join(userDir, "libraries", restarted.libraryKey, "cover-cache"));
    assert.equal(cacheFiles.length, 24);
    console.log(JSON.stringify({ base, covers: 24, legacyRepeatMs: Math.round(legacyRepeatMs), coldMs: Math.round(coldMs), warmMs: Math.round(warmMs), optimizations, cacheFiles: cacheFiles.length }, null, 2));
    restarted.close();
  } finally {
    app.quit();
  }
}
main().catch((error) => {
  console.error(error);
  app.exit(1);
});
