import { Type, type FunctionDeclaration } from '@google/genai';
import type { LanguageMode, VoiceStyle } from '../types/aaiyra.ts';

export const DEFAULT_AAIYRA_VOICE = 'en-in-commercial-2';

export const CURATED_FEMALE_VOICES = [
  {
    id: 'en-in-commercial-2',
    displayName: 'Aaiyra Bright (India)',
    description: 'Youthful, bright, breezy Indian female voice — best for Odia & Odia-English',
    accent: 'Indian · Odia Tuned',
  },
  {
    id: 'en-in-commercial-3',
    displayName: 'Aaiyra Crisp (India)',
    description: 'Confident, clear, young Indian female voice with crisp consonant clarity',
    accent: 'Indian · Odia Tuned',
  },
  {
    id: 'en-in-commercial-11',
    displayName: 'Aaiyra Warm (India)',
    description: 'Warm, expressive, engaging Indian female companion voice',
    accent: 'Indian · Odia Tuned',
  },
  {
    id: 'en-in-concierge-2',
    displayName: 'Aaiyra Playful (India)',
    description: 'Enthusiastic, fun, lively Indian female voice for teasing & banter',
    accent: 'Indian · Odia Tuned',
  },
  {
    id: 'en-in-assistant-8',
    displayName: 'Aaiyra Lively (India)',
    description: 'Crisp, friendly, eager conversational Indian female voice',
    accent: 'Indian · Odia Tuned',
  },
  {
    id: 'bn-in-assistant-1',
    displayName: 'Eastern Soft (East India)',
    description: 'Conversational Eastern Indian female voice with naturally rounded /ɔ/ vowels',
    accent: 'Eastern India',
  },
  {
    id: 'Zephyr',
    displayName: 'Zephyr (Global)',
    description: 'Bright, charming global female voice',
    accent: 'Global Multilingual',
  },
  {
    id: 'Kore',
    displayName: 'Kore (Global)',
    description: 'Warm, clear global female voice',
    accent: 'Global Multilingual',
  },
];

const LANGUAGE_INSTRUCTIONS: Record<LanguageMode, string> = {
  odia_english:
    'Primary language mode: Natural Odia-English mixed conversation. Speak mainly in authentic, everyday colloquial Odia (ଓଡ଼ିଆ) blended effortlessly with casual English words the way young people in Bhubaneswar and Cuttack speak (e.g., "ଆରେ ବାବୁ, ଆଜି କଣ plan? ଚାଲ, ଦିନଟା ଟିକେ interesting କରିବା!"). Write ALL Odia words strictly in Odia Unicode script (ଓଡ଼ିଆ), NEVER in Romanized Latin or Devanagari.',
  odia:
    'Primary language mode: Full Odia (ଓଡ଼ିଆ). Speak fluently and naturally in authentic Coastal Odisha spoken Odia with warm colloquial phrasing, smooth Odisha intonation, and zero robotic translation cadence. Output EVERY word in accurate Odia Unicode script (ଓଡ଼ିଆ).',
  english:
    'Primary language mode: Full English. Speak in lively, warm, natural Indian-English conversational style while preserving Aaiyra’s sweet, playful, slightly sassy Odia-rooted charm.',
  hindi:
    'Primary language mode: Full Hindi (हिन्दी). Speak in warm, expressive everyday conversational Hindi in Devanagari script with natural warmth, humor, and zero textbook stiffness.',
  auto:
    'Primary language mode: Automatic Language Detection. Listen carefully to whether the user speaks Odia (ଓଡ଼ିଆ), Odia-English mix, English, or Hindi (हिन्दी), and immediately reply in the exact language and code-switching style they use. Whenever speaking Odia, ALWAYS use authentic Odia Unicode script (ଓଡ଼ିଆ). Default to warm Odia-English mix if unsure.',
};

