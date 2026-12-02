import { APP_VERSION } from "./version";
import { REPO_URL } from "./site";

export const SITE_URL = "https://prashantchataut.github.io/apex-llm-android/";
export const SITE_NAME = "Apex LLM";
export const TITLE = "Apex LLM: Run Local AI Models Offline on Android (GGUF, Qwen 3, Gemma 3, DeepSeek R1)";
export const DESCRIPTION =
  "Apex LLM is a private on-device AI runner for Android. Run GGUF models like Qwen 3, Gemma 3, LFM2, DeepSeek R1 and Llama 3.2 fully offline, analyze PDFs, generate PowerPoint decks and preview web apps. Rust core, your data stays on the phone.";
export const KEYWORDS = [
  "run LLM on Android",
  "offline AI app",
  "local LLM Android",
  "GGUF Android",
  "on-device AI",
  "private AI assistant",
  "Qwen 3 on phone",
  "Gemma 3 Android",
  "DeepSeek R1 Android",
  "Llama 3.2 mobile",
  "PDF AI analysis",
  "AI PowerPoint generator",
  "Nothing Phone AI",
  "llama.cpp Android",
];
export const APK_DOWNLOAD = `${REPO_URL}/releases/download/v${APP_VERSION}/Apex-LLM-v${APP_VERSION}-arm64-release.apk`;
export const OG_IMAGE = `${SITE_URL}og-image.png`;

export const FAQ: { q: string; a: string }[] = [
  {
    q: "How to run local LLMs offline on Android?",
    a: "Install the Apex LLM APK, open Models, and tap Get on a starter model such as SmolLM2 135M, Qwen 3 0.6B or Gemma 3 1B. The GGUF file downloads once, then inference runs entirely on the phone with no internet connection and no account. Apex uses a Rust inference core on Android and a WebGPU/WASM runtime in the browser.",
  },
  {
    q: "What is the fastest local AI runner for Android?",
    a: "Apex LLM runs quantized GGUF models through a native Rust core built for arm64-v8a, with 16 KB page-aligned binaries for Android 15 and later. Small models such as Qwen 3 0.6B, LFM2 350M and SmolLM2 start in seconds and stream tokens in real time. Speed depends on the model size, quantization and the phone's chipset.",
  },
  {
    q: "Can I run GGUF models, PDF analysis, and presentations on my phone?",
    a: "Yes. Apex LLM loads GGUF models from Hugging Face or from device storage, reads and summarizes PDFs with a built-in viewer and KaTeX math rendering, exports real .pptx PowerPoint decks you can open in any presentation app, and previews generated web apps in a sandboxed Virtual Localhost.",
  },
  {
    q: "Is Apex LLM private?",
    a: "On-device models never send your prompts anywhere. Chats, memory and documents are stored on your phone. Cloud models are optional and only used when you pick one.",
  },
];

export const FEATURES = [
  "Offline GGUF inference on Android with a Rust core",
  "Qwen 3, Gemma 3, LFM2, DeepSeek R1 distills and Llama 3.2 model catalog",
  "PDF reader with summarization and KaTeX math rendering",
  "Real .pptx PowerPoint generator",
  "Virtual Localhost live preview for generated web apps",
  "Voice input and Read Aloud with Whisper and Moonshine speech recognition",
  "Collapsible thinking trace for reasoning models",
  "GitHub repository explorer that attaches files to chat context",
  "Direct Claude, GPT, Gemini, Grok and DeepSeek access with your own API key",
];

export const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}#app`,
      name: SITE_NAME,
      alternateName: "Apex LLM for Android",
      url: SITE_URL,
      image: OG_IMAGE,
      description: DESCRIPTION,
      applicationCategory: "ArtificialIntelligenceApplication",
      operatingSystem: "Android 8.0+, Nothing OS, Web",
      softwareVersion: APP_VERSION,
      downloadUrl: APK_DOWNLOAD,
      installUrl: APK_DOWNLOAD,
      fileFormat: "application/vnd.android.package-archive",
      license: `${REPO_URL}/blob/main/LICENSE`,
      codeRepository: REPO_URL,
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      author: { "@type": "Person", name: "Prashant Chataut", url: "https://github.com/prashantchataut" },
      featureList: FEATURES,
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}#faq`,
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ],
};
