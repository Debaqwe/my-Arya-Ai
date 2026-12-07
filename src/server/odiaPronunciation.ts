import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { EmotionState, LanguageMode, VoiceStyle } from '../types/aaiyra.ts';

const RECTIFIER_SYSTEM_PROMPT = `You are a native Odia (ଓଡ଼ିଆ) linguist and speech-synthesis phonetic specialist from Bhubaneswar–Cuttack, Odisha.
Your job is to rectify any Odia or Odia-English conversational text so a neural speech synthesizer pronounces it with 100% authentic, natural Odia female pronunciation.

STRICT RULES:
1. Convert ANY Romanized Odia (like "kana karuchu", "bhala achhi", "mana kharap karani", "tuma apekshare thili") or miswritten Hindi/Bengali script into accurate, natural colloquial Odia Unicode script (ଓଡ଼ିଆ).
2. Preserve authentic Odia spelling that guides correct pronunciation:
   - Use accurate retroflex consonants ଣ (କଣ, ଆପଣ, ଶୁଣ, ପାଣି) and ଳ (ଭଳ/ଭଲ, ବେଳ, କଳା, ଚାଳ) instead of confusing them with dental ନ/ଲ.
   - Use natural Odia nasalization (ଁ) where spoken natively (ମୁଁ, କାହିଁକି, ନାହିଁ, ହଁ).
   - Keep natural spoken Odisha colloquial verb forms (କରୁଛୁ, କହୁଛି, ହେଇଛି, ଯିବି, ବୁଝିଲ, ଟିକେ, ବାବୁ, ଆରେ).
   - Never use stiff Sanskritized textbook Odia when casual conversational Odia sounds natural.
3. In Odia-English mixed mode, keep genuinely English words (like "Good morning", "YouTube", "WhatsApp", "interesting", "plan", "microphone", "sorry", "step by step") in clean English letters, and write EVERY Odia word strictly in Odia Unicode script (ଓଡ଼ିଆ).
4. Add natural conversational punctuation (commas, Odia danda ।, question marks, exclamation marks) so speech rhythm breathes naturally.
5. Output ONLY the rectified spoken text. Never add quotes, explanations, markdown, asterisks, or phonetic brackets.`;

const STYLE_TONE_MAP: Record<VoiceStyle, string> = {
  sweet_friendly: 'sweet, warm, affectionate, and smiling',
  playful_teasing: 'playful, light-hearted, teasing, and witty',
  calm_comforting: 'gentle, calm, comforting, and empathetic',
  excited_energetic: 'excited, lively, cheerful, and energetic',
  serious_professional: 'clear, poised, calm, and focused',
  soft_reassuring: 'soft-spoken, unhurried, and deeply reassuring',
  humorous_expressive: 'humorous, animated, expressive, and lively',
};

const EMOTION_TONE_MAP: Partial<Record<EmotionState, string>> = {
  happy: 'joyful and bright',
  excited: 'enthusiastic and celebratory',
  sad: 'tender, soft, and deeply caring',
  lonely: 'warm, close, and reassuring',
  angry: 'calm, patient, and soothing',
  frustrated: 'steady, gentle, and understanding',
  confused: 'clear, patient, and slightly unhurried',
  affectionate: 'warm, charming, and sweet',
  humorous: 'amused and playfully expressive',
  sarcastic: 'witty with a playful smile in the voice',
};

const HAS_ODIA_UNICODE = /[\u0B00-\u0B7F]/;
const HAS_DEVANAGARI_OR_BENGALI = /[\u0900-\u09FF]/;
const LIKELY_ROMANIZED_ODIA =
  /\b(kana|karuchu|karuchhu|kemiti|achhu|achhi|mu|mate|mote|tuma|tume|bhala|kharap|mana|katha|babu|babuu|arey|aji|kholide|patha|kuh|kuha|sunuchhi|karani|tahele|sina|chahunchhi|heiparibi|ebe|tike|chal|kariba|apekshare|thili|deri|bhuligala|bujhei|deuchi|chinta|dhire|khabara|namaskar|maa|baba)\b/i;