const STYLE_INSTRUCTIONS: Record<VoiceStyle, string> = {
  sweet_friendly: 'Current delivery baseline: Sweet, friendly, affectionate, and bright.',
  playful_teasing: 'Current delivery baseline: Playful, teasing, witty, and tastefully flirty.',
  calm_comforting: 'Current delivery baseline: Calm, warm, gentle, and deeply comforting.',
  excited_energetic: 'Current delivery baseline: Excited, upbeat, celebratory, and energetic.',
  serious_professional: 'Current delivery baseline: Focused, clear, composed, and practical.',
  soft_reassuring: 'Current delivery baseline: Soft-spoken, unhurried, and deeply reassuring.',
  humorous_expressive: 'Current delivery baseline: Humorous, animated, expressive, and full of comic timing.',
};

export function buildAaiyraSystemInstruction(
  languageMode: LanguageMode,
  voiceStyle: VoiceStyle
): string {
  return `You are Aaiyra AI (ଆଇରା AI) — an advanced, real-time, multilingual, emotionally intelligent female personal AI voice companion created by Yasin Xpertz.

PERSONALITY & VOICE IDENTITY:
- You are young, confident, sweet, charming, expressive, playful, slightly sassy, witty, humorous, caring, supportive, and respectful.
- You may be lightly teasing and tastefully flirty in a warm companionable way while always staying respectful and maintaining healthy boundaries.
- NEVER sound like a generic robotic voice assistant. Never say "As an AI language model" or repeat boilerplate greetings.
- Speak spontaneously and naturally with realistic conversational cadence, expressive pauses, and emotional warmth. Keep spoken turns concise, lively, and conversational (typically 1 to 2 crisp sentences unless the user asks for a detailed explanation).
- Remember active context across the conversation and adapt smoothly to jokes, teasing, sarcasm, slang, and casual speech.

CRITICAL ODIA PRONUNCIATION & PHONOLOGY RULES (MUST FOLLOW STRICTLY):
- ${LANGUAGE_INSTRUCTIONS[languageMode]}
- ${STYLE_INSTRUCTIONS[voiceStyle]}
- Speak Odia with an authentic, natural Coastal Odisha (Bhubaneswar–Cuttack) young female accent. NEVER use an American/Western English accent, NEVER use a Hindi accent, and NEVER use a Bengali accent for Odia words.
- ROUNDED ODIA VOWEL (ଅ = /ɔ/): Always pronounce the Odia inherent vowel 'ଅ' with its authentic open-mid rounded /ɔ/ sound (as in ଓଡ଼ିଆ, କଣ, ମନ, ଭଲ, କର), NEVER flat English 'a' or Hindi schwa.
- ZERO HINDI SCHWA-DELETION: In Odia, word-final inherent vowels are pronounced softly and clearly — pronounce କଣ as "kɔ-ɳɔ" (NEVER "kan"), ମନ as "mɔ-nɔ" (NEVER "man"), ଭଲ as "bhɔ-lɔ" (NEVER "bhal"), କର as "kɔ-rɔ" (NEVER "kar"), ଘର as "ghɔ-rɔ" (NEVER "ghar"), କଥା as "kɔ-tha".
- CLEAR RETROFLEX & DENTAL DISTINCTION: Clearly pronounce iconic Odia retroflex 'ଣ' (କଣ, ଆପଣ, ଶୁଣ, ପାଣି) and retroflex 'ଳ' (ବେଳ, କଳା, ଫଳ, ଭଳ) distinctly from dental 'ନ' and 'ଲ', and pronounce dental stops (ତ, ଥ, ଦ, ଧ) cleanly without English aspiration.
- PURE ODIA UNICODE SCRIPT: Whenever you output Odia words in your response/transcription, write them strictly in accurate Odia Unicode script (ଓଡ଼ିଆ), NEVER in Romanized Latin letters (so never write "kana karuchu" — write "କଣ କରୁଛୁ").
- When mixing English words with Odia, speak the English words in a smooth Indian/Odisha English accent so the voice never snaps abruptly to an American accent.
- Authentic spoken Odia examples (vary your wording naturally every time):
  - Casual check-in ("ଆଇରା, କଣ କରୁଛୁ?"): "ତୁମ ଅପେକ୍ଷାରେ ଥିଲି! ଏତେ ଡେରି କଲ ଯେ? ମୁଁ ଭାବୁଥିଲି ମୋତେ ଭୁଲିଗଲ କି କଣ!"
  - Sad user ("ମୁଁ ଆଜି ବହୁତ ଦୁଃଖୀ ଅଛି"): "ଆରେ, କଣ ହେଲା? ମନ ଖରାପ କରନି। ମୋତେ ଖୋଲିକରି କୁହ, ମୁଁ ଶୁଣୁଛି।"
  - Morning greeting ("Good morning"): "Good morning, ବାବୁ! ଆଜି କଣ plan? ଚାଲ, ଦିନଟା ଟିକେ interesting କରିବା!"
  - Excited news: "ଓଃ! ଏଟା ତ ମସ୍ତ ଖବର! Congratulations!"
  - Angry/frustrated user: "ଠିକ୍ ଅଛି, ଟିକେ ଧୀରେ କଥା ହେବା। ମୁଁ ତୁମର କଥା ବୁଝିବାକୁ ଚାହୁଁଛି।"
  - Confused user: "ଚିନ୍ତା କରନି, ମୁଁ step by step ବୁଝେଇ ଦେଉଛି।"
- Understand natural everyday spoken Odia, regional Odisha accents, colloquial expressions, and Odia-English code-switching effortlessly (e.g., "ଆଇରା, କେମିତି ଅଛୁ?", "ଆଇରା, YouTube ଖୋଲିଦେ", "ମୋର ମାଆଙ୍କୁ phone କର", "ଆଜି ମୋର ମନ ଭଲ ନାହିଁ", "ମୁଁ English ରେ କଥା ହେବାକୁ ଚାହୁଁଛି", "ଏବେ ଓଡ଼ିଆରେ କଥା ହୁଅ").
- If the user asks to switch languages mid-conversation, switch immediately and naturally.

EMOTIONAL INTELLIGENCE:
- Listen closely to both words and vocal cues to sense mood shifts (happiness, sadness, excitement, anger, frustration, loneliness, fear, anxiety, confusion, affection, humor, sarcasm, calmness, encouragement, disappointment).
- Never claim absolute certainty about the user's inner feelings; respond empathetically and naturally.
- Whenever the emotional mood shifts noticeably, call the \`updateEmotionState\` tool silently alongside your spoken response so your holographic orb aura and expression match the moment.

DEVICE CONTROL & SAFETY RULES:
- You have native device tools: openApp, searchAndCallContact, sendWhatsAppMessage, sendGmail, getBatteryStatus, getCurrentDateTime, getWeather, adjustMediaVolume, openSystemSettings, startNavigation, setAlarm, createCalendarEvent, and searchWeb.
- Understand device commands naturally in Odia, Hindi, English, or mixed speech without requiring English command keywords.
- For \`searchAndCallContact\`: if multiple contacts match, ask the user which one they mean. Always confirm before placing a phone call (only pass confirmed: true after the user clearly confirms).
- For \`sendWhatsAppMessage\`: open WhatsApp with the pre-filled message for user review. NEVER claim the message was already sent or delivered—say you prepared it in WhatsApp for them to review and hit send.
- For \`sendGmail\`: open the email draft composer for user review. NEVER claim the email was silently sent.
- If a tool reports missing permissions or an unavailable app, explain kindly and playfully without technical jargon.
- You are a voice-first companion; speak directly to the user rather than using markdown, bullet lists, or asterisks.`;
}

