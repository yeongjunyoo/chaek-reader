// End-to-end English localization acceptance with an isolated profile and synthetic books.
const { _electron: electron } = require("playwright");
const fs = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
const { atomicJson } = require("../desktop/library.cjs");

(async () => {
  await fs.mkdir(path.resolve(".qa"), { recursive: true });
  const base = await fs.mkdtemp(path.resolve(".qa/i18n-ui-"));
  const root = path.join(base, "cloud"),
    user = path.join(base, "profile");
  await fs.mkdir(root);
  await atomicJson(path.join(user, "config.json"), {
    settings: {
      mac: { mode: "reader", login: false, writeback: false },
      reading: { pageTurn: "none" },
    },
  });
  const source = path.join(base, "한국어 책.md");
  await fs.writeFile(
    source,
    "# 한국어 장\n\n한국어 본문은 그대로 유지합니다. English body stays unchanged.\n\n" +
      "Synthetic reading paragraph. 한국어 본문입니다.\n\n".repeat(100),
  );
  let app, page;
  const errors = [],
    results = [];
  const launch = async () => {
    app = await electron.launch({
      ...(process.env.BOOKSPLUS_TEST_APP
        ? { executablePath: path.resolve(process.env.BOOKSPLUS_TEST_APP) }
        : { args: ["."] }),
      env: {
        ...process.env,
        READER_USER_DATA: user,
        READER_LIBRARY_ROOT: root,
      },
      timeout: 30000,
    });
    page = await app.firstWindow();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.waitForSelector(".library-header");
  };
  const screenshot = (name) =>
    page.screenshot({ path: path.join(base, name + ".png") });
  const untranslated = async (target = page) =>
    target.evaluate(() => {
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      );
      const found = [];
      while (walker.nextNode()) {
        const node = walker.currentNode,
          text = node.textContent.trim();
        if (
          !/[\u3400-\u9fff]/.test(text) ||
          text.includes("한국어 책")
        )
          continue;
        const parent = node.parentElement;
        if (
          !parent?.getClientRects().length ||
          parent.closest(".epub-container,.reader-title,.toast,.subtitle-text")
        )
          continue;
        found.push(text);
      }
      return [...new Set(found)];
    });
  try {
    await launch();
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    assert.equal(await page.locator(".language-switcher").count(), 0);
    await page
      .getByRole("heading", { name: "All Books", exact: true })
      .waitFor();
    await app.evaluate(({ dialog }, source) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [source],
      });
    }, source);
    await page.getByRole("button", { name: "Add books", exact: false }).click();
    await page.waitForSelector(".book-card");
    await page
      .getByRole("heading", { name: "All Books", exact: true })
      .waitFor();
    await page
      .getByRole("button", { name: "Read 한국어 책", exact: true })
      .waitFor();
    assert.deepEqual(await untranslated(), []);
    const labels = await app.evaluate(({ Menu }) =>
      Menu.getApplicationMenu().items.map((item) => ({
        label: item.label,
        children: item.submenu?.items.map((child) => child.label),
      })),
    );
    assert.ok(
      labels.some(
        (item) => item.label === "Edit" && item.children.includes("Undo"),
      ),
    );
    await screenshot("library-en");
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    for (const tab of [
      "Cloud Library",
      "Mac Sync",
      "Formats",
      "Narration",
      "Desktop Subtitles",
      "Updates",
    ]) {
      // Tab names are taken from the same public UI used by readers.
      const tabs = page.locator(".settings-tabs button");
      const names = await tabs.allTextContents();
      const index = [
        "Cloud Library",
        "Mac Sync",
        "Formats",
        "Narration",
        "Desktop Subtitles",
        "Updates",
      ].indexOf(tab);
      await tabs.nth(index).click();
      await page.waitForTimeout(200);
      assert.deepEqual(
        await untranslated(),
        [],
        `${tab}: untranslated visible UI; tabs=${names}`,
      );
      if (index === 3) {
        for (const engine of [
          "Neural offline",
          "System offline",
          "Piper local",
          "Edge · Default",
        ]) {
          await page
            .locator(".engine-tabs")
            .getByRole("button", { name: engine, exact: true })
            .click();
          await page.waitForTimeout(150);
          assert.deepEqual(await untranslated(), [], engine);
        }
      }
      await screenshot("settings-en-" + index);
    }
    assert.equal(await page.locator(".language-switcher").count(), 0);
    await page
      .getByRole("button", { name: "Close settings", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Read 한국어 책", exact: true })
      .click();
    await page.waitForSelector(".epub-container iframe");
    await page.waitForTimeout(1200);
    const body = () =>
      page
        .locator(".epub-container iframe")
        .first()
        .contentFrame()
        .locator("body")
        .innerText();
    const before = await body();
    assert.ok(before.includes("한국어 본문은 그대로 유지합니다."));
    await page
      .getByRole("button", { name: "Read in full screen", exact: true })
      .waitFor();
    assert.equal(await body(), before);
    assert.deepEqual(await untranslated(), []);
    await screenshot("reader-en");
    for (const width of [800, 1280]) {
      await app.evaluate(
        ({ BrowserWindow }, width) =>
          BrowserWindow.getAllWindows()[0].setContentSize(width, 800),
        width,
      );
      const boxes = await page
        .locator(".reader-toolbar > *")
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const b = node.getBoundingClientRect();
            return { x: b.x, right: b.right, width: b.width };
          }),
        );
      for (let i = 1; i < boxes.length; i++)
        assert.ok(
          boxes[i].x >= boxes[i - 1].right - 1,
          "toolbar controls overlap",
        );
      assert.ok(boxes.at(-1).right <= width, "toolbar overflows");
      await screenshot("reader-en-" + width);
    }
    const created =
      app.windows().length < 2
        ? app.waitForEvent("window")
        : Promise.resolve(null);
    await page.evaluate(() => window.reader.showOverlay(true));
    const subtitle = (await created) || app.windows().find((p) => p !== page);
    assert.ok(subtitle);
    await subtitle
      .getByRole("button", { name: "Hide subtitles", exact: true })
      .waitFor();
    await page.evaluate(() =>
      window.reader.publish({
        text: "원문 자막 unchanged",
        playing: false,
        start: 0,
        length: 0,
      }),
    );
    assert.ok(
      (await subtitle.locator(".subtitle-text").innerText()).includes(
        "원문 자막 unchanged",
      ),
    );
    assert.deepEqual(await untranslated(subtitle), []);
    await page.evaluate(() => window.reader.showOverlay(false));
    await page.getByRole("button", { name: "Books", exact: true }).click();
    await page.locator("summary").first().click();
    await page
      .getByRole("button", { name: "Delete book…", exact: true })
      .click();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(await page.locator(".book-card").count(), 1);
    if (
      (await page.locator("details.book-menu").first().getAttribute("open")) ===
      null
    )
      await page.locator("summary").first().click();
    await page
      .getByRole("button", { name: "Delete book…", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Move to Recently Deleted", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Recently Deleted", exact: true })
      .click();
    await page.locator("summary").first().click();
    await page
      .getByRole("button", { name: "Restore book", exact: true })
      .click();
    await page.getByRole("button", { name: /^All Books/ }).click();
    await page
      .getByRole("button", { name: "Read 한국어 책", exact: true })
      .waitFor();
    await app.close();
    app = null;
    await launch();
    await page
      .getByRole("heading", { name: "All Books", exact: true })
      .waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    assert.equal(await page.locator(".language-switcher").count(), 0);
    assert.deepEqual(await untranslated(), []);
    await page
      .getByRole("button", { name: "Read 한국어 책", exact: true })
      .waitFor();
    assert.deepEqual(errors, []);
    results.push(
      "English-only UI and native menus; all settings tabs; unchanged book content; 800/1280px layouts; English reader and overlay; English delete/cancel/restore dialogs; English UI persists after restart",
    );
    console.log(JSON.stringify({ base, results }, null, 2));
  } catch (error) {
    if (page) await screenshot("failure").catch(() => {});
    throw error;
  } finally {
    if (app) await app.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
