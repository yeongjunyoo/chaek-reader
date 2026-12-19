// Synthetic Korean EPUB/PDF acceptance; isolated profile and library only.
const { _electron: electron } = require("playwright");
const fs = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
const JSZip = require("jszip");
const { Library, atomicJson, json } = require("../desktop/library.cjs");

async function koreanEpub() {
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip");
  zip.file(
    "META-INF/container.xml",
    '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  zip.file(
    "OPS/book.opf",
    '<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">urn:chaek:korean-acceptance</dc:identifier><dc:title>한글 EPUB 검증</dc:title><dc:creator>Chaek synthetic acceptance</dc:creator><dc:language>ko</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="c2.xhtml" media-type="application/xhtml+xml"/><item id="c3" href="c3.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/><itemref idref="c3"/></spine></package>',
  );
  zip.file(
    "OPS/nav.xhtml",
    '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="ko"><head><title>차례</title></head><body><nav epub:type="toc"><ol><li><a href="c1.xhtml">첫째 장</a></li><li><a href="c2.xhtml">둘째 장</a></li><li><a href="c3.xhtml">셋째 장</a></li></ol></nav></body></html>',
  );
  const markers = ["첫째_장_한글", "둘째_장_한글", "셋째_장_한글"];
  for (const i of [1, 2, 3]) {
    const paragraphs = Array.from(
      { length: 50 },
      (_, n) =>
        `<p>${i}장 ${n + 1}번 문단. 한글 렌더링은 조합과 받침, 줄 바꿈이 자연스러워야 합니다. 가나다라마바사 아자차카타파하. 값밟엇앉않. English와 한국어를 함께 표시합니다.</p>`,
    );
    if (i === 2)
      paragraphs[4] =
        "<p>한글고유검색어가 포함된 문단입니다. 검색 결과를 선택하면 이 장으로 이동해야 합니다.</p>";
    zip.file(
      `OPS/c${i}.xhtml`,
      `<html xmlns="http://www.w3.org/1999/xhtml" lang="ko"><head><title>${i}장</title></head><body><h1>${markers[i - 1]}</h1>${paragraphs.join("")}<p>작은따옴표 ‘한글’, 큰따옴표 “독서”, 줄임표 …를 확인합니다.</p></body></html>`,
    );
  }
  return zip.generateAsync({ type: "nodebuffer" });
}

const koreanPdfHtml = `<!doctype html><html lang="ko"><meta charset="utf-8"><style>@page{size:A4;margin:22mm}body{font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;color:#242424;font-size:16px;line-height:1.9}h1{font-size:30px}.page-two{break-before:page}</style><body><section><h1>한글 PDF 렌더링 검증</h1><p>이 문서는 Chaek에서 한글 PDF가 또렷하게 표시되고 검색되는지 확인하기 위한 합성 시험 문서입니다.</p><p>가나다라마바사 아자차카타파하. 값, 밟, 엇, 앉, 않처럼 받침이 있는 글자도 정확해야 합니다.</p><p>한글PDF고유검색어</p><p>영어 English, 숫자 0123456789와 한글이 한 단락에 함께 있어도 글자가 깨지면 안 됩니다.</p><p>작은따옴표 ‘한글’과 큰따옴표 “독서”, 줄임표 …, 물결표 ~도 확인합니다.</p></section><section class="page-two"><h1>둘째 쪽</h1><p>PDF의 페이지 이동과 현재 쪽 번호 저장이 정상적으로 동작해야 합니다.</p><p>둘째쪽한글위치저장</p></section></body></html>`;
async function writeKoreanPdf(app, destination) {
  const encoded = await app.evaluate(async ({ BrowserWindow }, html) => {
    const win = new BrowserWindow({
      show: false,
      webPreferences: { sandbox: true },
    });
    try {
      await win.loadURL(
        `data:text/html;base64,${Buffer.from(html).toString("base64")}`,
      );
      const bytes = await win.webContents.printToPDF({
        printBackground: true,
        pageSize: "A4",
      });
      return bytes.toString("base64");
    } finally {
      win.destroy();
    }
  }, koreanPdfHtml);
  await fs.writeFile(destination, Buffer.from(encoded, "base64"));
}

