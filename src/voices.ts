// dTelecom TTS voices. A voice selects the engine: Kokoro voices are named after their speaker
// (the first letter is the profile code, "b" for British English), Supertonic voices are F1-F5
// and M1-M5 and speak every Supertonic language.

const kokoro: Record<string, string[]> = {
  en: [
    "af_alloy", "af_aoede", "af_bella", "af_heart", "af_jessica", "af_kore", "af_nicole", "af_nova",
    "af_river", "af_sarah", "af_sky", "am_adam", "am_echo", "am_eric", "am_fenrir", "am_liam",
    "am_michael", "am_onyx", "am_puck", "am_santa", "bf_alice", "bf_emma", "bf_isabella", "bf_lily",
    "bm_daniel", "bm_fable", "bm_george", "bm_lewis",
  ],
  es: ["ef_dora", "em_alex", "em_santa"],
  fr: ["ff_siwis"],
  hi: ["hf_alpha", "hf_beta", "hm_omega", "hm_psi"],
  it: ["if_sara", "im_nicola"],
  ja: ["jf_alpha", "jf_gongitsune", "jf_nezumi", "jf_tebukuro", "jm_kumo"],
  pt: ["pf_dora", "pm_alex", "pm_santa"],
  zh: ["zf_xiaobei", "zf_xiaoni", "zf_xiaoxiao", "zf_xiaoyi", "zm_yunjian", "zm_yunxi", "zm_yunxia", "zm_yunyang"],
};

const supertonicLanguages =
  "ar bg hr cs da nl en et fi fr de el hi hu id it ja ko lv lt pl pt ro ru sk sl es sv tr uk vi".split(" ");
const supertonicVoices = ["F1", "F2", "F3", "F4", "F5", "M1", "M2", "M3", "M4", "M5"];

/** What DtelecomTTS needs for a voice: Kokoro takes its profile code, Supertonic the ISO language. */
export type VoiceConfig = { voice: string; langCode: string };

const names = new Intl.DisplayNames("en", { type: "language" });

export const languages = [...new Set([...Object.keys(kokoro), ...supertonicLanguages])]
  .sort()
  .map((code) => ({ code, name: code === "zh" ? "Chinese (Mandarin)" : (names.of(code) ?? code) }));

export function voicesFor(language: string): VoiceConfig[] {
  return [
    ...(kokoro[language] ?? []).map((voice) => ({ voice, langCode: voice.charAt(0) })),
    ...(supertonicLanguages.includes(language) ? supertonicVoices.map((voice) => ({ voice, langCode: language })) : []),
  ];
}

/** The requested voice if the language has it, else the language's default; undefined when neither exists. */
export function selectVoice(language: string, voice?: string): VoiceConfig | undefined {
  const voices = voicesFor(language);
  if (voice !== undefined) return voices.find((config) => config.voice === voice);
  const fallback = language === "en" ? "af_heart" : (kokoro[language]?.[0] ?? "F1");
  return voices.find((config) => config.voice === fallback) ?? voices[0];
}
