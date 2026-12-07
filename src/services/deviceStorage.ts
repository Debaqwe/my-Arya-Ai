import {
  DEFAULT_CONTACTS,
  type AlarmItem,
  type CalendarEventItem,
  type ClientDeviceTelemetry,
  type ContactItem,
  type LanguageMode,
  type PermissionSettings,
  type VoiceStyle,
} from '../types/aaiyra';

const STORAGE_KEYS = {
  onboardingDone: 'aaiyra_onboarding_done_v1',
  languageMode: 'aaiyra_language_mode_v1',
  voiceStyle: 'aaiyra_voice_style_v1',
  voiceName: 'aaiyra_voice_name_v2',
  odiaRectifier: 'aaiyra_odia_rectifier_v1',
  contacts: 'aaiyra_contacts_v1',
  alarms: 'aaiyra_alarms_v1',
  events: 'aaiyra_events_v1',
  permissions: 'aaiyra_permissions_v1',
  subtitlesEnabled: 'aaiyra_subtitles_v1',
};

export function loadOnboardingDone(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.onboardingDone) === 'true';
  } catch {
    return false;
  }
}

export function saveOnboardingDone(done: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.onboardingDone, String(done));
  } catch {
    // ignore storage errors
  }
}

export function loadLanguageMode(): LanguageMode {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.languageMode);
    if (val === 'odia_english' || val === 'odia' || val === 'english' || val === 'hindi' || val === 'auto') {
      return val;
    }
  } catch {
    // ignore
  }
  return 'odia_english';
}

export function saveLanguageMode(mode: LanguageMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.languageMode, mode);
  } catch {
    // ignore
  }
}

export function loadVoiceStyle(): VoiceStyle {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.voiceStyle);
    if (
      val === 'sweet_friendly' ||
      val === 'playful_teasing' ||
      val === 'calm_comforting' ||
      val === 'excited_energetic' ||
      val === 'serious_professional' ||
      val === 'soft_reassuring' ||
      val === 'humorous_expressive'
    ) {
      return val;
    }
  } catch {
    // ignore
  }
  return 'sweet_friendly';
}

export function saveVoiceStyle(style: VoiceStyle): void {
  try {
    localStorage.setItem(STORAGE_KEYS.voiceStyle, style);
  } catch {
    // ignore
  }
}

export function loadVoiceName(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.voiceName) || 'en-in-commercial-2';
  } catch {
    return 'en-in-commercial-2';
  }
}

export function saveVoiceName(name: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.voiceName, name);
  } catch {
    // ignore
  }
}

export function loadOdiaRectifierEnabled(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.odiaRectifier);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveOdiaRectifierEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.odiaRectifier, String(enabled));
  } catch {
    // ignore
  }
}

export function loadContacts(): ContactItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.contacts);
    if (raw) {
      const parsed = JSON.parse(raw) as ContactItem[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_CONTACTS;
}

export function saveContacts(contacts: ContactItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.contacts, JSON.stringify(contacts));
  } catch {
    // ignore
  }
}

export function loadAlarms(): AlarmItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.alarms);
    if (raw) {
      const parsed = JSON.parse(raw) as AlarmItem[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveAlarms(alarms: AlarmItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.alarms, JSON.stringify(alarms));
  } catch {
    // ignore
  }
}

export function loadCalendarEvents(): CalendarEventItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.events);
    if (raw) {
      const parsed = JSON.parse(raw) as CalendarEventItem[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveCalendarEvents(events: CalendarEventItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.events, JSON.stringify(events));
  } catch {
    // ignore
  }
}

export function loadPermissions(): PermissionSettings {
  const notifPerm: PermissionSettings['notifications'] =
    typeof Notification !== 'undefined' ? Notification.permission : 'default';
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.permissions);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PermissionSettings>;
      return {
        microphone: parsed.microphone ?? 'unknown',
        contactsEnabled: parsed.contactsEnabled ?? true,
        notifications: notifPerm,
        backgroundWakeWord: parsed.backgroundWakeWord ?? false,
      };
    }
  } catch {
    // ignore
  }
  return {
    microphone: 'unknown',
    contactsEnabled: true,
    notifications: notifPerm,
    backgroundWakeWord: false,
  };
}

export function savePermissions(permissions: PermissionSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.permissions, JSON.stringify(permissions));
  } catch {
    // ignore
  }
}

export function loadSubtitlesEnabled(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.subtitlesEnabled);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveSubtitlesEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.subtitlesEnabled, String(enabled));
  } catch {
    // ignore
  }
}

export async function readDeviceTelemetry(volume: number): Promise<ClientDeviceTelemetry> {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  let batteryLevel: number | null = null;
  let batteryCharging: boolean | null = null;

  try {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    if (typeof nav.getBattery === 'function') {
      const battery = await nav.getBattery();
      batteryLevel = battery.level;
      batteryCharging = battery.charging;
    }
  } catch {
    // Battery API not available on this browser
  }

  return {
    batteryLevel,
    batteryCharging,
    volume,
    timezone,
  };
}
