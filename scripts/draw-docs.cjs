// Code-authored documentation diagrams. No screenshots are modified.
const fs = require("node:fs");
const path = require("node:path");
const dir = path.resolve(__dirname, "../docs/assets/diagrams");
fs.mkdirSync(dir, { recursive: true });
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
function text(x, y, s, size = 20, fill = "#263a41", weight = 400) {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}">${esc(s)}</text>`;
}
function box(x, y, w, h, title, lines, color = "#ffffff", tag) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${color}" stroke="#d9e0de"/>${tag ? text(x + 24, y + 35, tag, 13, "#b6652f", 600) : ""}${text(x + 24, y + (tag ? 74 : 43), title, 23, "#263a41", 600)}${lines.map((s, i) => text(x + 24, y + (tag ? 112 : 80) + i * 31, s, 17, "#53646a")).join("")}`;
}
function arrow(x1, y1, x2, y2, both = false) {
  return `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#ec842e" stroke-width="2.5" fill="none" marker-end="url(#arrow)"${both ? ' marker-start="url(#back)"' : ""}/>`;
}
function save(name, title, subtitle, body, h = 540) {
  fs.writeFileSync(
    path.join(dir, name + ".svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${h}" viewBox="0 0 1200 ${h}" role="img" aria-labelledby="title desc"><title id="title">${esc(title)}</title><desc id="desc">${esc(subtitle)}</desc><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#ec842e"/></marker><marker id="back" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M10 0L0 5L10 10Z" fill="#ec842e"/></marker></defs><rect width="1200" height="${h}" rx="24" fill="#f6f7f3"/><g font-family="Segoe UI, PingFang SC, Microsoft YaHei, sans-serif">${text(40, 55, title, 29, "#263a41", 600)}${text(40, 91, subtitle, 17, "#63736f")}${body}${text(40, h - 22, "CHAEK  /  0.1.0 DOCUMENTATION DIAGRAM", 12, "#7d8883", 500)}</g></svg>`,
  );
}
save(
  "sync-overview",
  "One cloud library across Windows and Mac",
  "Chaek saves and merges reading data; your cloud client transfers it between computers.",
  box(
    40,
    135,
    305,
    205,
    "Windows · Chaek",
    ["Import, read, bookmark and annotate", "Keep local backups", "Write to the local sync folder"],
    "#ffffff",
    "01 / READER",
  ) +
    box(
      447,
      135,
      306,
      205,
      "The same cloud library",
      [
        "Books + catalog + small covers",
        "reader-state reading records",
        "iCloud / OneDrive / Google Drive",
      ],
      "#fff4e8",
      "02 / CLOUD CLIENT TRANSFER",
    ) +
    box(
      855,
      135,
      305,
      205,
      "macOS · Chaek",
      [
        "Connect a local copy of the library",
        "Read new records as they arrive",
        "Choose Continue reading to resume",
      ],
      "#ffffff",
      "03 / ANOTHER READER",
    ) +
    arrow(356, 233, 435, 233, true) +
    arrow(765, 233, 843, 233, true) +
    box(
      40,
      375,
      1120,
      108,
      "Optional: Apple Books bridge on Mac",
      [
        "Export DRM-free EPUB / PDF files and records; matching EPUB revisions can update positions with page alignment checks.",
      ],
      "#eaf0eb",
    ),
  550,
);
save(
  "delete-restore",
  "Delete and restore: what happens?",
  "Use Chaek 0.1.0 on every device; older clients may not hide deleted books.",
  box(
    40,
    140,
    325,
    200,
    "Active library",
    ["Books appear in the library", "Progress, bookmarks and annotations remain available"],
    "#ffffff",
    "01 / NORMAL READING",
  ) +
    box(
      438,
      140,
      325,
      200,
      "Recently Deleted",
      ["Deletion state syncs with the library", "Original files and reading records are kept"],
      "#fff4e8",
      "02 / DELETE AND CONFIRM",
    ) +
    box(
      835,
      140,
      325,
      200,
      "Restore to the library",
      ["More options → Restore book", "Restoration also syncs"],
      "#ffffff",
      "03 / RESTORE ANY TIME",
    ) +
    arrow(377, 240, 425, 240) +
    arrow(775, 240, 823, 240) +
    box(
      40,
      380,
      1120,
      112,
      "Need to save disk space?",
      [
        "Use Free up local space or your cloud client's on-demand downloads. Deleting a catalog entry does not remove book content or Apple Books originals.",
      ],
      "#eaf0eb",
    ),
  560,
);
save(
  "update-flow",
  "From update check to continued reading",
  "You confirm installation after download; reading progress is saved first.",
  box(
    40,
    145,
    248,
    180,
    "Check the version",
    ["Settings → Updates", "Automatic checks are optional"],
    "#ffffff",
    "01 / CHECK",
  ) +
    box(
      330,
      145,
      248,
      180,
    "Download and verify",
    ["Manual or automatic download", "Checksum failure blocks installation"],
      "#ffffff",
      "02 / DOWNLOAD",
    ) +
    box(
      620,
      145,
      248,
      180,
    "Save and restart",
    ["Confirm installation", "The app exits after saving"],
      "#fff4e8",
      "03 / INSTALL",
    ) +
    box(
      910,
      145,
      250,
      180,
    "Continue reading",
    ["Reopen the new version", "Settings and reading records are kept"],
      "#ffffff",
      "04 / READ",
    ) +
    arrow(295, 235, 322, 235) +
    arrow(585, 235, 612, 235) +
    arrow(875, 235, 902, 235) +
    box(
      40,
      365,
      545,
      130,
      "Windows",
      [
        "Installed builds apply updates; portable builds migrate to installed builds.",
        "Upgrading from an older build without an updater requires manual installation.",
      ],
      "#eaf0eb",
    ) +
    box(
      615,
      365,
      545,
      130,
      "macOS candidate builds",
      [
        "Locally signed builds only check versions and open the releases page.",
        "Automatic installation requires Developer ID and production signing.",
      ],
      "#eaf0eb",
    ),
  565,
);
save(
  "data-locations",
  "Which data syncs, and what stays local?",
  "Do not place Chaek's entire application configuration directory in cloud storage.",
  box(
    40,
    145,
    535,
    260,
    "Cloud library",
    [
      "Original book files and companion images",
      "Catalog, collections and small covers",
      "Reading positions, bookmarks, annotations and deletion state",
      "Each device writes only its own reading snapshot",
    ],
    "#fff4e8",
    "SHARED / CLOUD CLIENT TRANSFER",
  ) +
    box(
      625,
      145,
      535,
      260,
    "Local data on each computer",
    [
      "Configuration and independent device identity",
      "Progress backups waiting to reach the cloud folder",
      "Voice models, audio, conversion and cover caches",
      "Window positions, offline pins and observed state",
    ],
    "#ffffff",
    "INDEPENDENT / NOT UPLOADED",
    ) +
    text(
      42,
      458,
      "Saved to the cloud folder means the local write completed; check your cloud client for upload status.",
      20,
      "#53646a",
    ),
  525,
);
console.log("Generated 4 SVG diagrams.");
