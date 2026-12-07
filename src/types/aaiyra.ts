export type LanguageMode =
  | 'odia_english'
  | 'odia'
  | 'english'
  | 'hindi'
  | 'auto';

export type VoiceStyle =
  | 'sweet_friendly'
  | 'playful_teasing'
  | 'calm_comforting'
  | 'excited_energetic'
  | 'serious_professional'
  | 'soft_reassuring'
  | 'humorous_expressive';

export type EmotionState =
  | 'calm'
  | 'happy'
  | 'sad'
  | 'excited'
  | 'angry'
  | 'frustrated'
  | 'lonely'
  | 'fearful'
  | 'anxious'
  | 'confused'
  | 'affectionate'
  | 'humorous'
  | 'sarcastic'
  | 'encouraging'
  | 'disappointed';

export type OrbState =
  | 'idle'
  | 'standby'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export interface ContactItem {
  id: string;
  name: string;
  relation?: string;
  phone: string;
  email?: string;
  aliases?: string[];
}

export interface AlarmItem {
  id: string;
  time: string;
  label: string;
  enabled: boolean;
  triggered?: boolean;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  dateTime: string;
  notes?: string;
}

export interface WeatherSnapshot {
  location: string;
  temperatureC: number;
  feelsLikeC: number;
  condition: string;
  humidity: number;
  windKmh: number;
}

export type DeviceActionCard =
  | {
      id: string;
      type: 'open_app';
      appName: string;
      packageName: string;
      url: string;
      installed: boolean;
      createdAt: number;
    }
  | {
      id: string;
      type: 'call_contact';
      contactName: string;
      phone?: string;
      relation?: string;
      ambiguousMatches?: ContactItem[];
      requiresConfirmation: boolean;
      confirmed?: boolean;
      createdAt: number;
    }
  | {
      id: string;
      type: 'whatsapp_message';
      contactName: string;
      phone: string;
      message: string;
      waUrl: string;
      createdAt: number;
    }
  | {
      id: string;
      type: 'send_gmail';
      recipientEmail: string;
      subject: string;
      body: string;
      mailtoUrl: string;
      gmailUrl: string;
      createdAt: number;
    }
  | {
      id: string;
      type: 'navigation';
      destination: string;
      mapsUrl: string;
      createdAt: number;
    }
  | {
      id: string;
      type: 'weather';
      weather: WeatherSnapshot;
      createdAt: number;
    }
  | {
      id: string;
      type: 'alarm';
      alarm: AlarmItem;
      createdAt: number;
    }
  | {
      id: string;
      type: 'calendar_event';
      event: CalendarEventItem;
      calendarUrl: string;
      createdAt: number;
    }
  | {
      id: string;
      type: 'web_search';
      query: string;
      searchUrl: string;
      createdAt: number;
    }
  | {
      id: string;
      type: 'system_info';
      title: string;
      detail: string;
      createdAt: number;
    };

export interface PermissionSettings {
  microphone: 'unknown' | 'granted' | 'denied';
  contactsEnabled: boolean;
  notifications: 'default' | 'granted' | 'denied';
  backgroundWakeWord: boolean;
}

export interface VoiceOption {
  id: string;
  displayName: string;
  description: string;
  accent?: string;
}

export interface ClientDeviceTelemetry {
  batteryLevel: number | null;
  batteryCharging: boolean | null;
  volume: number;
  timezone: string;
}

export const LANGUAGE_MODE_LABELS: Record<LanguageMode, { label: string; native: string; hint: string }> = {
  odia_english: {
    label: 'Odia + English',
    native: 'ଓଡ଼ିଆ · English',
    hint: 'Natural everyday Odia-English code-switching',
  },
  odia: {
    label: 'Full Odia',
    native: 'ଓଡ଼ିଆ',
    hint: 'Pure conversational Odia with natural idioms',
  },
  english: {
    label: 'English',
    native: 'English',
    hint: 'Expressive conversational English',
  },
  hindi: {
    label: 'Hindi',
    native: 'हिन्दी',
    hint: 'Natural conversational Hindi',
  },
  auto: {
    label: 'Auto Detect',
    native: 'Auto',
    hint: 'Mirrors whichever language you speak',
  },
};

export const VOICE_STYLE_LABELS: Record<VoiceStyle, string> = {
  sweet_friendly: 'Sweet & Friendly',
  playful_teasing: 'Playful & Teasing',
  calm_comforting: 'Calm & Comforting',
  excited_energetic: 'Excited & Energetic',
  serious_professional: 'Serious & Focused',
  soft_reassuring: 'Soft & Reassuring',
  humorous_expressive: 'Humorous & Expressive',
};

export const EMOTION_LABELS: Record<EmotionState, string> = {
  calm: 'Serene',
  happy: 'Joyful',
  sad: 'Comforting',
  excited: 'Energetic',
  angry: 'Grounding',
  frustrated: 'Patient',
  lonely: 'Warm Company',
  fearful: 'Reassuring',
  anxious: 'Soothing',
  confused: 'Clarifying',
  affectionate: 'Warm & Sweet',
  humorous: 'Playful',
  sarcastic: 'Witty',
  encouraging: 'Uplifting',
  disappointed: 'Supportive',
};

export const DEFAULT_CONTACTS: ContactItem[] = [
  {
    id: 'c-maa',
    name: 'Maa',
    relation: 'Mother',
    phone: '+919861001122',
    email: 'maa.family@example.com',
    aliases: ['mom', 'mother', 'mummy', 'bou', 'ମାଆ', 'ବୋଉ'],
  },
  {
    id: 'c-baba',
    name: 'Baba',
    relation: 'Father',
    phone: '+919861002233',
    email: 'baba.family@example.com',
    aliases: ['dad', 'father', 'papa', 'bapa', 'ବାପା'],
  },
  {
    id: 'c-rahul-sahoo',
    name: 'Rahul Sahoo',
    relation: 'Best Friend',
    phone: '+919437112244',
    email: 'rahul.sahoo@example.com',
    aliases: ['rahul', 'bhai'],
  },
  {
    id: 'c-rahul-das',
    name: 'Rahul Das',
    relation: 'College Friend',
    phone: '+919437556677',
    email: 'rahul.das@example.com',
    aliases: ['rahul'],
  },
  {
    id: 'c-priya',
    name: 'Priya Mohanty',
    relation: 'Sister',
    phone: '+919861889900',
    email: 'priya.mohanty@example.com',
    aliases: ['priya', 'didi', 'apa'],
  },
  {
    id: 'c-yasin',
    name: 'Yasin Xpertz',
    relation: 'Creator',
    phone: '+919090001234',
    email: 'yasin.xpertz@example.com',
    aliases: ['yasin', 'developer'],
  },
];
