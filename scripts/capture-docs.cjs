// Documentation images: real packaged UI, isolated library, original sample books.
// Browser plugin not available; Playwright controls Electron and renders SVG covers.
// Windows: node scripts/capture-docs.cjs
// Mac: CHAEK_DOCS_APP=/path/to/Chaek.app/Contents/MacOS/Chaek node scripts/capture-docs.cjs --mac
const { _electron: electron, chromium } = require("playwright");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const JSZip = require("jszip");
const { Library, atomicJson, json } = require("../desktop/library.cjs");
const mac = process.argv.includes("--mac");
const out = path.resolve("docs/assets/screenshots");
const samples = [
  [
    "A Walk Along the Coast",
    "Coast Editorial",
    "COASTAL NOTES",
    "#163b47",
    "#8dbfc0",
    "Essays",
  ],
  [
    "A City Through the Seasons",
    "Fang Zhi",
    "THE CITY IN SEASONS",
    "#b86442",
    "#f3cf86",
    "Essays",
  ],
  ["The Moon and Distant Journeys", "Xu Xinghe", "MOON / JOURNEYS", "#282b51", "#d3c2a1", "Fiction"],
  [
    "A Field Journal of Plants",
    "Greenfield Studio",
    "A FIELD JOURNAL",
    "#315442",
    "#bfc99a",
    "Nature",
  ],
  [
    "The Quiet Observatory",
    "River Lane",
    "ESSAYS ON ATTENTION",
    "#ded3b8",
    "#354d61",
    "Essays",
  ],
  [
    "Make Room for Reading",
    "Chaek Sample",
    "MAKE ROOM TO READ",
    "#803f49",
    "#f3bf9c",
    "Essays",
  ],
  [
    "Small Discoveries on the Road",
    "Chaek Sample",
    "TRAVEL FIELD NOTES",
    "#ceae77",
    "#384f5a",
    "Nature",
  ],
  [
    "Letters from the Hills",
    "Chaek Sample",
    "LETTERS FROM THE HILLS",
    "#566451",
    "#e3d7bc",
    "Essays",
  ],
  [
    "A Rainy Afternoon Café",
    "Chaek Sample",
    "A RAINY AFTERNOON",
    "#6d5144",
    "#e6caaa",
    "Fiction",
  ],
  ["Into the Green", "Chaek Sample", "INTO THE GREEN", "#203e37", "#c3d5b0", "Nature"],
  [
    "A Paper Universe",
    "Chaek Sample",
    "A PAPER UNIVERSE",
    "#404660",
    "#c3cde1",
    "Essays",
  ],
  ["Everyday Light", "Chaek Sample", "EVERYDAY LIGHT", "#d0b27c", "#3a494a", "Essays"],
  ["Distant Blue", "Chaek Sample", "A DISTANT BLUE", "#315c73", "#bfd8dd", "Fiction"],
  ["Reunited in Spring", "Chaek Sample", "SPRING, AGAIN", "#706d49", "#ebe1af", "Essays"],
];
const paragraphs = [
  "The coast was still asleep. A distant wind carried salt and the cool of night as we followed the embankment, slowing enough to hear waves fall against the stones.",
  "Travel does not always require a distant destination. A familiar path can look different in new light. Shadows beside the road, a flowerpot on a windowsill and a bakery opening its doors all deserve a moment of attention.",
  "I recorded the colors of the day in my notebook: a pale gray sky, blue-green water and the soft white of the old lighthouse wall. Words often keep what photographs miss—the temperature of the air, the feeling of waiting and a companion's passing remark.",
  "Reading is like walking. We do not need to reach the final page quickly. We can mark a favorite sentence, leave an idea beside it and continue at an unhurried pace. The path will still be there when we return.",
  "Clouds scattered in the afternoon as boats left the pier one by one. We read beneath the trees, occasionally looking up to notice the light moving across the day. Time had not stopped, but the afternoon felt a little wider.",
];
const chapters = [
  "Chapter 1 · Where the Sea Breeze Passes",
  "Chapter 2 · A Slower Afternoon",
  "Chapter 3 · Bringing the Landscape Home",
];
async function epub(title) {
  const z = new JSZip();
  z.file("mimetype", "application/epub+zip");
  z.file(
    "META-INF/container.xml",
    '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  z.file(
    "OPS/book.opf",
    `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">urn:chaek:docs:${title}</dc:identifier><dc:title>${title}</dc:title><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${chapters.map((_, i) => `<item id="c${i + 1}" href="c${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join("")}</manifest><spine>${chapters.map((_, i) => `<itemref idref="c${i + 1}"/>`).join("")}</spine></package>`,
  );
  z.file(
    "OPS/nav.xhtml",
    `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><ol>${chapters.map((c, i) => `<li><a href="c${i + 1}.xhtml">${c}</a></li>`).join("")}</ol></nav></body></html>`,
  );
  for (let i = 0; i < 3; i++)
    z.file(
      `OPS/c${i + 1}.xhtml`,
      `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${chapters[i]}</title></head><body><h1>${chapters[i]}</h1>${Array.from({ length: 12 }, () => paragraphs.map((p) => `<p>${p}</p>`).join("")).join("")}</body></html>`,
    );
  return z.generateAsync({ type: "nodebuffer" });
}
function pdf() {
  const stream =
    "0.96 0.95 0.91 rg 0 0 612 792 re f 0.18 0.29 0.35 rg 55 520 502 220 re f BT /F1 12 Tf 1 1 1 rg 80 700 Td (CHAEK / FIELD NOTES) Tj /F1 32 Tf 0 -65 Td (Small discoveries) Tj 0 -40 Td (on the road) Tj ET BT /F1 15 Tf 0.18 0.29 0.35 rg 70 460 Td (01  Look closely. Walk slowly.) Tj 0 -40 Td (02  Keep a notebook for the ordinary.) Tj 0 -40 Td (03  Leave a little time to read.) Tj /F1 11 Tf 0 -90 Td (Original demonstration document / Chaek documentation) Tj ET";
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let s = "%PDF-1.4\n",
    offsets = [0];
  for (const [i, o] of objs.entries()) {
    offsets.push(Buffer.byteLength(s));
    s += `${i + 1} 0 obj\n${o}\nendobj\n`;
  }
  const start = Buffer.byteLength(s);
  return Buffer.from(
    s +
      `xref\n0 ${offsets.length}\n0000000000 65535 f \n` +
      offsets
        .slice(1)
        .map((n) => `${String(n).padStart(10, "0")} 00000 n \n`)
        .join("") +
      `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`,
  );
}
async function main() {
  await fs.mkdir(out, { recursive: true });
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "chaek-docs-"));
  // Never reuse or modify an existing folder, even a previous demo.
  const root = mac
    ? path.join(base, "Chaek Demo")
    : await fs.mkdtemp("D:/Chaek Demo ");
  await fs.mkdir(root, { recursive: true });
  const user = path.join(base, "profile");
  await atomicJson(path.join(user, "config.json"), {
    settings: {
      mac: { mode: "reader", login: false, writeback: false },
      updates: { autoCheck: false, autoDownload: false },
      reading: { pageTurn: "none" },
      voice: { engine: "native", presetVersion: 2 },
    },
  });
  const lib = await new Library(path.join(base, "seed")).init();
  await lib.configure(root);
  const source = path.join(base, "sources");
  await fs.mkdir(source);
  const files = [];
  for (const [i, b] of samples.entries()) {
    const f = path.join(source, b[0] + (i === 6 ? ".pdf" : ".epub"));
    await fs.writeFile(f, i === 6 ? pdf() : await epub(b[0]));
    files.push(f);
  }
  const { imported } = await lib.import(files);
  // Code-authored SVGs rendered as PNG cover assets, no third-party book art.
  const browser = await chromium.launch({
    channel: mac ? "chrome" : "msedge",
    headless: true,
  });
  const coverPage = await browser.newPage({
    viewport: { width: 480, height: 720 },
    deviceScaleFactor: 1,
  });
  await fs.mkdir(path.join(root, "covers"), { recursive: true });
  for (const [i, id] of imported.entries()) {
    const [title, author, en, bg, fg, category] = samples[i];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="720" viewBox="0 0 480 720"><rect width="480" height="720" fill="${bg}"/><circle cx="${i % 2 ? 400 : 100}" cy="520" r="200" fill="${fg}" opacity=".28"/><path d="M-80 590 Q150 350 560 500 L560 800H-80Z" fill="${fg}" opacity=".4"/><path d="M-40 680 Q220 410 540 610" fill="none" stroke="${fg}" stroke-width="2"/><rect x="34" y="35" width="412" height="650" fill="none" stroke="${fg}" opacity=".45"/><text x="62" y="95" fill="${fg}" font-family="Segoe UI, sans-serif" font-size="14" letter-spacing="3">CHAEK · SAMPLE ${String(i + 1).padStart(2, "0")}</text><text x="60" y="190" fill="${fg}" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="${title.length > 12 ? 28 : 36}" font-weight="600">${title}</text><text x="62" y="235" fill="${fg}" font-family="Segoe UI, sans-serif" font-size="14" letter-spacing="2">${en}</text><text x="62" y="300" fill="${fg}" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="19">${author}</text><text x="62" y="651" fill="${fg}" font-family="Segoe UI, sans-serif" font-size="13" letter-spacing="3">ORIGINAL DEMO EDITION</text></svg>`;
    await coverPage.setContent(`<style>body{margin:0}</style>${svg}`);
    await coverPage.screenshot({
      path: path.join(root, "covers", id + ".png"),
    });
    const side = path.join(root, "catalog/extra", id + ".json");
    const record = await json(side);
    Object.assign(record.book, {
      author,
      collections: [category],
      cover: { path: `covers/${id}.png` },
    });
    await atomicJson(side, record);
    if (i !== 0 && i !== 6)
      await lib.save(id, {
        reading: {
          progress: [0, 0.28, 0.62, 0.15, 0.42, 0.85, 0, 0.09][i % 8],
        },
        status: { favorite: i < 3, want: i === 3, finished: i === 5 },
      });
  }
  await browser.close();
  lib.close();
  const app = await electron.launch({
    executablePath:
      process.env.CHAEK_DOCS_APP ||
      path.resolve("release/win-unpacked/Chaek.exe"),
    env: {
      ...process.env,
      READER_USER_DATA: user,
      READER_LIBRARY_ROOT: root,
      READER_MODELS_DIR: path.join(base, "models"),
    },
    timeout: 30000,
  });
  const errors = [];
  const captured = [];
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(12000);
    page.on("pageerror", (e) => {
      errors.push(e.stack);
      console.error(e.stack);
    });
    const win = await app.browserWindow(page);
    await win.evaluate((w) => w.setContentSize(1440, 960));
    await page.waitForSelector(".library-header");
    await page.waitForTimeout(1600);
    const shot = async (name) => {
      if (
        await page
          .getByRole("button", { name: "Dismiss notification", exact: true })
          .isVisible()
      )
        await page
          .getByRole("button", { name: "Dismiss notification", exact: true })
          .click();
      // epub.js currently responds to native window resizing after drawer layout changes.
      // Use a real window resize, leaving the final capture at the intended dimensions.
      if (await page.locator(".reader-drawer").isVisible()) {
        await win.evaluate((w) => w.setContentSize(1441, 960));
        await page.waitForTimeout(200);
        await win.evaluate((w) => w.setContentSize(1440, 960));
      }
      await page.waitForTimeout(650);
      const target =
        name.startsWith("settings-") ||
        ["mac-sync", "mac-updates", "delete-confirm"].includes(name)
          ? page.locator(".dialog")
          : page;
      await target.screenshot({
        path: path.join(out, name + ".png"),
        scale: "css",
      });
      captured.push(name);
      console.log(name);
    };
    const settings = () =>
      page.getByRole("button", { name: "Settings", exact: true }).click();
    const tab = (n) =>
      page
        .locator(".settings-tabs")
        .getByRole("button", { name: n, exact: true })
        .click();
    const close = () =>
      page.getByRole("button", { name: "Close settings", exact: true }).click();
    const captureOverlay = async () => {
      const created = app.waitForEvent("window");
      await page.evaluate(() => window.reader.showOverlay(true));
      const overlay = await created;
      await overlay.waitForSelector(".desktop-subtitle");
      const overlayWindow = await app.browserWindow(overlay);
      await overlayWindow.evaluate((w) => w.setContentSize(920, 180));
      // Explicit style demo, no synthesized speech or invented timing evidence.
      await page.evaluate(() =>
        window.reader.publish({
          text: "Reading is like walking. Slow down and notice the landscape around you.",
          start: 7,
          length: 4,
          playing: false,
          settings: {
            size: 30,
            color: "#ffffff",
            activeColor: "#ffaf50",
            background: 0.72,
            lines: 2,
            font: "sans-serif",
            outline: 2,
            align: "center",
            alwaysOnTop: true,
          },
        }),
      );
      await overlay.waitForTimeout(500);
      await overlay.screenshot({
        path: path.join(out, "desktop-subtitles.png"),
        scale: "css",
        omitBackground: true,
      });
      captured.push("desktop-subtitles");
      await page.evaluate(() => window.reader.showOverlay(false));
    };
    await page
      .locator(".sidebar")
      .getByRole("button", { name: /^All Books/ })
      .click();
    if (mac) {
      await shot("mac-library");
      await settings();
      await tab("Mac Sync");
      await shot("mac-sync");
      await tab("Updates");
      await shot("mac-updates");
    } else if (process.argv.includes("--overlay-only")) {
      await captureOverlay();
    } else {
      await shot("library-grid");
      await page.getByRole("button", { name: "List view", exact: true }).click();
      await shot("library-list");
      await page.getByRole("button", { name: "Grid view", exact: true }).click();
      await page.getByRole("textbox", { name: "Search books or authors" }).fill("Coast");
      await shot("library-search");
      await page.getByRole("button", { name: "Clear search" }).click();
      await page.locator(".book-menu summary").first().click();
      await shot("book-menu");
      await page.locator(".book-menu summary").first().click();
      await page
        .getByRole("button", { name: "Read " + samples[0][0], exact: true })
        .click();
      await page.waitForSelector(".epub-container iframe");
      await page
        .getByRole("button", { name: "Add bookmark", exact: true })
        .waitFor({ state: "visible" });
      await page.waitForTimeout(1800);
      await shot("reader-light");
      // Single page keeps all text visible beside an open drawer.
      await page
        .getByRole("button", { name: "Themes and settings", exact: true })
        .click();
      await page
        .getByRole("switch", { name: "Allow two-page spreads", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Themes and settings", exact: true })
        .click();
      await page.waitForTimeout(500);
      await page
        .getByRole("button", { name: "Contents and annotations", exact: true })
        .click();
      await shot("reader-contents");
      await page.getByRole("button", { name: "Close sidebar", exact: true }).click();
      await page
        .getByRole("button", { name: "Themes and settings", exact: true })
        .click();
      await shot("reader-themes");
      await page.getByRole("button", { name: "Focus theme", exact: true }).click();
      await page
        .getByRole("button", { name: "Themes and settings", exact: true })
        .click();
      await page.waitForTimeout(700);
      await shot("reader-dark");
      await page
        .getByRole("button", { name: "Themes and settings", exact: true })
        .click();
      await page.getByRole("button", { name: "Quiet theme", exact: true }).click();
      await page
        .getByRole("button", { name: "Themes and settings", exact: true })
        .click();
      await page.getByRole("button", { name: "Add bookmark", exact: true }).click();
      // Select actual EPUB text with the same DOM selection event used by epub.js.
      const frame = page
        .frames()
        .find((f) => f !== page.mainFrame() && f.url() !== "about:blank");
      if (frame) {
        await frame.evaluate(() => {
          const p = document.querySelector("p");
          if (!p) return;
          const r = document.createRange();
          r.setStart(p.firstChild, 0);
          r.setEnd(p.firstChild, Math.min(32, p.firstChild.length));
          const s = getSelection();
          s.removeAllRanges();
          s.addRange(r);
          document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
        });
      }
      await page.getByRole("textbox", { name: "Highlight note" }).waitFor();
      await page
        .getByRole("textbox", { name: "Highlight note" })
        .fill("Slow down and notice the details that usually go unseen.");
      await shot("reader-highlight");
      await page.getByRole("button", { name: "Highlight", exact: true }).click();
      await frame.evaluate(() => getSelection()?.removeAllRanges());
      await page.waitForTimeout(350);
      await page
        .getByRole("button", { name: "Contents and annotations", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Bookmarks and annotations", exact: true })
        .click();
      await shot("reader-bookmarks");
      await page.getByRole("button", { name: "Close sidebar", exact: true }).click();
      await page
        .getByRole("button", { name: "Search in book", exact: true })
        .click();
      await page
        .getByRole("textbox", { name: "Search in book", exact: true })
        .fill("lighthouse");
      await page.waitForTimeout(1000);
      await shot("reader-search");
      await page.getByRole("button", { name: "Close sidebar", exact: true }).click();
      const peer = await new Library(path.join(base, "peer")).init();
      await peer.configure(root);
      await peer.save(imported[0], {
        reading: { cfi: "epubcfi(/6/4[c2]!/4/2/1:0)", progress: 0.34 },
      });
      await page
        .getByRole("button", { name: "Continue reading", exact: true })
        .waitFor({ timeout: 15000 });
      await shot("reader-resume");
      await page.getByRole("button", { name: "Continue reading", exact: true }).click();
      await page.waitForFunction(() =>
        [...document.querySelectorAll("iframe")].some((f) =>
          f.contentDocument?.body?.textContent.includes(
            "Chapter 2 · A Slower Afternoon",
          ),
        ),
      );
      await page.waitForTimeout(1200);
      peer.close();
      await page.getByRole("button", { name: "Books", exact: true }).click();
      await page
        .getByRole("button", { name: "Read " + samples[6][0], exact: true })
        .click();
      await page.waitForSelector('canvas[aria-label="PDF page 1"]');
      await page.waitForTimeout(800);
      await shot("reader-pdf");
      await page.getByRole("button", { name: "Books", exact: true }).click();
      const target = page.locator(".book-card").filter({
        has: page.getByRole("button", {
          name: "Read " + samples[0][0],
          exact: true,
        }),
      });
      await target.locator("summary").click();
      await target
        .getByRole("button", { name: "Delete book…", exact: true })
        .click();
      await shot("delete-confirm");
      await page
        .getByRole("button", { name: "Move to Recently Deleted", exact: true })
        .click();
      await page
        .locator(".sidebar")
        .getByRole("button", { name: "Recently Deleted", exact: true })
        .click();
      await shot("recently-deleted");
      await page.locator(".book-menu summary").first().click();
      await shot("restore-book");
      await page.getByRole("button", { name: "Restore book", exact: true }).click();
      await page
        .locator(".sidebar")
        .getByRole("button", { name: /^All Books/ })
        .click();
      await settings();
      await tab("Library");
      await shot("settings-library");
      await tab("Formats");
      await shot("settings-formats");
      await tab("Narration");
      await shot("settings-voice");
      await page.getByRole("button", { name: "Neural offline", exact: true }).click();
      await shot("settings-models");
      await page
        .locator(".settings-content")
        .evaluate((e) => (e.scrollTop = e.scrollHeight));
      await shot("settings-model-downloads");
      await tab("Desktop Subtitles");
      await page
        .locator(".settings-content")
        .evaluate((e) => (e.scrollTop = 0));
      await shot("settings-subtitles");
      await tab("Updates");
      await shot("settings-updates");
      await close();
      await captureOverlay();
    }
    await fs.writeFile(
      path.join(base, "capture-result.json"),
      JSON.stringify(
        { platform: process.platform, root, out, captured, errors },
        null,
        2,
      ),
    );
    console.log(JSON.stringify({ base, captured: captured.length, errors }));
    if (errors.length) throw Error(errors.join("\n"));
  } finally {
    await app.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