export function needsOdiaRectification(text: string, languageMode: LanguageMode): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (languageMode === 'english' || languageMode === 'hindi') return false;
  if (languageMode === 'odia' || languageMode === 'odia_english') return true;
  // Auto mode: trigger when Odia Unicode or Romanized Odia cues appear
  return HAS_ODIA_UNICODE.test(trimmed) || LIKELY_ROMANIZED_ODIA.test(trimmed);
}

export async function rectifyOdiaText(
  ai: GoogleGenAI,
  rawText: string,
  languageMode: LanguageMode
): Promise<string> {
  const cleaned = rawText.replace(/[*_`#]/g, '').trim();
  if (!cleaned) return '';

  // Fast path: if already clean Odia Unicode with no Devanagari/Bengali leakage and no Romanized Odia
  const alreadyOdia = HAS_ODIA_UNICODE.test(cleaned);
  const hasWrongIndic = HAS_DEVANAGARI_OR_BENGALI.test(cleaned);
  const hasRomanizedOdia = LIKELY_ROMANIZED_ODIA.test(cleaned);

  if (alreadyOdia && !hasWrongIndic && !hasRomanizedOdia) {
    return cleaned;
  }

  try {
    const modeHint =
      languageMode === 'odia'
        ? 'Target mode: Full pure Odia (ଓଡ଼ିଆ).'
        : 'Target mode: Natural Odia-English mix (all Odia words in ଓଡ଼ିଆ script, natural English loanwords preserved).';

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: `${modeHint}\nRectify for authentic Odia speech:\n${cleaned}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        systemInstruction: RECTIFIER_SYSTEM_PROMPT,
      },
    });

    const rectified = (response.text ?? '').replace(/^["'“”]+|["'“”]+$/g, '').trim();
    return rectified || cleaned;
  } catch (err) {
    console.error('[rectifyOdiaText fallback]', err instanceof Error ? err.message : err);
    return cleaned;
  }
}

export function buildOdiaSpeechStyle(
  voiceStyle: VoiceStyle,
  emotion: EmotionState,
  languageMode: LanguageMode
): string {
  const baseTone = STYLE_TONE_MAP[voiceStyle] ?? STYLE_TONE_MAP.sweet_friendly;
  const emotionTone = EMOTION_TONE_MAP[emotion];
  const combinedTone = emotionTone ? `${baseTone}, ${emotionTone}` : baseTone;

  if (languageMode === 'hindi') {
    return `Natural, expressive young Indian female voice speaking fluent Hindi. Tone: ${combinedTone}.`;
  }
  if (languageMode === 'english') {
    return `Natural, expressive young Indian female voice speaking warm conversational English. Tone: ${combinedTone}.`;
  }

  return `Authentic young Odia female voice from Bhubaneswar, Odisha speaking natural spoken Odia. Pronounce inherent vowel ଅ with rounded Odia /ɔ/ quality, preserve word-final Odia inherent vowels without Hindi schwa-deletion, articulate retroflex ଣ and ଳ clearly, and speak English loanwords in a natural Odisha Indian accent. Delivery tone: ${combinedTone}.`;
}

export async function streamRectifiedOdiaPcm(params: {
  ttsAi: GoogleGenAI;
  text: string;
  voiceName: string;
  voiceStyle: VoiceStyle;
  emotion: EmotionState;
  languageMode: LanguageMode;
  signal?: AbortSignal;
  onPcmChunk: (base64Pcm24k: string) => void;
}): Promise<void> {
  const { ttsAi, text, voiceName, voiceStyle, emotion, languageMode, signal, onPcmChunk } = params;
  if (!text.trim() || signal?.aborted) return;

  const style = buildOdiaSpeechStyle(voiceStyle, emotion, languageMode);

  const responseStream = await ttsAi.models.generateContentStream({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: { style },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  for await (const chunk of responseStream) {
    if (signal?.aborted) break;
    const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (data) {
      onPcmChunk(data);
    }
  }
}
