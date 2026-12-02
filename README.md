<p align="center"><img src="web-showcase/public/favicon.svg" width="96" alt="Apex LLM logo"></p>

<h1 align="center">Apex LLM</h1>

<p align="center"><b>On-Device Local AI Runner and Pocket Studio for Android.</b><br>Offline GGUF models, bring-your-own-key cloud models, PDF and math studio, PowerPoint generation, live web previews and voice. Native Rust core.</p>

<p align="center">
  <a href="https://github.com/prashantchataut/apex-llm-android/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/prashantchataut/apex-llm-android?style=flat-square&color=09090B&labelColor=09090B"></a>
  <img alt="Android 8.0+" src="https://img.shields.io/badge/Android-8.0%2B-09090B?style=flat-square">
  <img alt="arm64-v8a" src="https://img.shields.io/badge/ABI-arm64--v8a-09090B?style=flat-square">
  <img alt="Rust core" src="https://img.shields.io/badge/core-Rust-09090B?style=flat-square">
  <img alt="GGUF" src="https://img.shields.io/badge/models-GGUF-09090B?style=flat-square">
  <a href="LICENSE"><img alt="License: PolyForm Strict 1.0.0" src="https://img.shields.io/badge/license-PolyForm%20Strict%201.0.0-09090B?style=flat-square&labelColor=09090B"></a>
</p>

<p align="center">
  <a href="https://prashantchataut.github.io/apex-llm-android/">Website</a> ·
  <a href="https://github.com/prashantchataut/apex-llm-android/releases/latest">Download APK</a> ·
  <a href="ARCHITECTURE.md">Architecture</a> ·
  <a href="https://prashantchataut.github.io/apex-llm-android/llms.txt">llms.txt</a>
</p>

## Install

