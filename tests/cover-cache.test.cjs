const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { Library, atomicJson } = require("./helpers.cjs");

async function fixture(t) {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "chaek-cover-cache-"));
  const root = path.join(base, "library");
  const userDir = path.join(base, "profile");
  await fs.mkdir(path.join(root, "content/book"), { recursive: true });
  await fs.mkdir(path.join(root, "covers"), { recursive: true });
  await fs.writeFile(path.join(root, "content/book/book.epub"), "epub");
  await fs.writeFile(path.join(root, "covers/cover.png"), "large source image");
  const record = {
    asset_id: "book",
    title: "Book",
    file: "content/book/book.epub",
    cover_file: "covers/cover.png",
    revision: "rev-1",
  };
  await fs.writeFile(path.join(root, "library.json"), JSON.stringify([record]));
  t.after(async () => fs.rm(base, { recursive: true, force: true }));
  return { base, root, userDir, record };
}

test("cover thumbnails persist across library instances and share concurrent work", async (t) => {
  const { root, userDir } = await fixture(t);
  let reads = 0;
  let optimizeCalls = 0;
  const originalRead = fs.readFile;
  const source = path.join(root, "covers/cover.png");
  fs.readFile = async (...args) => {
    if (String(args[0]) === source) reads++;
    return originalRead(...args);
  };
  t.after(() => { fs.readFile = originalRead; });
  const optimize = async (url) => {
    optimizeCalls++;
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.match(url, /^data:image\/png;base64,/);
    return "data:image/jpeg;base64,thumbnail";
  };
  const library = await new Library(userDir).init();
  await library.configure(root);
  const [first, second] = await Promise.all([
    library.cover("book", optimize),
    library.cover("book", optimize),
  ]);
  assert.equal(first, "data:image/jpeg;base64,thumbnail");
  assert.equal(second, first);
  assert.equal(reads, 1);
  assert.equal(optimizeCalls, 1);
  assert.equal(await library.cover("book", optimize), first);
  assert.equal(reads, 1);
  library.close();

  const restarted = await new Library(userDir).init();
  await restarted.configure(root);
  assert.equal(await restarted.cover("book", optimize), first);
  assert.equal(reads, 1);
  assert.equal(optimizeCalls, 1);
  restarted.close();
});

test("a cover miss is not pinned after EPUB cover extraction", async (t) => {
  const { root, userDir, record } = await fixture(t);
  delete record.cover_file;
  await fs.writeFile(path.join(root, "library.json"), JSON.stringify([record]));
  const library = await new Library(userDir).init();
  await library.configure(root);
  assert.equal(await library.cover("book", async () => "unused"), null);
  const extracted = "data:image/png;base64,extracted";
  await atomicJson(
    path.join(
      userDir,
      "libraries",
      library.libraryKey,
      "covers",
      crypto.createHash("sha256").update("book").digest("hex") + ".json",
    ),
    { url: extracted, revision: "rev-1" },
  );
  const optimized = async () => "data:image/jpeg;base64,extracted-thumbnail";
  assert.equal(await library.cover("book", optimized), "data:image/jpeg;base64,extracted-thumbnail");
  library.close();
});

test("cover cache is invalidated when the content revision changes", async (t) => {
  const { root, userDir, record } = await fixture(t);
  const library = await new Library(userDir).init();
  await library.configure(root);
  const optimize = async () => "data:image/jpeg;base64,thumbnail";
  assert.equal(await library.cover("book", optimize), "data:image/jpeg;base64,thumbnail");
  record.revision = "rev-2";
  await fs.writeFile(path.join(root, "library.json"), JSON.stringify([record]));
  let optimized = 0;
  const next = async () => {
    optimized++;
    return "data:image/jpeg;base64,new-thumbnail";
  };
  await library.load();
  assert.equal(await library.cover("book", next), "data:image/jpeg;base64,new-thumbnail");
  assert.equal(optimized, 1);
  library.close();
});
