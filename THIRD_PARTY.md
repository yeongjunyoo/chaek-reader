# Third-party components

Chaek is an independent fork of [EveningStudy/books-plus](https://github.com/EveningStudy/books-plus). Chaek-authored and upstream Books+-authored source is distributed under the MIT License, with the original EveningStudy copyright retained in [LICENSE](LICENSE). Dependencies retain their own copyrights and terms; `package-lock.json` records exact npm versions. Electron includes Chromium, Node.js, and third-party notices in its distribution.

| Component | Upstream | License |
| --- | --- | --- |
| Electron | https://github.com/electron/electron | MIT and bundled notices |
| Node.js 24.13.0 | https://nodejs.org/ | MIT; official LICENSE packaged as `resources/node-runtime/NODE-LICENSE.txt` |
| React | https://github.com/facebook/react | MIT |
| epub.js | https://github.com/futurepress/epub.js | BSD-2-Clause |
| PDF.js | https://github.com/mozilla/pdf.js | Apache-2.0 |
| JSZip | https://github.com/Stuk/jszip | MIT or GPL; used under MIT |
| fast-xml-parser | https://github.com/NaturalIntelligence/fast-xml-parser | MIT |
| xmldom | https://github.com/xmldom/xmldom | MIT |
| Lucide | https://github.com/lucide-icons/lucide | ISC |
| Noto Sans KR | https://github.com/fontsource/fontsource/tree/main/fonts/variable/noto-sans-kr | SIL OFL-1.1; notice in `desktop/licenses/` |
| Noto Serif KR | https://github.com/fontsource/fontsource/tree/main/fonts/variable/noto-serif-kr | SIL OFL-1.1; notice in `desktop/licenses/` |
| marked | https://github.com/markedjs/marked | MIT |
| sanitize-html | https://github.com/apostrophecms/sanitize-html | MIT |
| ws | https://github.com/websockets/ws | MIT |
| Edge GEC helper | https://github.com/SchneeHertz/node-edge-tts/blob/master/src/drm.ts | MIT (adapted in `desktop/edge-gec.cjs`; notice in `desktop/licenses/`) |
| sherpa-onnx 2.0.4 | https://github.com/k2-fsa/sherpa-onnx/tree/v2.0.4 | Apache-2.0 and native component licenses |
| ONNX Runtime | https://github.com/microsoft/onnxruntime | MIT and third-party notices |
| espeak-ng | https://github.com/espeak-ng/espeak-ng | GPL-3.0-or-later |
| node-tar | https://github.com/isaacs/node-tar | ISC |
| unbzip2-stream | https://github.com/regular/unbzip2-stream | MIT |

Native license texts are retained under `desktop/licenses/` and packaged with the app. Upstream native sources and build instructions are at the linked repositories. Applicable GPL components retain their own terms and source-distribution requirements. The MIT License covers authored Chaek and upstream Books+ code, not all combined binaries.

Supertonic 3 downloads separately from a curated sherpa-onnx release asset with a pinned SHA-256. It is not committed or bundled. The archive retains its README and OpenRAIL-M LICENSE, and a copy is included at `desktop/licenses/supertonic-3-OpenRAIL-M.txt`.

- [Supertonic 3 model](https://huggingface.co/supertone-oss-archive/supertonic-3), [archived source](https://github.com/supertone-oss-archive/supertonic), [sherpa-onnx runtime guide](https://k2-fsa.github.io/sherpa/onnx/tts/all/Korean/supertonic-3-ko.html).
- Model weights use **BigScience OpenRAIL-M**, including Attachment A use restrictions. Selecting **Accept license & download** acknowledges those model terms. Do not present generated speech as a human recording; generated narration is identified as AI-generated in the model description and documentation.
- Only the ten fixed presets are exposed. Voice cloning and reference-audio upload are not included.
- Calibre is installed separately, invoked through `ebook-convert`, and not bundled. See [Calibre source](https://github.com/kovidgoyal/calibre).
- Microsoft voices and services follow their own terms; Edge access uses a third-party client.

Chaek is independent of Apple and Microsoft. Apple SD Gothic Neo is referenced only when already installed on macOS and is not extracted or redistributed. Noto Korean fonts are bundled under SIL OFL-1.1. No purchased books, user annotations, or personal cloud data are redistributed.

## Mac integration provenance

The Swift/Node Mac bridge ports the discovery, read-only SQLite backup, Apple-epoch normalization, EPUB package reconstruction, and source-stability design from [EveningStudy/books-icloud-exporter](https://github.com/EveningStudy/books-icloud-exporter) at commit `5f12ac48844d1700d8f619263232313baa75febd`. It is implemented in this repository rather than bundling its Python CLI. Apple Foundation, CoreServices/FSEvents, and SQLite are system frameworks/libraries; Apple Books and its private databases are not bundled. The CFI deep-link behavior is experimental and documented in [the development guide](docs/DEVELOPMENT.md#writing-reading-positions-back).