**[Apex-LLM-v2.0.0-arm64-release.apk](https://github.com/prashantchataut/apex-llm-android/releases/download/v2.0.0/Apex-LLM-v2.0.0-arm64-release.apk)** (signed, arm64, Android 8.0 and newer, `versionCode 20`).

1. Open the link on your phone and download the APK.
2. Allow "install unknown apps" for your browser if asked, then open the file.
3. Launch Apex LLM, open **Models** and tap **Get** on a starter model. After the one-time download everything runs offline.

Updates arrive inside the app with a progress bar and the system installer. The same interface runs in the browser at the [web studio](https://prashantchataut.github.io/apex-llm-android/app/).

<table><tr>
<td align="center"><img src="docs/qa/v190/mobile-390x844-picker-ondevice.png" width="170" alt="Home"><br><sub>Home</sub></td>
<td align="center"><img src="docs/qa/v190/mobile-412x915-picker-custom.png" width="170" alt="Model picker with Claude Opus pinned on top"><br><sub>Model picker</sub></td>
<td align="center"><img src="docs/qa/v180/03-byok-key.png" width="170" alt="Add your own key"><br><sub>Your own key</sub></td>
<td align="center"><img src="docs/qa/v180/04-quota.png" width="170" alt="Web demo limit"><br><sub>Web demo limit</sub></td>
<td align="center"><img src="docs/qa/v180/06-opus-reply.png" width="170" alt="Claude 4 Opus reply with collapsed thinking trace"><br><sub>Opus reply</sub></td>
</tr></table>

## What it does

| Feature | Details |
|---|---|
| **Offline local models** | Run quantized GGUF models on the phone through a Rust core (llama.cpp backend). No account, no network after download. |
| **Flagship models, your key** | **Claude 4 Opus**, **Claude 3 Opus** and Claude 4 Sonnet are pinned at the top of the model picker. GPT-4.5, GPT-4.1, o3, o4-mini, Gemini 2.5 Pro, Grok 3, DeepSeek R1, Qwen 3 235B and Llama 4 Maverick are one tap below. Requests go straight from your device to the provider (Anthropic, OpenAI, Google, xAI, DeepSeek or OpenRouter) using a key you paste in. Keys never leave the device except to the provider they belong to. |
| **Thinking Trace** | `<think>` blocks and reasoning tokens collapse into an expandable trace. The chat bubble shows only the final answer. |
| **PDF and KaTeX Studio** | Built-in PDF viewer, summarize and question documents, render LaTeX math and Mermaid diagrams. |
| **`.pptx` Presentation Generator** | Ask for a deck and download a real PowerPoint file (`pptxgenjs`) from a one-tap card. |
| **Virtual Localhost** | Generated web apps run in a sandboxed viewer that behaves like `localhost:3000`, with reload, phone and desktop frames, source and downloads. |
| **Voice and Read Aloud** | Speech input with on-device Whisper tiny or Moonshine Tiny, instant streaming dictation, and text-to-speech with play, pause, stop, voice and speed. |
| **GitHub explorer** | Connect by username, token or device login. Browse a repository's file tree, read code and READMEs, and attach files to the chat context. |

## Supported on-device models (2025 and 2026)

| Family | Sizes |
|---|---|
| **Qwen 3** (hybrid thinking) | 0.6B, 1.7B, 4B, 8B |
| **Gemma 3** | 1B IT |
| **LFM2** (LiquidAI) | 350M, 1.2B |
| **DeepSeek R1** distills | 1.5B, 7B |
| **Llama 3.2 / 3.1** | 1B, 3B, 8B |
| Phi-4 mini, SmolLM2, Qwen 2.5, Hermes 3, Dolphin 3 | 135M to 8B |

Quantizations Q4_K_M, Q5_K_M and Q8_0. The Model Hub scores every download against your phone (fast, borderline, too heavy) and supports resumable downloads with SHA-256 verification or importing a `.gguf` from storage.

## Architecture

```
Android device
  Tauri v2 Mobile shell (arm64-v8a, 16 KB aligned)
    WebView UI: Next.js static export (React 19, Tailwind 4)
    Rust workspace (cortex-*)
      cortex-hardware      device capability profile (RAM, SoC tier, Vulkan)
      cortex-hf-hub        Hugging Face GGUF search, fit scoring, resumable downloads
      cortex-inference     Engine trait, streaming think parser, GBNF, chat templates
      cortex-voice         transcription trait, INT8 catalog, VAD
      cortex-server        Ollama and OpenAI compatible local endpoints, key vault
      cortex-integrations  GitHub client, provider router
Browser
  Same UI, WebAssembly GGUF runtime (wllama), WebGPU speech models where available
```

Read the full design in [ARCHITECTURE.md](ARCHITECTURE.md).

## Web demo quota

The public website includes two complimentary cloud requests per visitor. After that, a dialog offers the Android download or an Apex API key. On-device models and the installed app are never limited. The limit is a client-side courtesy; the cloud routes enforce their own limits.

## Develop

```bash
cd web-showcase && npm ci && npm run dev      # http://localhost:3000  (app: /app)
cargo test --workspace                         # Rust crates
```

Production builds ship no source maps and strip `console` output. Android release builds run in CI: `zipalign -p -f -v 4`, then `apksigner` (v1 + v2 + v3), then `scripts/verify-apk.sh` as a hard gate.

## Docs

[ARCHITECTURE.md](ARCHITECTURE.md) · [Release notes](docs/release-notes)

## License

Copyright (c) 2026 Prashant Chataut. All rights reserved.

Apex LLM is **source-available, not open source**, under the [PolyForm Strict License 1.0.0](LICENSE).

| You can | You cannot |
|---|---|
| Install and use the app for personal or noncommercial purposes | Copy, redistribute, mirror or republish the code or builds |
| Read the source to learn and review it | Modify it, fork it into a new product, or build derivative works |
| Quote short excerpts (fair use) | Use it commercially, or rebrand it |
| Report bugs and security issues | Use the code, designs or docs to train machine-learning models |

Want something more (commercial use, partnership, a custom build)? Open an issue and ask.
Third-party components keep their own licenses, see [NOTICE.md](NOTICE.md). Brand rules are in
[TRADEMARKS.md](TRADEMARKS.md). Contributions follow [CONTRIBUTING.md](CONTRIBUTING.md). Security reports: [SECURITY.md](SECURITY.md).
