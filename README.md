<div align="center">

<img src="design/icon.svg" width="112" alt="Chaek">

# Chaek

**A calm, capable desktop reader for Windows and macOS.**

Chaek is an independent, English-language fork of [Books+](https://github.com/EveningStudy/books-plus). It combines a folder-based library, comfortable EPUB and PDF reading, bookmarks and notes, read-aloud voices, and floating desktop subtitles. An optional macOS companion bridge can exchange DRM-free books and reading data with Apple Books through an ordinary cloud-synced folder.

The interface is English-only. Its visual direction uses open cover shelves and list rows, flat separators, and a solid spruce-green accent—not card-based shelves, glassmorphism, or glow effects.

[![Release](https://img.shields.io/github/v/release/yeongjunyoo/chaek-reader?include_prereleases&label=release&color=e87822)](https://github.com/yeongjunyoo/chaek-reader/releases)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-262422)
[![License](https://img.shields.io/badge/license-MIT-8c8986)](LICENSE)

[Download](https://github.com/yeongjunyoo/chaek-reader/releases) · [User guide](docs/GUIDE.md) · [FAQ](docs/GUIDE.md#faq) · [Development](docs/DEVELOPMENT.md)

<br>

<img src="docs/assets/screenshots/library-grid.png" alt="Chaek library" width="880">

</div>

## Read your way

- **One shelf, many folders:** combine local folders and desktop-synced iCloud Drive, OneDrive, or Google Drive folders. No Chaek account or server is required.
- **Flexible typography:** six themes; adjustable fonts, size, spacing, and brightness; single- or two-page layouts; paged or scrolling reading; optional page animations.
- **Bookmarks, highlights, and notes:** annotate EPUB text, search within a book, and jump through its table of contents. PDFs support search and bookmarks, but not text highlights yet.
- **More than EPUB:** open PDF, KEPUB, TXT, Markdown, HTML, FB2, CBZ, and CBT. With [Calibre](https://calibre-ebook.com/download) installed, convert MOBI, AZW3, DOCX, RTF, and other supported formats.
- **Korean reading scenario:** Korean-language DRM-free EPUBs and text-based PDFs are supported test scenarios for the redesign. Actual rendering depends on each document's fonts, markup, and construction; complex or scanned PDFs may need different fonts or OCR and are not guaranteed to render perfectly.

<table>
  <tr>
    <td><img src="docs/assets/screenshots/reader-light.png" alt="Two-page reading"></td>
    <td><img src="docs/assets/screenshots/reader-dark.png" alt="Dark reading theme"></td>
  </tr>
  <tr>
    <td align="center"><sub>Two-page reading</sub></td>
    <td align="center"><sub>Dark theme</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screenshots/reader-themes.png" alt="Theme and typography settings"></td>
    <td><img src="docs/assets/screenshots/reader-bookmarks.png" alt="Bookmarks and notes"></td>
  </tr>
  <tr>
    <td align="center"><sub>Themes and typography</sub></td>
    <td align="center"><sub>Bookmarks and notes</sub></td>
  </tr>
</table>

## Listen with desktop subtitles

Choose online Microsoft Edge voices, offline system voices, or downloadable local neural models such as ZipVoice, Pocket TTS, and Kitten. Local models run on the CPU and keep book text on your computer. Adjust speed, volume, sleep timer, and automatic page turns.

Read-aloud subtitles can float in a transparent, always-on-top window while you use another app. Customize their appearance, lock the window to let clicks pass through, and control playback without returning to the reader.

<p align="center">
  <img src="docs/assets/screenshots/desktop-subtitles.png" alt="Chaek desktop subtitles" width="720">
</p>

> [!NOTE]
> Edge online voices send the current and next sentence to Microsoft's speech service. System voices and local models do not send book text to Chaek or a Chaek server.

## Apple Books on macOS

Keep using Apple Books on your Mac. Chaek includes a companion bridge that reads Apple Books data and synchronizes supported content through a normal folder handled by your cloud provider's desktop client. It does **not** use a private Apple Books iCloud API or provide full iCloud synchronization.

- **Import and export:** DRM-free EPUBs and PDFs can move between Apple Books and the designated Chaek library folder.
- **Covers:** EPUB cover images and rendered first-page PDF covers sync as small separate files. Browsing does not download the book body just to display a cover.
- **Reading positions:** positions export from Apple Books. For the same EPUB content revision, writing a position back is experimental and best-effort; Apple Books may align only to the start of a page and require confirmation.
- **Annotations:** bookmarks, highlights, notes, and finished status export from Apple Books, but do not write back.
- **PDF limitation:** PDF reading positions export from Apple Books, but PDF positions and annotations never write back.
- **Unsupported content:** DRM-protected books, `.ibooks`, and audiobooks are not supported.
- **Your data stays separate:** Chaek opens Apple Books databases read-only and never modifies them. Deleting a book in Chaek does not delete the original from Apple Books.

The macOS app may need Full Disk Access to read Apple Books data. See [Mac and Apple Books](docs/GUIDE.md#mac-and-apple-books) for setup and limitations.

## Sync through your own cloud folder

Chaek reads and writes local files; your cloud provider's desktop client performs uploads and downloads. iCloud Drive, OneDrive, and Google Drive were tested upstream between Windows and macOS. Other providers that expose a locally synchronized folder should work similarly, but have not all been tested. Web-only storage is not enough.

Only the one folder designated for Apple Books participates in that integration. Other library folders remain ordinary reading libraries.

<p align="center">
  <img src="docs/assets/diagrams/sync-overview.svg" alt="Chaek synchronization through a cloud folder" width="720">
</p>

## Install

Download the current release from [Releases](https://github.com/yeongjunyoo/chaek-reader/releases):

| Platform | File |
| --- | --- |
| Windows installer | `Chaek-Setup-x.y.z-x64.exe` |
| Windows portable | `Chaek-x.y.z-x64.exe` |
| macOS Apple Silicon | `Chaek-x.y.z-arm64.dmg` |

1. Open **Settings → Library** and add a local or cloud-synced folder.
2. Add books with **Add books**, or use an existing compatible library.
3. Select a cover to start reading. Progress and annotations save automatically.

The Windows builds are currently unsigned, so SmartScreen may warn you. Fresh installations store application settings in `%APPDATA%\Chaek` on Windows and `~/Library/Application Support/Chaek` on macOS. The macOS build requires macOS 13 or later; see the [user guide](docs/GUIDE.md#install) for signing and update details.

## Build from source

Requires Node.js 24 or later and npm. macOS also requires Xcode Command Line Tools for the native Apple Books bridge.

```sh
npm ci
npm run dev
```

For packaging, tests, environment variables, and the interoperable library format, see [DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Privacy

Chaek has no account system or application server. Books and reading history remain on your computers and in the cloud folder you choose. Cloud transfer is handled by your provider. Online Edge narration is the exception described above: the sentences being narrated are sent to Microsoft.

## License and attribution

Chaek is released under the [MIT License](LICENSE), retaining the original **Copyright (c) 2026 EveningStudy** notice and adding the Chaek contributors. This project is an independent fork of [EveningStudy/books-plus](https://github.com/EveningStudy/books-plus); upstream history and attribution are preserved.

Third-party libraries, voice models, and Calibre retain their own licenses. See [THIRD_PARTY.md](THIRD_PARTY.md). Chaek is not affiliated with Apple or Microsoft. Book titles, covers, and text in the documentation screenshots are sample content created for the upstream project.
