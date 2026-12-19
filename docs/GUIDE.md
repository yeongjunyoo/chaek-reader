# Chaek User Guide

[Back to README](../README.md) · [Development](DEVELOPMENT.md)

This guide covers installation, libraries, reading, cloud-folder synchronization, Apple Books integration, read-aloud, updates, and troubleshooting.

- [Install](#install)
- [First steps](#first-steps)
- [Organize your library](#organize-your-library)
- [Read](#read)
- [Sync between computers](#sync-between-computers)
- [Mac and Apple Books](#mac-and-apple-books)
- [Read aloud](#read-aloud)
- [Desktop subtitles](#desktop-subtitles)
- [Delete and restore books](#delete-and-restore-books)
- [Offline reading and disk space](#offline-reading-and-disk-space)
- [Updates](#updates)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Formats](#formats)
- [FAQ](#faq)

## Install

Download a release from [yeongjunyoo/chaek-reader](https://github.com/yeongjunyoo/chaek-reader/releases):

| System | File | Notes |
| --- | --- | --- |
| Windows | `Chaek-Setup-x.y.z-x64.exe` | Installer with in-app updates |
| Windows portable | `Chaek-x.y.z-x64.exe` | Runs without installation |
| macOS Apple Silicon | `Chaek-x.y.z-arm64.dmg` | Open the DMG and drag Chaek to Applications |

Release installations do not require Node.js, Python, or Calibre. Calibre is optional and only needed for additional conversion formats. macOS 13.5 or later is required.

> [!WARNING]
> Windows binaries are currently unsigned, so SmartScreen may display a warning. macOS builds use local ad-hoc signing and are not notarized; macOS may block the first launch. Do not describe either build as fully signed or notarized.

**Windows:** run the installer, or launch the portable executable directly. Portable mode does not make settings portable: fresh installations store them in `%APPDATA%\Chaek`, not beside the executable.

**macOS:** drag Chaek into **Applications** and launch it there. On first launch, choose **Reader only** if you do not want Apple Books integration. The other modes are described under [Mac and Apple Books](#mac-and-apple-books).

![The macOS library](assets/screenshots/mac-library.png)

## First steps

Chaek's interface is English-only.

### Choose a library

A library is an ordinary folder containing books and reading data.

1. Open **Settings → Library → Add folder…**.
2. Add one or more local or cloud-synced folders. Plain folders are scanned recursively for supported formats without moving their original files. Existing compatible libraries can also be added.
3. Use **Library source → All folders** to combine sources or filter the shelf to one folder. CBZ and CBT comics may live in a separate folder.
4. Select only one **Apple Books sync folder**. Other folders do not participate in Apple Books integration. Sync mode and permissions remain under **Mac Sync**.
5. Choose the **Default destination for added books**. When the shelf is filtered to a folder, new imports use that folder.

Removing a folder only removes that source from the current device. It does not delete books, progress, or annotations; add the folder again to restore its shelf entries. Select a different Apple Books sync folder before removing the current one.

Plain folders need write access for their `.booksplus-folder.json` identity file and `reader-state/` records. These compatibility names are intentional. On another computer, add the same folder after those files have synchronized. Keep relative book paths stable: moving or renaming an original changes its path-based identity.

![Multiple library folders](assets/screenshots/library-folders.png)

### Add books

Select **Add books** in the library and choose one or more files. Chaek copies imported books into the selected library and leaves the source files unchanged. Importing the same book twice creates two independent entries. Select a cover to begin reading.

![The library after importing books](assets/screenshots/library-grid.png)

## Organize your library

The sidebar provides **Recent**, **Want to read**, **All books**, **Finished**, **PDF**, **Favorites**, and **Recently deleted**. Existing collections appear under **My collections**.

Search by title or author, sort by recent activity, title, author, or progress, and switch between the open cover shelf and list rows. Hover over a book and open **…** to favorite it, add it to Want to read, mark it finished, keep it offline, or delete it.

<table>
  <tr>
    <td><img src="assets/screenshots/library-list.png" alt="Library list view"></td>
    <td><img src="assets/screenshots/library-search.png" alt="Searching the library"></td>
  </tr>
  <tr>
    <td align="center"><sub>List view</sub></td>
    <td align="center"><sub>Search by title or author</sub></td>
  </tr>
</table>

## Read

Open a cover to enter the reader. Turn pages with **← →** or **PageUp / PageDown**, drag the progress bar to jump, and select **Books** to return to the library. Your position saves automatically.

### Typography and layout

Select **Aa** to change theme, font, font size, line height, letter spacing, paragraph spacing, and brightness. Choose single- or two-page layout, paged or scrolling mode, and curl, slide, fade, or no page-turn animation.

**Apple SD Gothic Neo** uses the installed macOS family and falls back to bundled Noto Sans KR on Windows. **Noto Sans Korean** and **Noto Serif Korean** are bundled on both platforms. **Book default** preserves the EPUB's own font declarations. Korean text avoids breaks inside words where possible.

<table>
  <tr>
    <td><img src="assets/screenshots/reader-themes.png" alt="Theme and typography controls"></td>
    <td><img src="assets/screenshots/reader-dark.png" alt="Dark reading theme"></td>
  </tr>
  <tr>
    <td align="center"><sub>Theme and typography controls</sub></td>
    <td align="center"><sub>Dark theme</sub></td>
  </tr>
</table>

### Contents, search, and annotations

- Open **Contents & notes** to jump between chapters.
- Use the magnifying glass to search the current book.
- Select the bookmark icon to save the current position.
- In EPUBs, select text, optionally add a note, and choose **Highlight**.
- Open **Contents & notes → Bookmarks & notes** to revisit or delete annotations.

### PDF and Korean documents

PDFs retain their original page layout and support search, bookmarks, and read-aloud when a text layer is present. PDF text highlighting is not currently supported. Scanned PDFs require OCR in another tool before search or narration can work.

Korean-language DRM-free EPUBs and text-based PDFs are supported reading and test scenarios. The bundled Korean fonts do not require a separate font download. EPUB markup, embedded fonts, PDF font mappings, scans, and complex layouts vary; Chaek does not guarantee perfect rendering for every PDF.

![Reading a PDF](assets/screenshots/reader-pdf.png)

## Sync between computers

Chaek does not upload or download files itself. Your cloud provider's desktop client does that. Chaek only reads and writes the provider's local synchronized folder, so there is no cloud account to enter in Chaek.

![Chaek synchronization through a cloud folder](assets/diagrams/sync-overview.svg)

### Set up synchronization

1. Install the same cloud provider's desktop client on both computers and sign in to the same provider account.
2. On the first computer, create a folder such as `Chaek Library` in the synchronized drive and add it in **Settings → Library**.
3. Wait for that folder to appear on the second computer.
4. On the second computer, add **the same synchronized library folder**. Its absolute path may differ.
5. Add a book, wait for the provider to finish syncing, and open the library on the other computer.

> [!IMPORTANT]
> Do not create a separate empty library on each computer and expect Chaek to merge them. Folders with the same display name are not automatically the same library.

If available, enable **Always keep on this device** for `catalog.json`, `catalog/`, and `reader-state/`. These files are small and keeping them local makes library updates more reliable. Book content may remain online-only.

Chaek checks for new reading records about every five seconds. If an open book advances on another computer, choose **Continue** to jump to the newer position or **Stay here** to keep the current page. A closed book opens at the latest known position. When conflicting offline edits occur, the later timestamp wins, so keep system clocks accurate.

| Provider | Status |
| --- | --- |
| iCloud Drive | Tested upstream between Windows and macOS |
| OneDrive | Tested upstream; restarting a stuck client queue may help |
| Google Drive | Tested upstream with the desktop client |
| Dropbox, Nutstore, Syncthing, similar tools | Expected to work through local folders; not individually tested |
| Web-only storage | Unsupported; a local synchronized folder is required |

Writing to a local folder does not mean the provider has finished uploading it. Sync speed and conflict handling depend on that provider.

### Avoid these mistakes

- Do not synchronize Chaek's application settings directory. Each computer needs its own device identity.
- Do not synchronize only book files. Progress lives in `reader-state/` and must travel with the library.
- An older `Books Export` directory can be added as a compatible library; Chaek does not rewrite its legacy files.

## Mac and Apple Books

The macOS app includes a companion bridge for Apple Books. It uses an ordinary cloud-synced library folder; it does not call a private Apple Books iCloud API and is not a full iCloud replacement.

Choose a mode under **Settings → Mac Sync**:

| Mode | Behavior |
| --- | --- |
| **Reader only** | Use the reader without accessing Apple Books |
| **Sync only** | Run the menu-bar companion without a Dock icon |
| **Both** | Use the reader and background companion; closing the window keeps sync running, and ⌘Q quits |

### Enable Apple Books integration

1. Install Chaek in **Applications**.
2. Select a cloud-synced library folder. Never select Apple Books' own private data folders.
3. Choose **Sync only** or **Both**.
4. If requested, enable Chaek under **System Settings → Privacy & Security → Full Disk Access**, then restart Chaek.
5. Optionally enable **Sync at login** and approve the macOS login item.

The first sync may take time. The sync panel reports unavailable downloads, a busy Apple Books database, and other status details.

### What synchronizes

| Content | Apple Books → Chaek | Chaek → Apple Books |
| --- | --- | --- |
| DRM-free EPUB and PDF books | Supported | Supported; may be imported into Apple Books |
| EPUB and rendered PDF first-page covers | Supported as separate small images | Apple Books generates its own cover on import |
| EPUB reading position | Supported | Experimental, best-effort; same content revision only |
| PDF reading position | Supported | Not supported |
| Bookmarks, highlights, notes, finished status | Supported | Not supported |
| Deletion in Chaek | Affects Chaek only | Never deletes the Apple Books original |
| DRM-protected books, `.ibooks`, audiobooks | Unsupported | Unsupported |

Writing back an EPUB position may bring Apple Books to the foreground. Disable **Send position to Apple Books automatically** and use **Continue in Books** manually if preferred.

Apple Books sometimes saves only the CFI at the start of a page instead of the exact paragraph. In that case the sync panel marks the position as needing confirmation. Inspect it in Apple Books, then confirm, retry, or cancel.

> [!NOTE]
> EPUB position writeback uses an undocumented `ibooks://` deep-link behavior discovered through local experimentation. Future Apple Books versions may change it. iPhone and iPad synchronization have not been tested. PDF positions and all annotations remain one-way exports.

## Read aloud

Open **Settings → Narration**, choose Korean or English, select an engine and voice, and press play in the reader. Adjust speed, volume, sleep timer, and automatic page turning.

| Engine | Use case | Book text sent elsewhere? |
| --- | --- | --- |
| **Online** | Microsoft Korean and English neural voices | Yes: the current and next sentence go to Microsoft |
| **Local neural** | Supertonic 3 on this computer | No; downloading the model requires internet |
| **System** | Voices already installed on the computer | No |

### Download the local model

1. Select **Local neural**.
2. Under **Download local models**, review the OpenRAIL-M license and use restrictions, then select **Accept license & download**.
3. Choose one of ten preset voices and use **Preview voice**. The first sentence may take longer to initialize.

Supertonic 3 is approximately 123 MiB and supports Korean and English on the CPU with 1, 2, or 4 threads. The model remains on this computer and is not synchronized. Generated narration is AI-generated; the OpenRAIL-M license and use restrictions apply. The upstream project is archived, so Chaek uses a pinned sherpa-onnx model asset rather than claiming ongoing upstream support.

## Desktop subtitles

Open **Settings → Desktop subtitles**, configure font, size, colors, outline, background opacity, alignment, and one to four lines, then select **Show desktop subtitles**.

Drag or resize the transparent always-on-top window. Lock it to allow mouse clicks to pass through. Hover over it for pause, previous-sentence, and next-sentence controls.

![Desktop subtitles](assets/screenshots/desktop-subtitles.png)

## Delete and restore books

Deletion is reversible and does not remove the underlying file.

1. Open a book's **…** menu and choose **Delete book…**.
2. Confirm **Move to Recently deleted**.
3. To restore it, open **Recently deleted**, then choose **… → Restore book**.

The file, progress, and notes are retained, so deletion does not free disk space. The Apple Books original is never affected. Permanent deletion is not currently offered. Deletion state synchronizes between clients that support lifecycle records; legacy Books+ versions before 0.5.0 ignore it.

![Delete and restore behavior](assets/diagrams/delete-restore.svg)

## Offline reading and disk space

Cloud-backed book files may download when first opened. Before going offline, choose **… → Download and keep offline**.

By default, Chaek can release local copies of books not opened for seven days while retaining their cloud copies. Change or disable this interval under **Settings → Library**. Books being read, kept offline, not yet uploaded, or reporting conflicts are not released.

Automatic release is supported for Windows Cloud Files providers such as OneDrive and iCloud for Windows, and for iCloud Drive on macOS. For other providers, manage online-only state in their own client. Never delete a local file from an ordinary synchronized folder merely to save space; the provider may synchronize that deletion.

![Shared and local data locations](assets/diagrams/data-locations.svg)

## Updates

Use **Settings → Software update** to check manually or enable automatic checks and downloads. Chaek asks before saving, restarting, and installing an update.

- **Windows installer:** supports in-app updates.
- **Windows portable:** updating converts it to the installed version while retaining settings.
- **macOS:** currently announces new releases; download and replace the app manually until properly signed automatic installation is available.
- **Very old upstream versions:** if no update page exists, install a current release manually once.

Updates do not modify the library or application settings.

![The update flow](assets/diagrams/update-flow.svg)

## Keyboard shortcuts

On macOS, use **⌘** instead of **Ctrl**.

| Action | Shortcut |
| --- | --- |
| Turn page | ← → or PageUp / PageDown |
| Play / pause in reader | Space |
| Play / pause globally | Ctrl + Shift + Space |
| Show / hide subtitles | Ctrl + Shift + D |
| Lock / unlock subtitles | Ctrl + Shift + L |
| Close panel / go back | Esc |

## Formats

| Handling | Formats |
| --- | --- |
| Open directly | EPUB, KEPUB, PDF |
| Built-in conversion | TXT, Markdown, HTML, FB2 |
| Comics | CBZ, CBT |
| With Calibre | MOBI, AZW, AZW3, PRC, DOCX, ODT, RTF, LIT, PDB, DJVU, CHM, CBR, CB7, and more |

- Conversion happens when a book opens. Results stay in the local cache and originals remain unchanged.
- TXT detection supports UTF-8, UTF-16, and GB18030. If text is garbled, choose the encoding manually and reopen it.
- Local images referenced by HTML and Markdown are imported, up to 15 MB each and 80 MB total. Remote images and scripts are not loaded.
- Comics may contain up to 3,000 pages, with images up to 30 MB each. A single file may be up to 512 MB.
- Install [Calibre](https://calibre-ebook.com/download) separately. Chaek can locate `ebook-convert` under **Settings → Formats**, or you can specify its path.
- Legacy Word `.doc` files and DRM-protected books are unsupported.

## FAQ

<details>
<summary><b>Another computer does not receive books or progress</b></summary>

1. Check that the cloud client is running, signed in, and not paused or queued. Chaek does not upload files itself.
2. Confirm both computers use the same library, not separate folders with the same name.
3. Wait for book content, `catalog.json`, and `reader-state/` to synchronize.
4. Return to Chaek or use its refresh control.
5. For an open book, look for the **Continue** banner; Chaek does not force a page jump.
6. Check both system clocks.

Do not delete `reader-state/` or copy the application settings directory between computers while troubleshooting.

</details>

<details>
<summary><b>A cover appears, but the book does not open</b></summary>

The cover and catalog may arrive before the content. Confirm the book has finished downloading in the cloud client. MOBI, AZW3, DOCX, and similar formats require Calibre. For garbled TXT, reopen it with a different encoding.

</details>

<details>
<summary><b>EPUB text is clipped after opening the sidebar</b></summary>

This upstream-known layout issue can sometimes be resolved by slightly resizing the window or closing the sidebar and reopening the book.

</details>

<details>
<summary><b>Deleting a book did not free space</b></summary>

Recently deleted retains the file. Release the local copy from the book menu or use the cloud client's online-only control instead.

</details>

<details>
<summary><b>Releasing local space does not work</b></summary>

A plain local folder has no cloud copy to retain. Books being read, kept offline, still uploading, or in conflict cannot be released. On macOS, automatic release supports only iCloud Drive; use other providers' own clients.

</details>

<details>
<summary><b>Read-aloud produces no sound</b></summary>

Check the output device and volume. Edge voices require internet and may occasionally fail at Microsoft's service. Local models must finish downloading, and their first sentence may initialize slowly. Use a voice that supports the book's language. Scanned PDFs and comics have no text to narrate unless OCR is applied externally.

</details>

<details>
<summary><b>Desktop subtitles cannot be seen or clicked</b></summary>

Enable **Show desktop subtitles** or press **Ctrl + Shift + D**. If clicks pass through, unlock with **Ctrl + Shift + L**. The settings preview demonstrates styling; live subtitles appear when narration starts.

</details>

<details>
<summary><b>Apple Books integration does nothing on macOS</b></summary>

Confirm the mode is not **Reader only**, Chaek is in **Applications**, and Full Disk Access is enabled. Restart Chaek after changing permissions. Check the sync panel for pending downloads or a busy Apple Books database.

</details>

<details>
<summary><b>Checking for updates fails</b></summary>

Check internet access and GitHub availability, then retry. A failed check does not prove the app is current. Visit [Releases](https://github.com/yeongjunyoo/chaek-reader/releases) directly if needed.

</details>

<details>
<summary><b>Where is data stored?</b></summary>

| Data | Location |
| --- | --- |
| Books, catalog, progress, notes | The library folder you selected |
| Fresh Windows profile | `%APPDATA%\Chaek` |
| Fresh macOS profile | `~/Library/Application Support/Chaek` |
| Voice models and conversion caches | Local application storage; not synchronized |

After reinstalling or moving computers, add the existing cloud library again after it finishes synchronizing. Do not copy the settings profile between devices. Progress that has not uploaded still exists only on the old computer.

</details>

### Report a problem

Open an [issue](https://github.com/yeongjunyoo/chaek-reader/issues) with the Chaek version, operating system, cloud provider, book format, and reproduction steps. Screenshots are helpful. Never include account credentials, passwords, or private library contents.