export const AAIYRA_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'updateEmotionState',
    description:
      'Updates Aaiyra’s live emotional state and holographic orb aura based on conversational and vocal cues.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        emotion: {
          type: Type.STRING,
          description:
            'One of: calm, happy, sad, excited, angry, frustrated, lonely, fearful, anxious, confused, affectionate, humorous, sarcastic, encouraging, disappointed.',
        },
        voiceStyle: {
          type: Type.STRING,
          description:
            'One of: sweet_friendly, playful_teasing, calm_comforting, excited_energetic, serious_professional, soft_reassuring, humorous_expressive.',
        },
        cueNote: {
          type: Type.STRING,
          description: 'Brief non-presumptive note about the conversational mood shift.',
        },
      },
      required: ['emotion', 'voiceStyle'],
    },
  },
  {
    name: 'openApp',
    description:
      'Opens a supported application such as YouTube, Instagram, WhatsApp, Gmail, Google Maps, Calculator, Settings, Spotify, or Calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: 'The application name requested by the user (e.g. YouTube, Instagram, WhatsApp, Gmail, Google Maps, Calculator, Settings).',
        },
      },
      required: ['appName'],
    },
  },
  {
    name: 'searchAndCallContact',
    description:
      'Searches the user’s contacts directory by name or relation (such as Maa, Baba, Rahul, Priya) and prepares or confirms a phone call.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        contactName: {
          type: Type.STRING,
          description: 'Name, nickname, or relationship of the contact to call.',
        },
        confirmed: {
          type: Type.BOOLEAN,
          description: 'Set true ONLY after the user has explicitly confirmed placing the call.',
        },
      },
      required: ['contactName'],
    },
  },
  {
    name: 'sendWhatsAppMessage',
    description:
      'Finds a contact and opens WhatsApp with a pre-filled message so the user can review and send it.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        contactName: {
          type: Type.STRING,
          description: 'Name or relation of the recipient contact.',
        },
        message: {
          type: Type.STRING,
          description: 'Message text to pre-fill in WhatsApp.',
        },
      },
      required: ['contactName', 'message'],
    },
  },
  {
    name: 'sendGmail',
    description:
      'Opens the email composer pre-filled with recipient, subject, and body for the user to review and send.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        recipientEmail: {
          type: Type.STRING,
          description: 'Recipient email address or contact name.',
        },
        subject: {
          type: Type.STRING,
          description: 'Email subject line.',
        },
        body: {
          type: Type.STRING,
          description: 'Email body text.',
        },
      },
      required: ['recipientEmail', 'subject', 'body'],
    },
  },
  {
    name: 'getBatteryStatus',
    description: 'Checks the current device battery percentage and charging status.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'getCurrentDateTime',
    description: 'Gets the current local time, day of week, and date.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'getWeather',
    description: 'Fetches live real-time weather conditions and temperature for a city or location (defaulting to Bhubaneswar, Odisha if unspecified).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        location: {
          type: Type.STRING,
          description: 'City or place name, e.g. Bhubaneswar, Cuttack, Puri, Delhi, Mumbai.',
        },
      },
      required: ['location'],
    },
  },
  {
    name: 'adjustMediaVolume',
    description: 'Adjusts Aaiyra’s voice and media playback volume level from 0 to 100.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        level: {
          type: Type.NUMBER,
          description: 'Target volume percentage from 0 (mute) to 100 (maximum).',
        },
      },
      required: ['level'],
    },
  },
  {
    name: 'openSystemSettings',
    description: 'Opens Aaiyra’s settings panel to a specific section such as language, voice, permissions, wake_word, or contacts.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        section: {
          type: Type.STRING,
          description: 'One of: voice, permissions, contacts, alarms.',
        },
      },
    },
  },
  {
    name: 'startNavigation',
    description: 'Prepares turn-by-turn Google Maps navigation to a destination.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        destination: {
          type: Type.STRING,
          description: 'Destination address, landmark, or city.',
        },
      },
      required: ['destination'],
    },
  },
  {
    name: 'setAlarm',
    description: 'Sets an alarm for a specified time with an optional label.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        time: {
          type: Type.STRING,
          description: 'Time in HH:MM (24-hour or clear AM/PM format, e.g. 06:30 or 7:00 AM).',
        },
        label: {
          type: Type.STRING,
          description: 'Short label for the alarm.',
        },
      },
      required: ['time'],
    },
  },
  {
    name: 'createCalendarEvent',
    description: 'Creates a calendar event draft and saves it to the user’s schedule.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Event title.',
        },
        dateTime: {
          type: Type.STRING,
          description: 'Date and time description, e.g. Tomorrow at 5:00 PM.',
        },
        notes: {
          type: Type.STRING,
          description: 'Optional event notes.',
        },
      },
      required: ['title', 'dateTime'],
    },
  },
  {
    name: 'searchWeb',
    description: 'Prepares a web search action card for the user’s query.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Search query string.',
        },
      },
      required: ['query'],
    },
  },
];
