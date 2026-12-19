const fs = require("node:fs/promises");
const { createReadStream, createWriteStream } = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { Readable, Transform } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const { fork } = require("node:child_process");
const tar = require("tar");
const unbz2 = require("unbzip2-stream");
const { MODELS } = require("./model-catalog.cjs");
const electron = process.type === "browser" ? require("electron") : null;
class Models {
  constructor(dir, notify = () => {}) {
    this.dir = dir;
    this.nodePath =
      process.env.READER_NODE_PATH ||
      (electron
        ? electron.app.isPackaged
          ? path.join(
              process.resourcesPath,
              "node-runtime",
              process.platform === "win32" ? "node.exe" : "node",
            )
          : "node"
        : process.execPath);
    this.notify = notify;
    this.jobs = new Map();
    this.pending = new Map();
    this.queue = Promise.resolve();
  }
  async list() {
    return (
      await Promise.all(
        MODELS.map(async (m) => ({
          ...m,
          installed: !!(await fs
            .stat(path.join(this.dir, m.id, "installed.json"))
            .catch(() => null)),
          progress: this.jobs.get(m.id)?.progress,
        })),
      )
    );
  }
  async install(id) {
    const model = MODELS.find((m) => m.id === id);
    if (!model) throw Error("Unknown model");
    if (this.jobs.has(id)) return;
    const controller = new AbortController(),
      job = {
        controller,
        progress: { id, phase: "downloading", received: 0, total: model.size },
      };
    this.jobs.set(id, job);
    const staging = path.join(this.dir, `.${id}-${crypto.randomUUID()}`),
      archive = path.join(staging, "model.tar.bz2");
    const emit = (patch) => {
      job.progress = { ...job.progress, ...patch };
      this.notify(job.progress);
    };
    try {
      await fs.mkdir(staging, { recursive: true });
      let received = 0;
      const downloads = [
        {
          name: "model.tar.bz2",
          url: model.url,
          size: model.archiveSize,
          sha256: model.sha256,
        },
        ...(model.extras || []),
      ];
      for (const asset of downloads) {
        const response = await fetch(asset.url, { signal: controller.signal });
        if (!response.ok || !response.body)
          throw Error("Model server returned " + response.status);
        const hash = crypto.createHash("sha256");
        let assetReceived = 0,
          last = 0;
        const meter = new Transform({
          transform(chunk, _, done) {
            received += chunk.length;
            assetReceived += chunk.length;
            if (assetReceived > asset.size) {
              done(Error("The download exceeds its expected size"));
              return;
            }
            hash.update(chunk);
            if (Date.now() - last > 150) {
              last = Date.now();
              emit({ received });
            }
            done(null, chunk);
          },
        });
        await pipeline(
          Readable.fromWeb(response.body),
          meter,
          createWriteStream(path.join(staging, asset.name)),
          { signal: controller.signal },
        );
        if (assetReceived !== asset.size || hash.digest("hex") !== asset.sha256)
          throw Error("Model SHA-256 verification failed. Download it again.");
      }
      emit({ phase: "extracting", received });
      let expanded = 0;
      await pipeline(
        createReadStream(archive),
        unbz2(),
        tar.x({
          cwd: staging,
          strict: true,
          preservePaths: false,
          filter: (name, entry) => {
            const parts = name.replace(/\\/g, "/").split("/");
            if (
              parts[0] !== model.folder ||
              parts.some((p) => p === "..") ||
              path.posix.isAbsolute(name) ||
              !["File", "Directory"].includes(entry.type)
            )
              throw Error("The model archive contains a forbidden path or link");
            expanded += entry.size || 0;
            if (expanded > 1024 * 1024 * 1024)
              throw Error("The extracted model exceeds the size limit");
            return true;
          },
        }),
        { signal: controller.signal },
      );
      const folder = path.join(staging, model.folder);
      for (const asset of model.extras || [])
        await fs.rename(
          path.join(staging, asset.name),
          path.join(folder, asset.name),
        );
      for (const file of model.requiredFiles)
        await fs.access(path.join(folder, file));
      await fs.writeFile(
        path.join(folder, "installed.json"),
        JSON.stringify({
          id,
          sha256: model.sha256,
          installedAt: new Date().toISOString(),
          license: model.license,
          source: model.source,
          extras: (model.extras || []).map(({ name, sha256 }) => ({
            name,
            sha256,
          })),
        }),
      );
      if (await fs.stat(path.join(this.dir, id)).catch(() => null))
        throw Error("Model already installed");
      await fs.rename(folder, path.join(this.dir, id));
      emit({ phase: "installed" });
    } catch (e) {
      emit({
        phase: controller.signal.aborted ? "cancelled" : "error",
        error: controller.signal.aborted ? undefined : e.message,
      });
      if (!controller.signal.aborted) throw e;
    } finally {
      this.jobs.delete(id);
      await fs.rm(staging, { recursive: true, force: true }).catch(() => {});
    }
  }
  cancel(id) {
    this.jobs.get(id)?.controller.abort();
  }
  async remove(id) {
    if (!MODELS.some((m) => m.id === id)) throw Error("Unknown model");
    if (this.jobs.has(id)) throw Error("Cancel the download first");
    const result = this.queue.then(async () => {
      await this.stopWorker();
      await fs.rm(path.join(this.dir, id), { recursive: true, force: true });
      this.notify({ id, phase: "removed" });
    });
    this.queue = result.catch(() => {});
    return result;
  }
  async generate({
    modelId,
    voice,
    language,
    text,
    rate,
    threads = 2,
    quality = "balanced",
    file,
  }) {
    const model = MODELS.find((m) => m.id === modelId);
    if (!model || !model.voices.some((v) => String(v[0]) === String(voice)))
      throw Error("Choose a valid local model and voice");
    if (!model.languages?.includes(language))
      throw Error("Choose Korean or English narration");
    if (!["fast", "balanced", "high"].includes(quality))
      throw Error("Invalid synthesis quality");
    await fs
      .access(path.join(this.dir, modelId, "installed.json"))
      .catch(() => {
        throw Error("Download this model in settings first");
      });
    const run = async () => {
      clearTimeout(this.idleTimer);
      const workerKey = `${modelId}:${threads}`;
      if (this.worker && this.workerKey !== workerKey) await this.stopWorker();
      if (!this.worker) {
        // Electron's own runtimes disallow sherpa's external buffers. Use a real
        // Node executable while keeping native inference outside the main process.
        const script = path
          .join(__dirname, "neural-worker.cjs")
          .replace(/app\.asar([\\/])/, "app.asar.unpacked$1");
        const worker = (this.worker = fork(script, [], {
          execPath: this.nodePath,
          execArgv: [],
          windowsHide: true,
          stdio: ["ignore", "pipe", "pipe", "ipc"],
          ...(process.type === "browser"
            ? { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } }
            : {}),
        }));
        this.workerKey = workerKey;
        this.workerLog = "";
        const capture = (chunk) => {
          this.workerLog = (this.workerLog + chunk.toString()).slice(-8000);
        };
        worker.stdout.on("data", capture);
        worker.stderr.on("data", capture);
        let resolveReady, rejectReady;
        worker.ready = new Promise((resolve, reject) => {
          resolveReady = resolve;
          rejectReady = reject;
        });
        const startup = setTimeout(() => {
          rejectReady(Error("The local model process timed out on startup"));
          worker.kill();
        }, 30000);
        worker.ready.then(
          () => clearTimeout(startup),
          () => clearTimeout(startup),
        );
        worker.on("message", (v) => {
          if (v.ready) {
            resolveReady();
            return;
          }
          const p = this.pending.get(v.id);
          if (p) {
            this.pending.delete(v.id);
            clearTimeout(p.timer);
            v.error ? p.reject(Error(v.error)) : p.resolve(v.result);
          }
        });
        const fail = (e) => {
          const detail = this.workerLog?.trim();
          const failure = detail
            ? Error(`${e.message || e}\n${detail}`)
            : e;
          rejectReady(failure);
          for (const [id, p] of this.pending) {
            if (p.worker === worker) {
              clearTimeout(p.timer);
              p.reject(failure);
              this.pending.delete(id);
            }
          }
          if (this.worker === worker) this.worker = null;
        };
        worker.on("error", (error) =>
          fail(error instanceof Error ? error : Error(String(error))),
        );
        worker.on("exit", (code) => {
          worker.exited = true;
          fail(Error("The local model process exited " + code + ". Try again or switch speech engines."));
        });
      }
      try {
        await this.worker.ready;
        return await new Promise((resolve, reject) => {
          const id = crypto.randomUUID(),
            timer = setTimeout(() => {
              this.pending.delete(id);
              reject(Error("Local model synthesis timed out"));
              this.stopWorker();
            }, 120000);
          this.pending.set(id, { resolve, reject, timer, worker: this.worker });
          const payload = {
            id,
            model,
            dir: path.join(this.dir, modelId),
            text,
            voice,
            language,
            rate,
            threads: Math.max(1, Math.min(4, Math.round(threads))),
            quality,
            file,
          };
          this.worker.send(payload);
        });
      } finally {
        this.idleTimer = setTimeout(() => this.stopWorker(), 120000);
        this.idleTimer.unref();
      }
    };
    const result = this.queue.then(run);
    this.queue = result.catch(() => {});
    return result;
  }
  async stopWorker() {
    clearTimeout(this.idleTimer);
    const worker = this.worker;
    this.worker = null;
    if (worker && !worker.exited) {
      await new Promise((resolve) => {
        worker.once("exit", resolve);
        if (!worker.kill()) resolve();
      });
    }
  }
  close() {
    for (const job of this.jobs.values()) job.controller.abort();
    this.stopWorker();
  }
}
module.exports = { Models };
