# Chaek Development Guide

[Back to README](../README.md) · [User guide](GUIDE.md)

This document is for contributors building Chaek, testing desktop behavior, packaging releases, or working with its interoperable library format. Readers only need the [user guide](GUIDE.md).

Chaek is an independent fork of [EveningStudy/books-plus](https://github.com/EveningStudy/books-plus). Upstream history and the EveningStudy MIT copyright are retained. The independent Chaek release series starts at **0.1.0**; version numbers in the format notes below describe inherited Books+ protocols, not Chaek application releases.

- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [Tests](#tests)
- [Library format](#library-format)
- [Reading records and synchronization](#reading-records-and-synchronization)
- [macOS and Apple Books implementation](#macos-and-apple-books-implementation)
- [Packaging and releases](#packaging-and-releases)
- [Documentation assets](#documentation-assets)

## Getting started

Install Node.js 24 or later and npm. macOS also requires Xcode Command Line Tools to compile the Swift native bridge. Windows system integration uses the included PowerShell and .NET interfaces and needs no additional SDK.

```sh
npm ci            # Install dependencies
npm run dev       # Start Vite and Electron
npm test          # Unit and protocol tests
npm run build     # Type-check and build the frontend
npm start         # Start Electron with the built frontend
```

`npm run dev:web` starts only the web UI. File access, speech, desktop subtitles, and other Electron features are unavailable in that mode.

Useful environment variables:

| Variable | Purpose |
| --- | --- |
| `READER_USER_DATA` | Use an isolated application profile |
| `READER_LIBRARY_ROOT` | Override the library directory |
| `READER_MODELS_DIR` | Override the local voice-model directory |

Fresh profiles use `%APPDATA%\Chaek` on Windows and `~/Library/Application Support/Chaek` on macOS. Voice models, converted books, and audio caches remain local and do not synchronize with the library.

## Project structure

```text
src/                  React interface
  components/         Library, settings, subtitle windows, and other UI
  reader/             EPUB/PDF readers and page animations
  speech/             Read-aloud controls
desktop/              Electron main process
  main.cjs            Entry point
  library.cjs         Library I/O and sync merging
  shelf.cjs           Multiple folders, plain-directory scanning, and routing
  formats.cjs         Format conversion
  speech.cjs          System, Edge, and local-model narration
  edge-client.cjs     Edge online speech client
  models.cjs          Local voice-model downloads and management
  apple-books.cjs     Apple Books integration on macOS
  cloud-files.*       Windows Cloud Files placeholder integration
  updates.cjs         In-app updates
  macos/              Swift native bridge
scripts/              Development, acceptance, and documentation scripts
tests/                Unit and protocol tests
design/               Design files and icons
```

## Tests

| Command | Coverage |
| --- | --- |
| `npm test` | Unit and protocol tests |
| `npm run test:sources` | Multiple-source merging, real CBZ paging, source filtering, import destination, and restart recovery |
| `npm run test:desktop` | Real Electron UI continuation flow |
| `npm run test:korean` | Self-contained Korean EPUB/PDF rendering, search, bookmarks, persistence, flat-shelf and menu-occlusion acceptance |
| `npm run test:mac` | Packaged macOS acceptance: Dock, menu bar, subtitles, system speech, and sync |
| `npm run test:providers` | Simulated provider directories on one machine; not a substitute for real two-computer sync |

`test:desktop` accepts a packaged application path through `BOOKSPLUS_TEST_APP`. `test:mac` uses isolated directories under `.qa/` and synthetic Apple Books data, not the developer's personal library. `BOOKSPLUS_TEST_LOGIN=1` additionally registers and removes a login item.

`scripts/` also contains two-host, real-cloud-provider, and installed-update tests (`test-two-host.cjs`, `test-cloud-*.cjs`, and `test-update-install.cjs`). These require separately prepared machines and configuration. Never commit private paths, addresses, or credentials.

## Library format

The inherited Books+ 0.6.0 `config.json` stores the local `sources` list and `importSourceId`. `root` remains the sole Apple Books synchronization directory. An inherited 0.5.0 configuration migrates on first launch to one source while retaining its device ID, progress, and caches.

Each source has independent library state. Additional sources receive source-prefixed UI IDs so equal names or book IDs from different directories cannot overwrite each other. The Apple Books synchronizer receives only the library associated with the current `root`.

### Plain folders

The first time a plain folder is added, Chaek writes `.booksplus-folder.json` containing version 1 and a `libraryId`. It recursively scans supported files using directory listings and file attributes; it does not read entire books merely to display the shelf or move originals.

For plain folders:

- Book IDs derive from the SHA-256 of the relative path. Moving or renaming a file creates a new ID.
- Hidden directories, symbolic links, and reserved internal directories (`content`, `catalog`, `reader-state`, `records`, `covers`, `notes`, `unvalidated-books`, and `node_modules`) are skipped to avoid duplicate indexing and link escapes.
- Plain directories and existing `catalog.json`/`library.json` libraries may be added together.
- Originals and `reader-state/` stay in their own source directories. Removing a source changes only local configuration.
- A cloud folder must synchronize `.booksplus-folder.json` and `reader-state/`; wait for them before adding that folder on another device.
- An unavailable directory reports the reason and retains its in-session catalog cache. Scheduled writes do not recreate a disconnected root.
- Write access is required.

The names `.booksplus-folder.json`, `booksplus-bridge`, `booksplus-convert-v1`, and the `BOOKSPLUS_*` test variables are retained as compatibility identifiers. They do not indicate that the application is still branded Books+.

### Managed library layout

Newly imported books use the managed `content` plus `catalog/extra` protocol. A managed library remains an ordinary folder; Chaek relies on a cloud provider's desktop client to transport it.

```text
Library/
  catalog.json                          # Primary catalog, single writer
  catalog/extra/<book-id>.json          # One file per client-imported book
  content/<book-id>/<sha256>.<ext>      # Original book content, unchanged
  content/<book-id>/images/...          # Images referenced by HTML/Markdown
  covers/<book-id>/<revision>.jpg       # Cover, ideally 320 px wide and <3 MB
  reader-state/v1/devices/<uuid>.json   # Per-device reading records
```

Legacy `Books Export` directories (`library.json`, `books/`, and `records/`) remain readable and are not rewritten. `catalog.json` takes precedence over `library.json`; `catalog/extra/` is merged in either case.

### Catalog

```json
{
  "version": 2,
  "libraryId": "955cb49f-dd75-4c63-b8db-36db0e8a7535",
  "books": [
    {
      "id": "stable-book-uuid",
      "title": "Example",
      "author": "Author",
      "addedAt": "2026-10-23T10:00:00.000Z",
      "collections": ["Fiction"],
      "content": {
        "path": "content/stable-book-uuid/<sha256>.epub",
        "revision": "<sha256>",
        "sha256": "<64 lowercase hex characters>"
      },
      "cover": { "path": "covers/stable-book-uuid/<revision>.jpg" }
    }
  ]
}
```

- `libraryId` is shared by every device using the library. It is limited to 100 ASCII letters, digits, hyphens, and underscores.
- A book `id` must be unique and stable. Apple Books exports use `asset_id`; titles and paths are not stable managed-library IDs.
- Paths are relative to the library root. Absolute paths, `..` escapes, and links pointing outside the library are rejected.
- `revision` should be the original file's SHA-256. A mismatch reported when opening a book indicates incomplete or inconsistent synchronization; Chaek does not overwrite the original.

### Import a book

The client writes content and images first, then atomically publishes `catalog/extra/<id>.json`:

```json
{
  "version": 2,
  "book": {
    "id": "new-uuid",
    "title": "Example",
    "author": "Author",
    "content": {
      "path": "content/new-uuid/<sha256>.txt",
      "revision": "<sha256>",
      "sha256": "<sha256>"
    },
    "collections": [],
    "addedAt": "2026-10-23T10:00:00.000Z"
  }
}
```

Every import receives a random UUID so multiple devices do not compete for the same file. Clients do not modify `catalog.json` or `library.json` during import.

### Conversion and caches

TXT, Markdown, HTML, FB2, and Calibre conversion results are local-only caches. Cache keys include the source hash, book ID, encoding, and conversion protocol version (currently `booksplus-convert-v1`). Different Calibre versions may produce incompatible EPUB CFIs, so converted documents fall back to percentage-based position recovery across devices.

### On-demand download and space release

Browsing reads JSON, file attributes, and small covers rather than opening EPUB or PDF content. Content is read when the user opens a book or requests offline retention.

Releasing local space uses:

- **Windows Cloud Files:** `CfGetPlaceholderInfo` for status and `CfOpenFileWithOplock` with `CfDehydratePlaceholder` for release.
- **macOS iCloud Drive:** Foundation for upload status and `FileManager.evictUbiquitousItem` after a conflict-free upload. Other File Provider implementations are unsupported.
- **Ordinary synchronized folders:** no local deletion fallback. Deleting a file could propagate that deletion to the cloud.

Books currently being read, pinned offline, pinned by the system, still uploading, or in conflict are not released.

## Reading records and synchronization

Each device writes only `reader-state/v1/devices/<uuid>.json`. Readers merge every device's file, avoiding a shared lock and cross-device overwrites.

```json
{
  "version": 1,
  "deviceId": "generated-uuid",
  "updatedAt": "2026-10-23T12:00:00.000Z",
  "books": {
    "book-id": {
      "reading": {
        "contentRevision": "<content revision>",
        "cfi": "epubcfi(/6/4!/4/2/1:0)",
        "progress": 0.25,
        "narration": { "spine": 1, "index": 12, "href": "chapter.xhtml" },
        "originDeviceId": "generated-uuid",
        "updatedAt": "2026-10-23T12:00:00.000Z"
      },
      "status": {
        "favorite": true,
        "want": false,
        "finished": false,
        "updatedAt": "2026-10-23T11:50:00.000Z"
      },
      "lifecycle": { "deleted": false, "updatedAt": "2026-10-25T12:00:00.000Z" },
      "marks": {
        "mark-uuid": {
          "id": "mark-uuid",
          "type": "highlight",
          "cfi": "epubcfi(/6/4!/4/2/1,:0,:5)",
          "text": "Selected text",
          "note": "Optional note",
          "deleted": false,
          "updatedAt": "2026-10-23T11:50:00.000Z"
        }
      }
    }
  }
}
```

PDF records use one-based `page` instead of `cfi`. `progress` ranges from 0 to 1.

### Merge rules

- `reading`, `preferences`, `status`, and `lifecycle` merge independently. The object with the latest `updatedAt` wins as a whole; fields are not merged individually.
- Each entry in `marks` merges independently by UUID. `deleted: true` is a tombstone and must be retained.
- Equal timestamps are resolved by comparing sorted-object JSON strings and selecting the lexicographically greater value, producing deterministic results on every device.
- Timestamps use UTC ISO 8601 with milliseconds. Incorrect device clocks can change conflict outcomes.
- Unknown file versions are skipped. A corrupt file reports an error without preventing other devices' files from being read.
- If `contentRevision` differs from current content, stale CFI, page, and narration positions are discarded and only percentage progress is restored. Annotations remain, but their positions may no longer match.

### Deletion

The inherited Books+ 0.5.0 format introduced `lifecycle`. Deletion writes `deleted: true`; restoration writes a newer `deleted: false`. Older reading or favorite updates cannot resurrect a deleted book. Books+ 0.4.0 and earlier ignore this field, so every device participating in deletion sync must support lifecycle records. Current Chaek releases support them.

### Writes and refresh

- Write a local backup to `libraries/<library-hash>/state-v1.json` before writing the cloud device file. Both use temporary-file-plus-rename atomic replacement.
- If cloud-folder writing fails, retain the local backup and retry every 30 seconds.
- Reload every five seconds in the reader, when the window gains focus, and before opening a book. A newer position for an open book displays **Continue** rather than forcing navigation.
- Position restoration, indexing, and layout changes do not create reading progress. Actual page turns and narration do.
- Local `observed-v1.json` records the latest observed state so a provider temporarily omitting files or returning stale versions cannot move progress backward. It is not uploaded.

### Local profile data

```text
<userData>/
  config.json                         Device ID, library paths, speech and subtitle settings
  libraries/<library-hash>/
    state-v1.json                     Local reading-record backup
    observed-v1.json                  Latest observed state
    downloads.json  covers/  converted/
```

Voice models, audio caches, offline pins, and window positions are device-local. Never place `userData` in a synchronized folder: copying its device ID would make two computers write the same device record.

## macOS and Apple Books implementation

`Chaek.app` includes the resident Swift helper `booksplus-bridge`, whose source is `desktop/macos/BooksBridge.swift`. The helper watches file changes and reads Apple Books data. Electron manages the menu bar, login item, and synchronization schedule. Users do not need Swift or Xcode installed.

The integration exchanges data through an ordinary synchronized library folder. It does not use a private Apple Books iCloud API, and it does not provide unrestricted iCloud or DRM synchronization.

### Read Apple Books

- Watch the Books document directory, shared container, iCloud document directory, and selected library. Coalesce events for 1.5 seconds and perform a supplemental scan every 30 seconds. Restart a crashed helper automatically.
- Open SQLite databases with `SQLITE_OPEN_READONLY` and copy them into memory through backup, including committed WAL content. Read only columns required for catalog, collections, positions, and annotations. Never write the databases or export account information.
- Export only DRM-free EPUB and PDF. Repackage EPUB with fixed ZIP timestamps and member ordering so repeated exports have stable hashes. Report audiobooks, `.ibooks`, corrupt files, and encrypted books as unsupported.
- Write content to `content/<asset-id>/<sha256>.<ext>` before publishing `catalog/extra/<asset-id>.json`. Catalog entries include `appleBooks.publisherDeviceId`, identifying their sole publisher.
- Apple Books acts as an independent virtual device with its own UUID and writes only its own device record.

Container discovery, epoch conversion, and EPUB reconstruction were ported from `books-icloud-exporter`; its Python program is not bundled. See [THIRD_PARTY.md](../THIRD_PARTY.md#mac-integration-provenance).

### Match cloud books to Apple Books

A cloud import's UUID differs from an Apple Books asset ID. Establish a mapping as follows:

1. For EPUB, calculate a content fingerprint from every ZIP member's path and content, sorted by path, excluding timestamps and Apple-added files.
2. If exactly one matching Apple Books item exists, map it directly. EPUB identifiers are only hints; titles are not mapping keys.
3. Otherwise log the attempt and import with `open -a Books <file>`. Command success alone is insufficient: confirm only when a later read finds matching content.
4. If confirmation takes more than two minutes, expose the reason and allow retry. Multiple identical matches suspend automatic selection for manual resolution.

Mappings, import logs, and the virtual device's local backup are separated by `libraryId` under `libraries/<library-hash>/apple-books/sync.json`.

### Writing reading positions back

Only EPUBs with the same content revision support writeback, using `ibooks://assetid/<asset-id>#epubcfi(...)` to ask Apple Books to navigate. This behavior is experimental and best-effort. PDF pages, percentage-only positions, annotations, and finished status never write back.

- Record the target and original timestamp locally before navigation. Completion requires a later read showing that Apple Books saved the target CFI. Confirmation retains the cloud record's original timestamp instead of creating new reading progress.
- While awaiting confirmation, pause position export for that book to prevent feedback loops.
- Apple Books often saves only the CFI at the start of a page and may flush it only after the book window closes. Mark this as needing confirmation so the user can inspect, confirm, retry, or cancel.
- Defer automatic navigation while Books is in the foreground. A user-selected **Continue in Books** action is exempt.

The link format comes from local experimentation and is not an Apple-supported API. Future Apple Books releases may change it. The research script is `scripts/research/apple-books-writeback.py`.

### Login item and permissions

Login items use Electron's `mainAppService` (SMAppService) and are not registered in development mode. Reading Apple Books requires the user to grant Full Disk Access in System Settings. During development, macOS may attribute that permission to the terminal instead of Chaek.

## Packaging and releases

```sh
npm run package:win                 # Windows installer and portable executable
npm run package:mac                 # macOS .app, compiling the Swift helper first
npm run package:mac:dmg             # macOS DMG and update ZIP
node scripts/verify-release.cjs      # Artifact names, sizes, SHA-512, and blockmaps
```

Artifacts are written to `release/`. The package prehooks download the official Node 24.13.0 runtime for the target, verify the published SHA-256, and place it in `build/node-runtime/` for local neural speech. The runtime is not committed. The macOS minimum is 13.5 to match that runtime.

| Platform | Required publication files |
| --- | --- |
| Windows | `Chaek-Setup-x.y.z-x64.exe`, `Chaek-x.y.z-x64.exe`, `latest.yml`, and `.blockmap` files |
| macOS arm64 | `Chaek-x.y.z-arm64.dmg`, `Chaek-x.y.z-arm64.zip`, `latest-mac.yml`, and `.blockmap` files |

The three user-facing downloads are the Windows installer, Windows portable executable, and macOS DMG. The macOS ZIP and update metadata are auxiliary updater artifacts. Missing `latest*.yml` or the macOS ZIP prevents in-app update discovery. Never rename or replace published files without regenerating their metadata and checksums.

The package/npm name is `chaek-reader`, the repository is `yeongjunyoo/chaek-reader`, and the Electron app ID is `com.github.yeongjunyoo.chaek`.

### Signing

Windows packages are currently unsigned. macOS packages use ad-hoc signing (`mac.identity` is `-` in `package.json`). Formal macOS distribution requires a Developer ID identity and notarization configuration. macOS automatic update installation remains disabled until properly signed.

Only Apple Silicon has been built upstream. Intel builds require matching Electron and native dependencies plus an x64 helper. `BOOKSPLUS_ARCH=x64` changes only the Swift compilation target.

### Release checklist

- Test an in-app upgrade on a real machine with an older installed version; verify the library, progress, and settings survive.
- Confirm documentation matches the actual signing, update, and release behavior.
- Run `node scripts/check-docs.cjs`.

## Documentation assets

Documentation screenshots and diagrams are generated by scripts:

```sh
node scripts/capture-docs.cjs    # Capture a real packaged application
node scripts/draw-docs.cjs       # Draw diagrams
node scripts/check-docs.cjs      # Check links, images, and anchors
```

The capture script uses a temporary profile and a new sample library. It does not read personal books or connect to a cloud provider. Sample titles, covers, and text are original upstream content distributed with the project under MIT.

- Windows uses `release/win-unpacked/Chaek.exe` by default and requires a D: drive for the sample library plus Microsoft Edge.
- macOS requires Chrome for sample-cover rendering and an explicit application path:

```sh
BOOKSPLUS_DOCS_APP='/absolute/path/Chaek.app/Contents/MacOS/Chaek' node scripts/capture-docs.cjs --mac
```

Captured screenshots are not pixel-edited afterward. When updating diagrams, preserve their SVG structure and keep visible labels and accessible titles in English.
