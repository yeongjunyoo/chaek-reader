const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { execFile, spawn } = require("node:child_process");
const { promisify } = require("node:util");
const JSZip = require("jszip");
const crc32 = require("jszip/lib/crc32");
const { XMLParser } = require("fast-xml-parser");
const {
  atomicJson,
  json,
  within,
  mergeDevices,
  readDevices,
  epubCover,
} = require("./library.cjs");
const exec = promisify(execFile);
const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");
const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  removeNSPrefix: true,
});
const array = (value) =>
  value == null ? [] : Array.isArray(value) ? value : [value];
const appleTime = (value) =>
  Number(value) > 0
    ? new Date((Number(value) + 978307200) * 1000).toISOString()
    : null;
const safeId = (value) =>
  typeof value === "string" &&
  /^[a-zA-Z0-9_-]{1,200}$/.test(value) &&
  !["__proto__", "constructor", "prototype"].includes(value);
async function publishJson(file, value) {
  let previous = null;
  try {
    previous = await json(file, null);
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e;
  }
  if (previous && JSON.stringify(previous) === JSON.stringify(value)) return;
  await atomicJson(file, value);
}
function appleCollections(tables, assetId) {
  const names = new Map(
    array(tables.ZBKCOLLECTION)
      .filter((c) => !c.ZDELETEDFLAG)
      .map((c) => [c.Z_PK, c.ZTITLE]),
  );
  return array(tables.ZBKCOLLECTIONMEMBER)
    .filter((m) => m.ZASSETID === assetId)
    .map((m) => names.get(m.ZCOLLECTION))
    .filter(Boolean);
}
function buildAppleSidecar(
  id,
  asset,
  tables,
  relative,
  sha256,
  epubIdentifier,
  publisherDeviceId,
) {
  return {
    id,
    title: asset.ZTITLE || "Untitled book",
    author: asset.ZAUTHOR || "Unknown author",
    addedAt: appleTime(asset.ZCREATIONDATE) || new Date().toISOString(),
    collections: appleCollections(tables, asset.ZASSETID),
    content: { path: relative, revision: sha256, sha256 },
    appleBooks: {
      assetId: asset.ZASSETID,
      epubIdentifier,
      publisherDeviceId,
    },
  };
}
function pointCFI(cfi) {
  if (
    typeof cfi !== "string" ||
    cfi.length > 8192 ||
    !/^epubcfi\([\s\S]+\)$/.test(cfi) ||
    /[\x00-\x1f\x7f#]/.test(cfi)
  )
    return null;
  // epub.js range CFI => its start point; honor escaped commas and assertions.
  const body = cfi.slice(8, -1),
    parts = [];
  let part = "",
    depth = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "^") {
      part += c + (body[++i] || "");
      continue;
    }
    if (c === "[") depth++;
    if (c === "]") depth--;
    if (depth < 0) return null;
    if (c === "," && depth === 0) {
      parts.push(part);
      part = "";
    } else part += c;
  }
  parts.push(part);
  if (depth || ![1, 3].includes(parts.length)) return null;
  const point = parts.length === 3 ? parts[0] + parts[1] : body;
  if (!/^\/\d+/.test(point) || !point.includes("!")) return null;
  return `epubcfi(${point})`;
}
function cfiKey(cfi) {
  return pointCFI(cfi)?.replace(/\[(?:\^.|[^\]])*\]/g, "") || null;
}
function deepLink(assetId, cfi) {
  if (!safeId(assetId) || !pointCFI(cfi))
    throw Error("Invalid Apple asset ID or EPUB CFI");
  // Keep CFI grammar; encode URL delimiters that can occur inside CFI assertions.
  return `ibooks://assetid/${assetId}#${pointCFI(cfi).replace(/[%?\s"<>`\u0080-\u{10ffff}]/gu, (c) => encodeURIComponent(c))}`;
}
async function epubInfo(bytes) {
  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files)
    .filter(
      (n) =>
        !zip.files[n].dir &&
        path.posix.basename(n) !== ".DS_Store" &&
        !(!n.includes("/") && (/\.plist$/i.test(n) || /^bookmarks/i.test(n))),
    )
    .sort();
  if (
    names.some(
      (n) =>
        n.startsWith("/") || n.split("/").includes("..") || n.includes("\\"),
    )
  )
    throw Error("The EPUB contains a path outside its archive");
  let total = 0;
  for (const name of names) {
    total += zip.files[name]._data?.uncompressedSize || 0;
    if (total > 512 * 1048576) throw Error("The EPUB exceeds 512 MB when extracted");
  }
  if (
    (await zip.file("mimetype")?.async("string"))?.trim() !==
    "application/epub+zip"
  )
    throw Error("Invalid EPUB mimetype");
  const container = xml.parse(
    (await zip.file("META-INF/container.xml")?.async("string")) || "",
  );
  const opfPath = array(container.container?.rootfiles?.rootfile)[0]?.[
    "full-path"
  ];
  const opfFile = opfPath && zip.file(opfPath);
  if (!opfFile) throw Error("The EPUB has no OPF package");
  const pkg = xml.parse(await opfFile.async("string")).package;
  const manifest = array(pkg?.manifest?.item);
  if (!array(pkg?.spine?.itemref).length) throw Error("The EPUB has no reading order");
  for (const ref of array(pkg.spine.itemref)) {
    const item = manifest.find((i) => i.id === ref.idref);
    if (
      !item ||
      !zip.file(
        path.posix.normalize(
          path.posix.join(
            path.posix.dirname(opfPath),
            decodeURIComponent(item.href),
          ),
        ),
      )
    )
      throw Error("The EPUB has no chapter content");
  }
  const encryption = zip.file("META-INF/encryption.xml");
  if (encryption) {
    const source = await encryption.async("string");
    const algorithms = [
      ...source.matchAll(/Algorithm\s*=\s*["']([^"']+)["']/g),
    ].map((m) => m[1]);
    if (
      !algorithms.length ||
      algorithms.some(
        (a) =>
          ![
            "http://www.idpf.org/2008/embedding",
            "http://ns.adobe.com/pdf/enc#RC",
          ].includes(a),
      )
    )
      throw Error("DRM-protected EPUBs cannot be synced to the reader");
  }
  const h = crypto.createHash("sha256");
  for (const name of names) {
    const content = await zip.file(name).async("nodebuffer");
    if (crc32(content) !== zip.file(name)._data.crc32)
      throw Error("EPUB CRC verification failed");
    h.update(name + "\0" + content.length + "\0");
    h.update(content);
  }
  const ids = array(pkg.metadata?.identifier);
  const identifier =
    ids.find((i) => i?.id === pkg["unique-identifier"]) || ids[0];
  return {
    fingerprint: h.digest("hex"),
    identifier:
      typeof identifier === "object" ? identifier["#text"] : identifier,
    title: pkg.metadata?.title,
    author: pkg.metadata?.creator,
  };
}
class NativeBooks {
  constructor(binary) {
    this.binary = binary;
  }
  async run(command, ...args) {
    const { stdout } = await exec(this.binary, [command, ...args], {
      timeout: 45000,
      maxBuffer: 32 * 1048576,
    });
    return JSON.parse(stdout);
  }
  snapshot() {
    return this.run("snapshot");
  }
  source(file) {
    return this.run("source", file);
  }
  cover(bytes) {
    return new Promise((resolve, reject) => {
      const child = spawn(this.binary, ["pdf-cover"], {
        stdio: ["pipe", "pipe", "pipe"],
      });
      let stdout = "", stderr = "", settled = false;
      const fail = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        child.kill();
        reject(error);
      };
      const timer = setTimeout(
        () => fail(Error("PDF cover rendering timed out")),
        45000,
      );
      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (chunk) => {
        stdout += chunk;
        if (stdout.length > 5 * 1048576)
          fail(Error("PDF cover exceeds the output limit"));
      });
      child.stderr.setEncoding("utf8");
      child.stderr.on("data", (chunk) => {
        stderr = (stderr + chunk).slice(-1500);
      });
      child.on("error", fail);
      child.stdin.on("error", (error) => {
        if (error.code !== "EPIPE") fail(error);
      });
      child.on("close", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (code !== 0) {
          reject(Error(stderr || `PDF cover renderer exited ${code}`));
          return;
        }
        try {
          const result = JSON.parse(stdout);
          if (result.mime !== "image/jpeg" || typeof result.data !== "string")
            throw Error("Invalid PDF cover response");
          const cover = Buffer.from(result.data, "base64");
          resolve(
            cover.length < 3 * 1024 * 1024
              ? { bytes: cover, mime: result.mime }
              : null,
          );
        } catch (error) {
          reject(error);
        }
      });
      child.stdin.end(bytes);
    });
  }
  open(file) {
    return exec("/usr/bin/open", ["-a", "Books", file], { timeout: 15000 });
  }
  jump(asset, cfi) {
    return exec("/usr/bin/open", [deepLink(asset, cfi)], { timeout: 15000 });
  }
  watch(root, changed, failed) {
    const home = os.homedir();
    const paths = [
      root,
      path.join(home, "Library/Containers/com.apple.iBooksX/Data/Documents"),
      path.join(home, "Library/Group Containers/group.com.apple.iBooks"),
      path.join(
        home,
        "Library/Mobile Documents/iCloud~com~apple~iBooks/Documents",
      ),
      path.join(
        home,
        "Library/Containers/com.apple.BKAgentService/Data/Documents/iBooks/Books",
      ),
    ];
    const child = spawn(this.binary, ["watch", ...paths], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let buffer = "",
      errors = "",
      stopped = false;
    child.stdout.on("data", (bytes) => {
      buffer += bytes;
      for (let end; (end = buffer.indexOf("\n")) >= 0;) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        try {
          if (JSON.parse(line).changed) changed();
        } catch {}
      }
    });
    child.stderr.on("data", (b) => {
      errors = (errors + b).slice(-1500);
    });
    child.on("error", (e) => {
      if (!stopped) failed(e);
    });
    child.on("exit", (code) => {
      if (!stopped) failed(Error(errors || `FSEvents helper exited ${code}`));
    });
    return () => {
      stopped = true;
      child.kill();
    };
  }
}
async function sourceBook(native, asset, previous) {
  let file = asset.ZPATH;
  if (!file) throw Error("Apple Books has not downloaded the book yet");
  if (file.startsWith("file:")) file = require("node:url").fileURLToPath(file);
  const description = await native.source(file);
  const signature = hash(JSON.stringify(description));
  if (previous?.sourceSignature === signature && previous.fingerprint)
    return { ...previous, unchanged: true };
  const ext = path.extname(file).toLowerCase();
  if (![".epub", ".pdf"].includes(ext))
    throw Error(`Apple Books export does not support ${ext || "this format"} yet`);
  let bytes;
  if (description.directory) {
    if (ext !== ".epub") throw Error("Only EPUB packages are supported");
    const zip = new JSZip();
    const options = {
      date: new Date("2000-01-01T00:00:00Z"),
      createFolders: false,
    };
    zip.file("mimetype", "application/epub+zip", {
      ...options,
      compression: "STORE",
    });
    for (const entry of description.entries)
      if (entry.name !== "mimetype")
        zip.file(entry.name, await fs.readFile(entry.path), options);
    bytes = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });
  } else bytes = await fs.readFile(file);
  // Never publish a package changed halfway through reading.
  if (signature !== hash(JSON.stringify(await native.source(file))))
    throw Error("Apple Books content is changing. Waiting for the next sync.");
  const info =
    ext === ".epub" ? await epubInfo(bytes) : { fingerprint: hash(bytes) };
  if (ext === ".pdf" && bytes.subarray(0, 5).toString() !== "%PDF-")
    throw Error("Invalid PDF file");
  return { ...info, bytes, ext, sourceSignature: signature };
}
function readingFor(asset, tables, revision) {
  const candidates = [
    ...array(tables.ZAEANNOTATION)
      .filter(
        (r) =>
          r.ZANNOTATIONASSETID === asset.ZASSETID &&
          r.ZANNOTATIONTYPE === 3 &&
          !r.ZANNOTATIONDELETED,
      )
      .map((r) => ({
        cfi: r.ZANNOTATIONLOCATION,
        time: r.ZANNOTATIONMODIFICATIONDATE || r.ZANNOTATIONCREATIONDATE,
      })),
    ...array(tables.ZBCASSETDETAIL)
      .filter((r) => r.ZASSETID === asset.ZASSETID && !r.ZDELETEDFLAG)
      .map((r) => ({
        cfi: r.ZREADINGPOSITIONCFISTRING,
        time: r.ZREADINGPOSITIONLOCATIONUPDATEDATE,
      })),
  ]
    .filter((r) => pointCFI(r.cfi))
    .sort((a, b) => (b.time || 0) - (a.time || 0));
  // Opening a book is not proof that an old position annotation changed.
  const time =
    candidates[0]?.time ||
    Math.max(asset.ZLASTENGAGEDDATE || 0, asset.ZLASTOPENDATE || 0);
  return {
    contentRevision: revision,
    ...(candidates[0] ? { cfi: pointCFI(candidates[0].cfi) } : {}),
    progress: Math.max(0, Math.min(1, asset.ZREADINGPROGRESS || 0)),
    updatedAt:
      appleTime(time) ||
      appleTime(asset.ZCREATIONDATE) ||
      "2001-01-01T00:00:00.000Z",
  };
}
const readingKey = (reading) =>
  hash(
    JSON.stringify([
      reading.contentRevision,
      cfiKey(reading.cfi),
      Math.round((reading.progress || 0) * 100000),
    ]),
  );
async function safeCloudPath(root, relative) {
  const file = within(root, relative),
    real = await fs.realpath(file),
    base = await fs.realpath(root);
  if (!real.startsWith(base + path.sep)) throw Error("The cloud file link points outside the library");
  return real;
}
async function writeContent(root, relative, bytes) {
  const dest = within(root, relative);
  await ensureCloudDir(root, path.posix.dirname(relative));
  const realParent = await fs.realpath(path.dirname(dest));
  if (!realParent.startsWith((await fs.realpath(root)) + path.sep))
    throw Error("The output link points outside the library");
  try {
    const stat = await fs.lstat(dest);
    if (stat.isSymbolicLink() || !stat.isFile())
      throw Error("The content target is not a regular file");
    if (hash(await fs.readFile(dest)) !== hash(bytes))
      throw Error("Immutable content verification failed");
    return;
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  const temporary = `${dest}.${crypto.randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, bytes, { flag: "wx" });
    await fs.rename(temporary, dest);
  } finally {
    await fs.rm(temporary, { force: true }).catch(() => {});
  }
}
async function validateCloudRoot(root) {
  const realRoot = await fs.realpath(root);
  for (const rel of [
    "Library/Containers/com.apple.iBooksX",
    "Library/Containers/com.apple.BKAgentService",
    "Library/Group Containers/group.com.apple.iBooks",
    "Library/Mobile Documents/iCloud~com~apple~iBooks",
  ]) {
    const source = path.join(os.homedir(), rel);
    if (
      realRoot === source ||
      realRoot.startsWith(source + path.sep) ||
      source.startsWith(realRoot + path.sep)
    )
      throw Error("Keep the cloud library separate from Apple Books containers");
  }
}
async function ensureCloudDir(root, relative) {
  let current = root;
  for (const component of relative.split("/")) {
    if (!/^[a-zA-Z0-9_-]+$/.test(component)) throw Error("Invalid cloud folder");
    current = path.join(current, component);
    try {
      await fs.mkdir(current);
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    const stat = await fs.lstat(current);
    if (stat.isSymbolicLink() || !stat.isDirectory())
      throw Error("The cloud path is a link or is not a folder");
  }
}
class AppleBooksSync {
  constructor(library, native, notify = () => {}) {
    this.library = library;
    this.native = native;
    this.notify = notify;
    this.queue = Promise.resolve();
    this.status = {
      enabled: false,
      running: false,
      issues: [],
      mappings: [],
      pending: 0,
    };
  }
  enabled() {
    const m = this.library.config.settings?.mac?.mode;
    return process.platform === "darwin" && ["sync", "both"].includes(m);
  }
  start() {
    this.stop();
    if (!this.enabled()) {
      this.status.enabled = false;
      return;
    }
    this.stopped = false;
    this.status.enabled = true;
    this.observe();
    this.timer = setInterval(() => this.sync(), 30000);
    this.timer.unref();
    this.sync();
  }
  schedule() {
    // Bound the delay even if File Provider keeps emitting metadata events.
    if (this.debounce) return;
    this.debounce = setTimeout(() => {
      this.debounce = null;
      this.sync();
    }, 1500);
    this.debounce.unref();
  }
  observe() {
    if (this.stopped) return;
    this.unwatch?.();
    this.status.watchError = null;
    this.unwatch = this.native.watch(
      this.library.config.root,
      () => this.schedule(),
      (e) => {
        this.status.watchError = e.message;
        this.publish();
        clearTimeout(this.watchRetry);
        if (!this.stopped) {
          this.watchRetry = setTimeout(() => this.observe(), 5000);
          this.watchRetry.unref();
        }
      },
    );
  }
  stop() {
    this.stopped = true;
    clearInterval(this.timer);
    clearTimeout(this.debounce);
    this.debounce = null;
    this.resyncRequested = false;
    clearTimeout(this.watchRetry);
    this.unwatch?.();
    this.unwatch = null;
  }
  idle() {
    return Promise.all([this.queue, this.actionQueue]);
  }
  publish() {
    this.notify(this.getStatus());
  }
  getStatus() {
    return { ...this.status, loginSupported: process.platform === "darwin" };
  }
  sync() {
    if (!this.enabled() || this.stopped) return this.queue;
    if (this.queued || this.actionBusy) {
      this.resyncRequested = true;
      return this.queue;
    }
    this.queued = true;
    this.queue = this.queue
      .catch(() => {})
      .then(async () => {
        this.status.running = true;
        this.publish();
        try {
          await this.cycle();
          this.status.error = null;
          this.status.lastSyncedAt = new Date().toISOString();
        } catch (e) {
          this.status.error = e.message;
        } finally {
          this.queued = false;
          this.status.running = false;
          this.publish();
          if (this.resyncRequested && !this.stopped) {
            this.resyncRequested = false;
            this.schedule();
          }
        }
        return this.getStatus();
      });
    return this.queue;
  }
  async cycle() {
    const root = this.library.config.root;
    if (this.boundRoot !== root) {
      this.boundRoot = root;
      this.state = null;
      this.stateFile = null;
      this.status.mappings = [];
      this.status.imports = [];
      this.status.assets = [];
      this.status.pending = 0;
    }
    await validateCloudRoot(root);
    await ensureCloudDir(root, "catalog/extra");
    await ensureCloudDir(root, "reader-state/v1/devices");
    const catalog = await this.library.catalog(root);
    const key = hash(
      catalog.libraryId
        ? `catalog:${catalog.libraryId}`
        : `folder:${path.resolve(root)}`,
    ).slice(0, 32);
    const local = path.join(
      this.library.userDir,
      "libraries",
      key,
      "apple-books",
    );
    this.stateFile = path.join(local, "sync.json");
    const identityFile = path.join(
      this.library.userDir,
      "apple-books-device.json",
    );
    let identity = await json(identityFile, null);
    if (!identity) {
      identity = { deviceId: crypto.randomUUID() };
      await atomicJson(identityFile, identity);
    }
    this.state = await json(this.stateFile, {
      version: 1,
      deviceId: identity.deviceId,
      mappings: {},
      sources: {},
      imports: {},
      device: { version: 1, books: {} },
    });
    const state = this.state;
    state.device.deviceId = state.deviceId;
    state.device.deviceName = "Apple Books";
    state.device.deviceType = "apple-books";
    const previousBooks = JSON.stringify(state.device.books);
    const persist = () => publishJson(this.stateFile, state);
    const snapshot = await this.native.snapshot();
    if (!snapshot.libraryAvailable)
      throw Error(
        "Could not read Apple Books. Allow Chaek in System Settings → Privacy & Security → Full Disk Access, then restart the app.",
      );
    const tables = snapshot.tables;
    const assets = new Map(
      array(tables.ZBKLIBRARYASSET)
        .filter((a) => safeId(a.ZASSETID))
        .map((a) => [a.ZASSETID, a]),
    );
    this.status.issues = snapshot.errors.map((error) => ({ error }));
    const lifecycleDevices = await readDevices(root);
    const lifecycleState = mergeDevices([
      { version: 1, books: this.library.merged },
      ...lifecycleDevices.devices,
      this.library.device,
    ]);
    const deletedIds = new Set(
      Object.entries(lifecycleState)
        .filter(([, b]) => b.lifecycle?.deleted)
        .map(([id]) => id),
    );
    const cloudBooks = new Map(
      catalog.raw
        .filter((b) => !deletedIds.has(b.asset_id))
        .map((b) => [b.asset_id, b]),
    );
    for (const book of cloudBooks.values()) {
      if (book.file && !book.revision && !book.sha256) {
        try {
          const stat = await fs.stat(await safeCloudPath(root, book.file));
          book.revision = `${stat.size}:${stat.mtimeMs}`;
        } catch {}
      }
    }
    const used = new Map(
      Object.entries(state.mappings).map(([id, m]) => [m.assetId, id]),
    );
    // Verify and cache source revisions. EPUB content fingerprint ignores ZIP timestamps.
    const sourceInfo = new Map();
    const reservedSources = new Set();
    for (const id of deletedIds)
      reservedSources.add(state.mappings[id]?.assetId || id);
    for (const [assetId, asset] of assets) {
      try {
        const source = await sourceBook(
          this.native,
          asset,
          state.sources[assetId],
        );
        sourceInfo.set(assetId, source);
        state.sources[assetId] = {
          sourceSignature: source.sourceSignature,
          fingerprint: source.fingerprint,
          identifier: source.identifier,
          ext: source.ext,
        };
      } catch (e) {
        this.status.issues.push({
          assetId,
          title: asset.ZTITLE,
          error: e.message,
        });
      }
    }
    // Cloud -> Books: match exact content, confirm imports from subsequent read-only snapshots.
    for (const [id, book] of cloudBooks) {
      if (
        state.mappings[id] ||
        !book.file ||
        !/\.(epub|pdf)$/i.test(book.file) ||
        book.file.startsWith("unvalidated-books/")
      )
        continue;
      try {
        const file = await safeCloudPath(root, book.file),
          bytes = await fs.readFile(file);
        if (book.sha256 && hash(bytes) !== book.sha256)
          throw Error("Cloud book SHA-256 verification failed");
        const info = /\.epub$/i.test(file)
          ? await epubInfo(bytes)
          : { fingerprint: hash(bytes) };
        const allCandidates = [...sourceInfo].filter(
          ([, source]) => source.fingerprint === info.fingerprint,
        );
        for (const [assetId] of allCandidates) reservedSources.add(assetId);
        const candidates = allCandidates.filter(
          ([assetId]) => !used.has(assetId),
        );
        if (allCandidates.length && !candidates.length)
          throw Error(
            "An Apple asset with this content is already mapped to another cloud book. Check for duplicates.",
          );
        if (candidates.length > 1)
          throw Error("Multiple Apple assets have identical content. Choose a mapping manually.");
        if (candidates.length === 1) {
          const [assetId, source] = candidates[0];
          state.mappings[id] = {
            assetId,
            revision: book.revision || book.sha256,
            fingerprint: source.fingerprint,
            identifier: source.identifier,
          };
          used.set(assetId, id);
          delete state.imports[id];
          await persist();
          continue;
        }
        if (state.imports[id]) {
          if (Date.now() - state.imports[id].at > 120000)
            this.status.issues.push({
              id,
              title: book.title,
              error:
                "Import submitted but no Apple asset has been confirmed. Check Books or retry the import.",
            });
          continue;
        }
        // Journal before opening: a crash must not repeatedly import the same file.
        state.imports[id] = { at: Date.now(), fingerprint: info.fingerprint };
        await persist();
        await this.native.open(file);
      } catch (e) {
        this.status.issues.push({ id, title: book.title, error: e.message });
      }
    }
    // Books -> Cloud: publish immutable bodies first, then one sidecar per asset.
    for (const [assetId, asset] of assets) {
      const source = sourceInfo.get(assetId);
      if (!source || used.has(assetId) || reservedSources.has(assetId))
        continue;
      try {
        if (
          state.imports &&
          Object.values(state.imports).some(
            (i) => i.fingerprint === source.fingerprint,
          )
        )
          continue;
        const existing = cloudBooks.get(assetId);
        if (existing) throw Error("The Apple asset ID conflicts with an existing cloud book. Map it manually.");
        const full = source.bytes
          ? source
          : await sourceBook(this.native, asset, null);
        const sha256 = hash(full.bytes),
          relative = `content/${assetId}/${sha256}${source.ext}`;
        await writeContent(root, relative, full.bytes);
        const book = buildAppleSidecar(
          assetId,
          asset,
          tables,
          relative,
          sha256,
          source.identifier,
          state.deviceId,
        );
        await atomicJson(path.join(root, "catalog/extra", assetId + ".json"), {
          version: 2,
          book,
        });
        state.mappings[assetId] = {
          assetId,
          revision: sha256,
          fingerprint: source.fingerprint,
          identifier: source.identifier,
          published: true,
        };
        used.set(assetId, assetId);
        cloudBooks.set(assetId, {
          asset_id: assetId,
          file: relative,
          revision: sha256,
          sha256,
          title: book.title,
        });
        await persist();
      } catch (e) {
        this.status.issues.push({
          assetId,
          title: asset.ZTITLE,
          error: e.message,
        });
      }
    }
    // Publish small covers alongside the immutable body. Existing mappings are
    // backfilled once per source revision; browsing never needs the book body.
    for (const [id, mapping] of Object.entries(state.mappings)) {
      const asset = assets.get(mapping.assetId),
        source = sourceInfo.get(mapping.assetId),
        book = cloudBooks.get(id);
      if (
        !asset ||
        !source ||
        !book ||
        deletedIds.has(id) ||
        mapping.coverRevision === source.fingerprint
      )
        continue;
      try {
        const full = source.bytes
          ? source
          : await sourceBook(this.native, asset, null);
        const cover =
          full.ext === ".epub"
            ? await epubCover(full.bytes, 3 * 1024 * 1024)
            : await this.native.cover(full.bytes);
        const sidecarFile = path.join(root, "catalog/extra", id + ".json");
        const sidecar = await json(sidecarFile);
        if (cover) {
          const digest = hash(cover.bytes),
            extension = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" }[cover.mime];
          if (!extension) throw Error("Unsupported cover image format");
          const relative = `covers/${mapping.assetId}/${digest}${extension}`;
          await writeContent(root, relative, cover.bytes);
          sidecar.book.cover = { path: relative, revision: digest, sha256: digest };
          book.cover_file = relative;
          mapping.coverPath = relative;
        } else {
          delete sidecar.book.cover;
          delete book.cover_file;
          delete mapping.coverPath;
        }
        await atomicJson(sidecarFile, sidecar);
        mapping.coverRevision = source.fingerprint;
      } catch (e) {
        this.status.issues.push({ id, title: book.title, error: `Cover: ${e.message}` });
      }
    }
    const devices = [state.device];
    const folder = path.join(root, "reader-state/v1/devices");
    for (const name of await fs.readdir(folder).catch((e) => {
      if (e.code === "ENOENT") return [];
      throw e;
    })) {
      if (
        !/^[a-zA-Z0-9_-]+\.json$/.test(name) ||
        name === state.deviceId + ".json"
      )
        continue;
      try {
        devices.push(await json(path.join(folder, name)));
      } catch (e) {
        this.status.issues.push({
          error: `Sync snapshot ${name}: ${e.cause?.message || e.message}`,
        });
      }
    }
    const remote = mergeDevices(devices);
    const repairedIds = new Set();
    for (const [id, mapping] of Object.entries(state.mappings)) {
      const asset = assets.get(mapping.assetId),
        source = sourceInfo.get(mapping.assetId);
      let book = cloudBooks.get(id);
      if (
        !book &&
        !deletedIds.has(id) &&
        mapping.published &&
        catalog.corruptIds?.has(id) &&
        asset &&
        source
      ) {
        try {
          const relative = `content/${id}/${mapping.revision}${source.ext}`;
          const filePath = await safeCloudPath(root, relative);
          if (hash(await fs.readFile(filePath)) !== mapping.revision)
            throw Error("Immutable content verification failed");
          const rebuilt = buildAppleSidecar(
            id,
            asset,
            tables,
            relative,
            mapping.revision,
            source.identifier,
            state.deviceId,
          );
          await atomicJson(path.join(root, "catalog/extra", id + ".json"), {
            version: 2,
            book: rebuilt,
          });
          book = {
            asset_id: id,
            file: relative,
            revision: mapping.revision,
            sha256: mapping.revision,
            title: rebuilt.title,
          };
          cloudBooks.set(id, book);
          repairedIds.add(id);
        } catch (e) {
          this.status.issues.push({
            id,
            title: asset.ZTITLE,
            error: e.message,
          });
        }
      }
      if (!asset || !source || !book) continue;
      try {
        if (mapping.published) {
          const file = path.join(root, "catalog/extra", id + ".json"),
            sidecar = await json(file);
          if (sidecar.book?.appleBooks?.publisherDeviceId !== state.deviceId)
            throw Error("The catalog publisher changed. This mapping is paused; check catalog ownership again.");
          sidecar.book.title = asset.ZTITLE || "Untitled book";
          sidecar.book.author = asset.ZAUTHOR || "Unknown author";
          sidecar.book.collections = appleCollections(tables, mapping.assetId);
          await publishJson(file, sidecar);
        }
        const revision = book.revision || book.sha256;
        if (
          source.fingerprint !== mapping.fingerprint ||
          revision !== mapping.revision
        ) {
          // Auto-publish a new Apple revision only for the sidecar we own.
          if (!mapping.published || revision !== mapping.revision)
            throw Error("The content revision changed. Position updates are stopped; check the mapping again.");
          const full = source.bytes
              ? source
              : await sourceBook(this.native, asset, null),
            sha256 = hash(full.bytes);
          const relative = `content/${id}/${sha256}${full.ext}`;
          await writeContent(root, relative, full.bytes);
          const sidecarPath = path.join(root, "catalog/extra", id + ".json"),
            sidecar = await json(sidecarPath);
          sidecar.book.content = { path: relative, revision: sha256, sha256 };
          await atomicJson(sidecarPath, sidecar);
          mapping.revision = sha256;
          mapping.fingerprint = source.fingerprint;
          delete mapping.observed;
          delete mapping.pending;
          await persist();
          continue;
        }
        const observed = readingFor(asset, tables, revision),
          observedKey = readingKey(observed);
        const current = (state.device.books[id] ||= { marks: {} });
        const statusAt = appleTime(asset.ZDATEFINISHED) || observed.updatedAt;
        if (
          asset.ZISFINISHED != null &&
          mapping.finished !== !!asset.ZISFINISHED
        ) {
          if (
            mapping.finished !== undefined ||
            !remote[id]?.status ||
            statusAt > remote[id].status.updatedAt
          )
            current.status = {
              ...(remote[id]?.status || current.status || {}),
              finished: !!asset.ZISFINISHED,
              updatedAt: statusAt,
            };
          mapping.finished = !!asset.ZISFINISHED;
        }
        for (const annotation of array(tables.ZAEANNOTATION).filter(
          (a) =>
            a.ZANNOTATIONASSETID === mapping.assetId &&
            a.ZANNOTATIONTYPE !== 3 &&
            a.ZANNOTATIONUUID,
        )) {
          const markId = `apple-${annotation.ZANNOTATIONUUID}`;
          current.marks[markId] = {
            id: markId,
            type: annotation.ZANNOTATIONTYPE === 1 ? "bookmark" : "highlight",
            cfi: annotation.ZANNOTATIONLOCATION,
            text:
              annotation.ZANNOTATIONSELECTEDTEXT ||
              annotation.ZANNOTATIONREPRESENTATIVETEXT ||
              "",
            note: annotation.ZANNOTATIONNOTE || "",
            deleted: !!annotation.ZANNOTATIONDELETED,
            updatedAt:
              appleTime(
                annotation.ZANNOTATIONMODIFICATIONDATE ||
                  annotation.ZANNOTATIONCREATIONDATE,
              ) || observed.updatedAt,
          };
        }
        if (mapping.pending) {
          const incoming = remote[id]?.reading;
          // A later remote session supersedes a previous unconfirmed navigation.
          if (
            incoming?.updatedAt > mapping.pending.reading.updatedAt &&
            incoming.contentRevision === revision &&
            pointCFI(incoming.cfi) &&
            this.library.config.settings?.mac?.writeback &&
            !snapshot.booksFrontmost
          ) {
            mapping.pending = {
              reading: incoming,
              at: Date.now(),
              beforeAt: observed.updatedAt,
            };
            await persist();
            await this.native.jump(mapping.assetId, incoming.cfi);
            continue;
          }
          const pending = mapping.pending;
          const changed =
            mapping.observed !== observedKey ||
            observed.updatedAt > (pending.beforeAt || "");
          if (changed && cfiKey(observed.cfi) === cfiKey(pending.reading.cfi)) {
            // Preserve the incoming timestamp; Books' navigation time must not win LWW.
            current.reading = { ...pending.reading, source: "apple-books-ack" };
            mapping.applied = pending.reading.updatedAt;
            mapping.observed = observedKey;
            mapping.observedAt = observed.updatedAt;
            delete mapping.pending;
          } else if (
            pending.baseline &&
            observedKey !== pending.baseline.key &&
            observed.updatedAt > pending.baseline.updatedAt &&
            Date.parse(observed.updatedAt) > pending.at
          ) {
            // A second independently saved location after the navigation is reading activity.
            // The first (possibly page-aligned) save remains a suppressed navigation echo.
            current.reading = { ...observed, source: "apple-books" };
            mapping.applied = pending.reading.updatedAt;
            mapping.observed = observedKey;
            mapping.observedAt = observed.updatedAt;
            delete mapping.pending;
          } else {
            if (changed && observed.updatedAt > (pending.beforeAt || ""))
              pending.baseline ||= {
                key: observedKey,
                updatedAt: observed.updatedAt,
              };
            pending.observed = observed;
            if (Date.now() - pending.at > 120000)
              this.status.issues.push({
                id,
                title: book.title,
                error:
                  "Books has not confirmed the target position. The update remains pending and progress export is paused for this book. Check, retry or cancel in settings.",
              });
            continue;
          }
        } else if (mapping.observed !== observedKey) {
          // First sight of an older Apple position must not override a newer cloud position.
          current.reading = { ...observed, source: "apple-books" };
          mapping.observed = observedKey;
          mapping.observedAt = observed.updatedAt;
        }
        const incoming = remote[id]?.reading;
        if (
          !incoming ||
          incoming.updatedAt <= (current.reading?.updatedAt || "") ||
          incoming.updatedAt === mapping.applied
        )
          continue;
        if (incoming.contentRevision !== revision)
          throw Error("The cloud progress revision does not match. An old position cannot be applied.");
        if (!/\.epub$/i.test(book.file) || !pointCFI(incoming.cfi)) {
          this.status.issues.push({
            id,
            title: book.title,
            error:
              "Updating Apple Books requires a valid CFI from the same EPUB revision. PDF and percentage progress are export-only.",
          });
          continue;
        }
        if (cfiKey(incoming.cfi) === cfiKey(observed.cfi)) {
          mapping.applied = incoming.updatedAt;
          current.reading = incoming;
          continue;
        }
        if (!this.library.config.settings?.mac?.writeback) {
          this.status.issues.push({
            id,
            title: book.title,
            error:
              "A new cloud reading position is available. Enable automatic position updates or choose “Continue in Books”.",
          });
          continue;
        }
        if (snapshot.booksFrontmost) {
          this.status.issues.push({
            id,
            title: book.title,
            error:
              "Books is being used in the foreground, so automatic navigation is paused. Switch away to apply the new position, or choose “Continue in Books”.",
          });
          continue;
        }
        mapping.pending = {
          reading: incoming,
          at: Date.now(),
          beforeAt: observed.updatedAt,
        };
        await persist();
        await this.native.jump(mapping.assetId, incoming.cfi);
      } catch (e) {
        this.status.issues.push({ id, title: book.title, error: e.message });
      }
    }
    for (const error of catalog.errors || []) {
      if (
        ![...repairedIds].some((id) => error.startsWith(`Catalog file ${id}.json:`))
      )
        this.status.issues.push({ error });
    }
    if (
      !state.device.updatedAt ||
      previousBooks !== JSON.stringify(state.device.books)
    )
      state.device.updatedAt = new Date().toISOString();
    await persist(); // Local journal always precedes cloud publication; failed writes retry.
    await publishJson(
      path.join(folder, state.deviceId + ".json"),
      state.device,
    );
    this.status.mappings = Object.entries(state.mappings).map(([id, m]) => ({
      id,
      assetId: m.assetId,
      revision: m.revision,
      title: cloudBooks.get(id)?.title || id,
      pending: !!m.pending,
      requestedCfi: m.pending?.reading.cfi,
      observedCfi: m.pending?.observed?.cfi,
      observedProgress: m.pending?.observed?.progress,
    }));
    this.status.pending = Object.values(state.mappings).filter(
      (m) => m.pending,
    ).length;
    this.status.imports = Object.keys(state.imports);
    this.status.assets = [...assets.values()].map((a) => ({
      id: a.ZASSETID,
      title: a.ZTITLE || a.ZASSETID,
    }));
  }
  action(action, id, assetId) {
    const result = (this.actionQueue || Promise.resolve()).then(async () => {
      this.actionBusy = true;
      try {
        await this.queue;
        await this.performAction(action, id, assetId);
      } finally {
        this.actionBusy = false;
      }
      return this.sync();
    });
    this.actionQueue = result.catch(() => {});
    return result;
  }
  async performAction(action, id, assetId) {
    if (this.boundRoot !== this.library.config.root)
      throw Error("The library changed. Sync again first.");
    if (!this.stateFile || !this.state) throw Error("Connect a library and run sync first");
    if (action === "retry-import") delete this.state.imports[id];
    else if (action === "cancel" || action === "retry" || action === "accept") {
      const mapping = this.state.mappings[id];
      if (!mapping?.pending) throw Error("No position is awaiting confirmation");
      let verified;
      if (action !== "cancel") verified = await this.verifyMapping(id, mapping);
      if (action === "retry")
        await this.native.jump(mapping.assetId, mapping.pending.reading.cfi);
      else if (action === "accept") {
        const pending = mapping.pending;
        if (!pending.observed) throw Error("Books has not saved a position yet");
        if (
          readingKey(
            readingFor(verified.asset, verified.tables, mapping.revision),
          ) !== readingKey(pending.observed)
        )
          throw Error("The Books position changed again. Sync now and check it again.");
        this.state.device.books[id].reading = {
          ...pending.reading,
          source: "apple-books-user-confirmed",
        };
        mapping.observed = readingKey(pending.observed);
        mapping.observedAt = pending.observed.updatedAt;
        mapping.applied = pending.reading.updatedAt;
        delete mapping.pending;
      } else {
        mapping.applied = mapping.pending.reading.updatedAt;
        delete mapping.pending;
      }
    } else if (action === "continue") {
      const mapping = this.state.mappings[id];
      if (!mapping) throw Error("Not mapped to Apple Books yet");
      const { devices: remote } = await readDevices(this.library.config.root);
      const reading = mergeDevices(remote)[id]?.reading;
      if (
        !reading ||
        reading.contentRevision !== mapping.revision ||
        !pointCFI(reading.cfi)
      )
        throw Error("No EPUB position for the same revision");
      const book = (
        await this.library.catalog(this.library.config.root)
      ).raw.find((b) => b.asset_id === id);
      if (!book || (book.revision || book.sha256) !== mapping.revision)
        throw Error("The cloud book revision changed. Check the mapping again.");
      const asset = array(
        (await this.native.snapshot()).tables.ZBKLIBRARYASSET,
      ).find((a) => a.ZASSETID === mapping.assetId);
      if (
        !asset ||
        (await sourceBook(this.native, asset, null)).fingerprint !==
          mapping.fingerprint
      )
        throw Error("Apple Books content changed");
      mapping.pending = {
        reading,
        at: Date.now(),
        beforeAt: mapping.observedAt,
      };
      await atomicJson(this.stateFile, this.state);
      await this.native.jump(mapping.assetId, reading.cfi);
    } else if (action === "map") {
      if (!safeId(id) || !safeId(assetId)) throw Error("Invalid mapping ID");
      const book = (
        await this.library.catalog(this.library.config.root)
      ).raw.find((b) => b.asset_id === id);
      if (!book) throw Error("Unknown cloud book");
      const bytes = await fs.readFile(
        await safeCloudPath(this.library.config.root, book.file),
      );
      if (book.sha256 && hash(bytes) !== book.sha256)
        throw Error("Cloud SHA verification failed");
      const info = /\.epub$/i.test(book.file)
        ? await epubInfo(bytes)
        : { fingerprint: hash(bytes) };
      const asset = array(
        (await this.native.snapshot()).tables.ZBKLIBRARYASSET,
      ).find((a) => a.ZASSETID === assetId);
      if (!asset) throw Error("Unknown Apple asset");
      const source = await sourceBook(this.native, asset, null);
      if (info.fingerprint !== source.fingerprint)
        throw Error("Content does not match. It cannot be mapped or use the old CFI.");
      if (
        Object.entries(this.state.mappings).some(
          ([otherId, m]) => otherId !== id && m.assetId === assetId,
        )
      )
        throw Error("This Apple asset is already mapped to another cloud book");
      this.state.mappings[id] = {
        assetId,
        revision: book.revision || book.sha256,
        fingerprint: source.fingerprint,
        identifier: source.identifier,
      };
      delete this.state.imports[id];
    } else throw Error("Unknown sync operation");
    await atomicJson(this.stateFile, this.state);
  }
  async verifyMapping(id, mapping) {
    const root = this.library.config.root;
    const book = (await this.library.catalog(root)).raw.find(
      (b) => b.asset_id === id,
    );
    if (!book) throw Error("The cloud book no longer exists");
    const file = await safeCloudPath(root, book.file),
      stat = await fs.stat(file);
    const revision =
      book.revision || book.sha256 || `${stat.size}:${stat.mtimeMs}`;
    if (revision !== mapping.revision)
      throw Error("The content revision changed. Check the mapping again.");
    const snapshot = await this.native.snapshot();
    const asset = array(snapshot.tables.ZBKLIBRARYASSET).find(
      (a) => a.ZASSETID === mapping.assetId,
    );
    if (
      !asset ||
      (await sourceBook(this.native, asset, null)).fingerprint !==
        mapping.fingerprint
    )
      throw Error("Apple Books content changed. Check the mapping again.");
    return { asset, tables: snapshot.tables };
  }
}
module.exports = {
  validateCloudRoot,
  AppleBooksSync,
  NativeBooks,
  pointCFI,
  cfiKey,
  deepLink,
  epubInfo,
  sourceBook,
  readingFor,
  readingKey,
};
