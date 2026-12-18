import { languages, selectVoice, type VoiceConfig } from "./voices.js";

// The greeting goes straight to TTS, before the first LLM turn.
const greetings: Record<string, string> = {
  ar: "مرحبًا! كيف يمكنني مساعدتك؟",
  bg: "Здравейте! Как мога да ви помогна?",
  cs: "Dobrý den! Jak vám mohu pomoci?",
  da: "Hej! Hvordan kan jeg hjælpe dig?",
  de: "Hallo! Wie kann ich Ihnen helfen?",
  el: "Γεια σας! Πώς μπορώ να σας βοηθήσω;",
  en: "Hi, I am the playground agent. Ask me anything.",
  es: "¡Hola! ¿En qué puedo ayudarte?",
  et: "Tere! Kuidas saan teid aidata?",
  fi: "Hei! Miten voin auttaa?",
  fr: "Bonjour ! Comment puis-je vous aider ?",
  hi: "नमस्ते! बताइए, आपको किस चीज़ में मदद चाहिए?",
  hr: "Pozdrav! Kako vam mogu pomoći?",
  hu: "Üdvözlöm! Miben segíthetek?",
  id: "Halo! Ada yang bisa saya bantu?",
  it: "Ciao! Come posso aiutarti?",
  ja: "こんにちは。何かお手伝いできることはありますか？",
  ko: "안녕하세요! 무엇을 도와드릴까요?",
  lt: "Sveiki! Kuo galiu padėti?",
  lv: "Labdien! Kā varu jums palīdzēt?",
  nl: "Hallo! Hoe kan ik u helpen?",
  pl: "Dzień dobry! W czym mogę pomóc?",
  pt: "Olá! Como posso ajudar?",
  ro: "Bună ziua! Cu ce vă pot ajuta?",
  ru: "Здравствуйте! Чем могу помочь?",
  sk: "Dobrý deň! Ako vám môžem pomôcť?",
  sl: "Pozdravljeni! Kako vam lahko pomagam?",
  sv: "Hej! Hur kan jag hjälpa dig?",
  tr: "Merhaba! Size nasıl yardımcı olabilirim?",
  uk: "Вітаю! Чим можу допомогти?",
  vi: "Xin chào! Tôi có thể giúp gì cho bạn?",
  zh: "你好！有什么可以帮你的吗？",
};

export type Speech = {
  language: string;
  voice: string;
  /** DtelecomTTS options: the language's voice, also used for text without a language tag. */
  tts: { defaultLanguage: string; voices: Record<string, VoiceConfig> };
  greeting: string;
  instructions: string;
};

/** Speech settings for a language and optional voice; undefined for an unknown language or a voice it lacks. */
export function agentSpeech(language = "en", voice?: string): Speech | undefined {
  const entry = languages.find(({ code }) => code === language);
  const greeting = greetings[language];
  const config = selectVoice(language, voice);
  if (!entry || !greeting || !config) return undefined;
  return {
    language,
    voice: config.voice,
    tts: { defaultLanguage: language, voices: { [language]: config } },
    greeting,
    instructions:
      "You are the dTelecom Cloud playground assistant. Answer in one or two short spoken sentences. " +
      `Always reply in ${entry.name} (${language}). Use plain text suitable for speaking aloud. ` +
      "You run on dTelecom's own speech-to-text and text-to-speech, billed per minute and per character.",
  };
}
