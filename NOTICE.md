# Notice

**Apex LLM** — Copyright (c) 2026 Prashant Chataut. All rights reserved.

This repository is **source-available, not open source**. It is licensed under the
[PolyForm Strict License 1.0.0](LICENSE): you may read it and run it for personal or
noncommercial purposes, but you may **not** distribute it, modify it, or build new works
from it, and you may not use it commercially. Contact the owner through GitHub for any
other permission. Earlier revisions published under the MIT License before this notice
remain available under MIT to those who already received them; every revision from the
relicensing commit onward is covered only by the PolyForm Strict License.

Use of the code, text, designs, screenshots, icons and documentation in this repository
to train, fine-tune, or evaluate machine-learning models is not permitted without written
permission.

## Third-party software

Apex LLM builds on open-source software that stays under its own licenses. Those licenses
are **not** replaced by the license above, and their notices must be preserved by anyone
who receives them from their original authors.

| Component | License |
|---|---|
| llama.cpp / wllama (GGUF runtime) | MIT |
| Tauri, `@tauri-apps/api` | MIT or Apache-2.0 |
| Next.js, React, React DOM | MIT |
| Hugging Face Transformers.js | Apache-2.0 |
| Framer Motion | MIT |
| KaTeX | MIT |
| Mermaid | MIT |
| PDF.js (`pdfjs-dist`) | Apache-2.0 |
| PptxGenJS | MIT |
| qrcode | MIT |
| Tailwind CSS | MIT |
| Rust crates (tokio, axum, reqwest, serde, ...) | MIT and/or Apache-2.0, see `Cargo.lock` |
| Gradle wrapper | Apache-2.0 |

Language models that users download on their own (Qwen, Gemma, LFM2, Whisper, Moonshine and
others) are **not** part of this repository and are governed by their publishers' licenses.
Free, keyless inference endpoints that the app can call belong to their respective operators
and are used under their terms.
