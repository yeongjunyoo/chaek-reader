const { _electron: electron } = require("playwright");
const fs = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
const tar = require("tar");
const unbz2 = require("unbzip2-stream");
const { createReadStream } = require("node:fs");
const { pipeline } = require("node:stream/promises");
const { Library, atomicJson } = require("../desktop/library.cjs");
const { MODELS } = require("../desktop/model-catalog.cjs");

(async () => {
  await fs.mkdir(path.resolve(".qa"), { recursive: true });
  const base = await fs.mkdtemp(path.resolve(".qa/narration-ui-"));
  const user = path.join(base, "profile");
  const root = path.join(base, "library");
  const modelsDir = path.join(base, "models");
  const archive = path.resolve(process.env.SUPERTONIC_ARCHIVE || ".qa/supertonic-3.tar.bz2");
  await fs.mkdir(root, { recursive: true });
  await fs.mkdir(modelsDir, { recursive: true });
  await atomicJson(path.join(user, "config.json"), {
    settings: {
      mac: { mode: "reader", login: false, writeback: false },
      reading: { pageTurn: "none" },
    },
  });
  const remote = await new Library(path.join(base, "remote")).init();
  await remote.configure(root);
  remote.close();
  const model = MODELS[0];
  await pipeline(createReadStream(archive), unbz2(), tar.x({ cwd: modelsDir }));
  await fs.rename(path.join(modelsDir, model.folder), path.join(modelsDir, model.id));
  await fs.writeFile(path.join(modelsDir, model.id, "installed.json"), JSON.stringify({ id: model.id, sha256: model.sha256 }));
  const app = await electron.launch({
    ...(process.env.BOOKSPLUS_TEST_APP
      ? { executablePath: path.resolve(process.env.BOOKSPLUS_TEST_APP) }
      : { args: ["."] }),
    env: {
      ...process.env,
      READER_USER_DATA: user,
      READER_LIBRARY_ROOT: root,
      READER_MODELS_DIR: modelsDir,
    },
    timeout: 30000,
  });
  const errors = [];
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(60000);
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.evaluate(() => {
      window.__qaAudio = null;
      window.__qaAudioEvents = [];
      const pause = HTMLMediaElement.prototype.pause;
      HTMLMediaElement.prototype.pause = function () {
        window.__qaPauseStack = new Error("pause").stack;
        return pause.call(this);
      };
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        window.__qaAudio = this;
        for (const type of ["play", "pause", "ended", "error", "timeupdate"])
          this.addEventListener(type, () =>
            window.__qaAudioEvents.push({ type, at: this.currentTime, code: this.error?.code }),
          );
        return play.call(this);
      };
    });
    await page.waitForSelector(".library-header");
    const voiceStatus = await page.evaluate(() => window.reader.voices());
    assert.equal(voiceStatus.nativeError, null);
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByRole("button", { name: "Narration", exact: true }).click();
    const preview = () => page.getByRole("button", { name: "Preview voice", exact: true });
    const stop = () => page.getByRole("button", { name: "Stop preview", exact: true });
    const playFresh = async (name) => {
      console.log("PLAYBACK_STEP", name);
      const previous = await page.evaluate(() => window.__qaAudio?.src || "");
      await preview().click();
      try {
        await page.waitForFunction((old) => {
          const audio = window.__qaAudio;
          return audio && audio.src !== old && audio.currentTime > 0 && (!audio.paused || audio.ended);
        }, previous);
      } catch (error) {
        const audio = await page.evaluate(() => ({
          src: window.__qaAudio?.src,
          currentTime: window.__qaAudio?.currentTime,
          paused: window.__qaAudio?.paused,
          readyState: window.__qaAudio?.readyState,
          networkState: window.__qaAudio?.networkState,
          mediaError: window.__qaAudio?.error?.message,
          errorCode: window.__qaAudio?.error?.code,
          duration: window.__qaAudio?.duration,
          ended: window.__qaAudio?.ended,
          events: window.__qaAudioEvents,
          pauseStack: window.__qaPauseStack,
        }));
        await page.screenshot({ path: path.join(base, "failure.png") });
        throw Error(`${error.message}\nAudio: ${JSON.stringify(audio)}\nRenderer: ${errors.join(" | ")}\nUI: ${await page.locator("body").innerText()}`);
      }
      const result = await page.evaluate(() => ({
        src: window.__qaAudio.src,
        currentTime: window.__qaAudio.currentTime,
        paused: window.__qaAudio.paused,
        ended: window.__qaAudio.ended,
      }));
      assert.match(result.src, /^reader-media:/);
      if (!result.ended) await stop().click();
      return result;
    };
    const results = {};
    if (!process.env.QA_LOCAL_ONLY) results.onlineKorean = await playFresh("onlineKorean");
    await page.getByRole("button", { name: "Local neural", exact: true }).click();
    await page.getByRole("combobox", { name: "Narration voice", exact: true }).selectOption("0");
    results.localKorean = await playFresh("localKorean");
    await page.getByRole("combobox", { name: "Narration language", exact: true }).selectOption("en");
    results.localEnglish = await playFresh("localEnglish");
    await page.screenshot({ path: path.join(base, "narration-settings.png") });
    assert.deepEqual(errors, []);
    await fs.writeFile(path.join(base, "result.json"), JSON.stringify({ base, results, errors }, null, 2));
    console.log(JSON.stringify({ base, results, errors }, null, 2));
  } finally {
    await app.close();
    await fs.rm(modelsDir, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