(async () => {
  await fs.mkdir(path.resolve(".qa"), { recursive: true });
  const base = await fs.mkdtemp(path.resolve(".qa/korean-ui-"));
  const root = path.join(base, "cloud");
  const user = path.join(base, "profile");
  await fs.mkdir(root);
  await atomicJson(path.join(user, "config.json"), {
    settings: {
      mac: { mode: "reader", login: false, writeback: false },
      reading: { pageTurn: "none" },
    },
  });
  const epub = path.join(base, "한글 EPUB 검증.epub");
  const pdf = path.join(base, "한글 PDF 검증.pdf");
  await fs.writeFile(epub, await koreanEpub());
  const remote = await new Library(path.join(base, "remote")).init();
  await remote.configure(root);
  const app = await electron.launch({
    ...(process.env.BOOKSPLUS_TEST_APP
      ? { executablePath: path.resolve(process.env.BOOKSPLUS_TEST_APP) }
      : { args: ["."] }),
    env: { ...process.env, READER_USER_DATA: user, READER_LIBRARY_ROOT: root },
    timeout: 30000,
  });
  const errors = [];
  const passed = [];
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.waitForSelector(".library-header");
    await writeKoreanPdf(app, pdf);
    await app.evaluate(({ dialog }, paths) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: paths,
      });
    }, [epub, pdf]);
    await page
      .getByRole("button", { name: "Add books", exact: false })
      .click();
    await page.waitForFunction(
      () => document.querySelectorAll(".book-card").length === 2,
    );
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    assert.equal(await page.locator(".brand strong").innerText(), "Chaek");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      ),
      false,
    );

    const firstCard = page.locator(".book-card").first();
    const flat = await firstCard.evaluate((card) => {
      const style = getComputedStyle(card);
      return {
        background: style.backgroundColor,
        border: style.borderTopWidth,
        shadow: style.boxShadow,
      };
    });
    assert.deepEqual(flat, {
      background: "rgba(0, 0, 0, 0)",
      border: "0px",
      shadow: "none",
    });
    await firstCard.hover();
    assert.equal(await firstCard.evaluate((card) => getComputedStyle(card).transform), "none");
    await firstCard.locator("summary").click();
    const menu = firstCard.locator(".book-menu[open] > div");
    await menu.waitFor();
    assert.equal(
      await menu.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const hit = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + 20,
        );
        return !!hit?.closest(".book-menu[open]");
      }),
      true,
      "book menu must not be occluded by another book",
    );
    await page.screenshot({ path: path.join(base, "book-menu.png") });
    await firstCard.locator("summary").click();
    passed.push("Card-free shelf, stable hover and unobscured book menu");

    await page.getByRole("button", { name: "List view", exact: true }).click();
    await page.screenshot({ path: path.join(base, "library-list.png") });
    await page.getByRole("button", { name: "Grid view", exact: true }).click();
    await page.screenshot({ path: path.join(base, "library.png") });
    passed.push("English Chaek library renders grid/list without horizontal overflow");
    const data = await page.evaluate(() => window.reader.load());
    const epubId = data.books.find((b) => b.format === "epub").id;
    const pdfId = data.books.find((b) => b.format === "pdf").id;
    const card = (title) =>
      page.getByRole("button", { name: "Read " + title, exact: true });
    const own = () =>
      json(path.join(user, "libraries", remote.libraryKey, "state-v1.json"), {
        books: {},
      });
    const frameText = () =>
      page.evaluate(() =>
        [...document.querySelectorAll(".epub-container iframe")]
          .map((f) => f.contentDocument?.body?.textContent || "")
          .join("\n"),
      );

    await card("한글 EPUB 검증").click();
    await page.waitForSelector(".epub-container iframe");
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".epub-container iframe")].some((f) =>
        f.contentDocument?.body?.textContent.includes("첫째_장_한글"),
      ),
    );
    await page.waitForTimeout(1200);
    assert.match(await frameText(), /가나다라마바사 아자차카타파하/);
    assert.match(await frameText(), /값밟엇앉않/);
    const typography = await page.evaluate(async () => {
      const doc = document.querySelector(".epub-container iframe").contentDocument;
      await doc.fonts.ready;
      const body = getComputedStyle(doc.body);
      const paragraph = getComputedStyle(doc.querySelector("p"));
      return {
        injectedRules: doc.querySelector('style[data-chaek-fonts="korean"]').textContent.length,
        loaded: [...doc.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
        fontFamily: body.fontFamily,
        platform: navigator.platform,
        fontSize: body.fontSize,
        lineHeight: paragraph.lineHeight,
        wordBreak: paragraph.wordBreak,
      };
    });
    assert.ok(typography.injectedRules > 10000);
    if (typography.platform.includes("Mac"))
      assert.match(typography.fontFamily, /Apple SD Gothic Neo/);
    else
      assert.ok(typography.loaded.some((family) => family.includes("Noto Sans KR Variable")));
    assert.equal(typography.fontSize, "19px");
    assert.equal(typography.wordBreak, "keep-all");
    assert.equal(
      await page.locator(".reader-toolbar").evaluate((toolbar) => getComputedStyle(toolbar).backdropFilter),
      "none",
    );
    await page.screenshot({ path: path.join(base, "epub-korean.png") });
    await page.getByRole("button", { name: "Themes and settings", exact: true }).click();
    await page.getByRole("combobox", { name: "Reading font", exact: true }).selectOption("serif");
    await page.waitForFunction(() => {
      const doc = document.querySelector(".epub-container iframe")?.contentDocument;
      return doc && [...doc.fonts].some((f) => f.family.includes("Noto Serif KR Variable") && f.status === "loaded");
    });
    await page.screenshot({ path: path.join(base, "epub-korean-serif.png") });
    await page.getByRole("combobox", { name: "Reading font", exact: true }).selectOption("apple");
    await page.getByRole("button", { name: "Themes and settings", exact: true }).click();
    passed.push("Korean EPUB glyphs, bundled iframe fonts, mixed scripts and solid reader toolbar render");

    await page.getByRole("button", { name: "Search in book", exact: true }).click();
    const search = page.getByRole("textbox", { name: "Search in book", exact: true });
    await search.fill("한글고유검색어");
    const hit = page
      .locator(".book-search button")
      .filter({ hasText: "한글고유검색어" })
      .first();
    await hit.waitFor();
    await hit.click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".epub-container iframe")].some((f) =>
        f.contentDocument?.body?.textContent.includes("둘째_장_한글"),
      ),
    );
    await page.getByRole("button", { name: "Search in book", exact: true }).click();
    passed.push("Korean EPUB full-text search and CFI navigation reach chapter 2");

    await page.getByRole("button", { name: "Add bookmark", exact: true }).click();
    await page.waitForTimeout(800);
    assert.equal(Object.values((await own()).books[epubId].marks).length, 1);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(1200);
    const saved = (await own()).books[epubId].reading;
    assert.ok(saved?.cfi);
    await page.getByRole("button", { name: "Books", exact: true }).click();
    await card("한글 EPUB 검증").click();
    await page.waitForSelector(".epub-container iframe");
    await page.waitForTimeout(800);
    assert.match(await frameText(), /둘째_장_한글|한글고유검색어/);
    passed.push("Korean EPUB bookmark, page position save and reopen");

    await page.getByRole("button", { name: "Books", exact: true }).click();
    await card("한글 PDF 검증").click();
    await page.waitForSelector('canvas[aria-label="PDF page 1"]');
    await page.waitForTimeout(1000);
    const ink = await page.locator("canvas").evaluate((canvas) => {
      const ctx = canvas.getContext("2d");
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 16) {
        if (pixels[i] < 180 && pixels[i + 1] < 180 && pixels[i + 2] < 180)
          count++;
      }
      return count;
    });
    assert.ok(ink > 1000, "PDF canvas must contain substantial rendered text");
    await page.screenshot({ path: path.join(base, "pdf-korean.png") });
    await page.getByRole("button", { name: "Search in book", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Search in book", exact: true })
      .fill("한글PDF고유검색어");
    await page
      .locator(".book-search button")
      .filter({ hasText: "한글PDF고유검색어" })
      .first()
      .waitFor();
    await page.getByRole("button", { name: "Search in book", exact: true }).click();
    await page.keyboard.press("ArrowRight");
    await page.waitForSelector('canvas[aria-label="PDF page 2"]');
    await page.waitForTimeout(1000);
    assert.equal((await own()).books[pdfId].reading.page, 2);
    passed.push("Korean PDF canvas, Unicode text search, page turn and page persistence");
    assert.deepEqual(errors, []);
    const result = { base, passed, errors };
    await fs.writeFile(
      path.join(base, "result.json"),
      JSON.stringify(result, null, 2),
    );
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await app.close();
    remote.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
