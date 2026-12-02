# Architecture (public overview)

Apex LLM is an "Ollama for Android": a native **Rust** core runs GGUF models on-device and ships behind a **Tauri v2 Mobile** shell. The UI is a static Next.js export (`web-showcase/`) that is also the public website.

```
crates/cortex-hardware      device profiler (/proc, NDK, Vulkan) -> capability profile
crates/cortex-hf-hub        Hugging Face GGUF search, hardware scoring, resumable downloads
crates/cortex-inference     llama.cpp wrapper trait, <think> parser, GBNF grammar, chat templates
crates/cortex-voice         ASR engine trait, model catalog, VAD
crates/cortex-server        axum: Ollama + OpenAI compatible endpoints, API key vault, request log
crates/cortex-integrations  GitHub client + bring-your-own-key provider router
app-ui/                     Tauri v2 Mobile shell (frontend = web-showcase `/app` route)
web-showcase/               Next.js static export: landing site + interactive app
packages/design-system/     design tokens
```

Principles: hot paths (token streaming, downloads, ASR) are Rust; the WebView only renders. Every engine/IO boundary is a trait so CI runs on desktop without Android.

The open source tree does not include the hosted provider registry, model catalog or access vault. Official builds are produced from a private repository. See `LICENSE` (PolyForm Strict 1.0.0).
