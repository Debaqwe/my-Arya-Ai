import type {
  ClientDeviceTelemetry,
  ContactItem,
  DeviceActionCard,
  EmotionState,
  VoiceStyle,
  WeatherSnapshot,
} from '../types/aaiyra.ts';

export interface ToolExecutionContext {
  contacts: ContactItem[];
  contactsEnabled: boolean;
  telemetry: ClientDeviceTelemetry;
}

export interface ToolExecutionOutcome {
  response: Record<string, unknown>;
  actionCard?: DeviceActionCard;
  emotionUpdate?: { emotion: EmotionState; voiceStyle: VoiceStyle; cueNote?: string };
  volumeUpdate?: number;
  openSettingsSection?: string;
}

const SUPPORTED_APPS: Record<string, { displayName: string; packageName: string; url: string }> = {
  youtube: {
    displayName: 'YouTube',
    packageName: 'com.google.android.youtube',
    url: 'https://www.youtube.com',
  },
  instagram: {
    displayName: 'Instagram',
    packageName: 'com.instagram.android',
    url: 'https://www.instagram.com',
  },
  whatsapp: {
    displayName: 'WhatsApp',
    packageName: 'com.whatsapp',
    url: 'https://web.whatsapp.com',
  },
  gmail: {
    displayName: 'Gmail',
    packageName: 'com.google.android.gm',
    url: 'https://mail.google.com',
  },
  maps: {
    displayName: 'Google Maps',
    packageName: 'com.google.android.apps.maps',
    url: 'https://maps.google.com',
  },
  'google maps': {
    displayName: 'Google Maps',
    packageName: 'com.google.android.apps.maps',
    url: 'https://maps.google.com',
  },
  spotify: {
    displayName: 'Spotify',
    packageName: 'com.spotify.music',
    url: 'https://open.spotify.com',
  },
  calendar: {
    displayName: 'Google Calendar',
    packageName: 'com.google.android.calendar',
    url: 'https://calendar.google.com',
  },
  calculator: {
    displayName: 'Calculator',
    packageName: 'com.google.android.calculator',
    url: 'https://www.google.com/search?q=calculator',
  },
  settings: {
    displayName: 'Settings',
    packageName: 'com.android.settings',
    url: '#settings',
  },
};

const VALID_EMOTIONS = new Set<EmotionState>([
  'calm',
  'happy',
  'sad',
  'excited',
  'angry',
  'frustrated',
  'lonely',
  'fearful',
  'anxious',
  'confused',
  'affectionate',
  'humorous',
  'sarcastic',
  'encouraging',
  'disappointed',
]);

const VALID_STYLES = new Set<VoiceStyle>([
  'sweet_friendly',
  'playful_teasing',
  'calm_comforting',
  'excited_energetic',
  'serious_professional',
  'soft_reassuring',
  'humorous_expressive',
]);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function findContacts(query: string, contacts: ContactItem[]): ContactItem[] {
  const q = normalizeText(query);
  if (!q) return [];

  // Exact match on name, relation, or alias first
  const exact = contacts.filter((c) => {
    const candidates = [c.name, c.relation ?? '', ...(c.aliases ?? [])].map(normalizeText);
    return candidates.includes(q);
  });
  if (exact.length > 0) return exact;

  // Partial substring match
  return contacts.filter((c) => {
    const candidates = [c.name, c.relation ?? '', ...(c.aliases ?? [])].map(normalizeText);
    return candidates.some((cand) => cand.includes(q) || q.includes(cand));
  });
}

function sanitizePhoneForWa(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

function describeWeatherCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Misty / Foggy';
  if (code <= 57) return 'Light Drizzle';
  if (code <= 67) return 'Rainy';
  if (code <= 77) return 'Snowy';
  if (code <= 82) return 'Rain Showers';
  if (code <= 99) return 'Thunderstorm';
  return 'Pleasant';
}

async function fetchLiveWeather(location: string): Promise<WeatherSnapshot | null> {
  try {
    const cleanLoc = location.trim() || 'Bhubaneswar';
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanLoc)}&count=1&language=en&format=json`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!geoRes.ok) return null;
    const geoJson = (await geoRes.json()) as {
      results?: Array<{ name: string; admin1?: string; country?: string; latitude: number; longitude: number }>;
    };
    const place = geoJson.results?.[0];
    if (!place) return null;

    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!weatherRes.ok) return null;
    const weatherJson = (await weatherRes.json()) as {
      current?: {
        temperature_2m: number;
        apparent_temperature: number;
        relative_humidity_2m: number;
        weather_code: number;
        wind_speed_10m: number;
      };
    };
    const curr = weatherJson.current;
    if (!curr) return null;

    return {
      location: [place.name, place.admin1].filter(Boolean).join(', '),
      temperatureC: Math.round(curr.temperature_2m),
      feelsLikeC: Math.round(curr.apparent_temperature),
      condition: describeWeatherCode(curr.weather_code),
      humidity: Math.round(curr.relative_humidity_2m),
      windKmh: Math.round(curr.wind_speed_10m),
    };
  } catch {
    return null;
  }
}

export async function executeAaiyraTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<ToolExecutionOutcome> {
  switch (name) {
    case 'updateEmotionState': {
      const rawEmotion = String(args.emotion ?? 'calm').toLowerCase() as EmotionState;
      const rawStyle = String(args.voiceStyle ?? 'sweet_friendly').toLowerCase() as VoiceStyle;
      const emotion: EmotionState = VALID_EMOTIONS.has(rawEmotion) ? rawEmotion : 'calm';
      const voiceStyle: VoiceStyle = VALID_STYLES.has(rawStyle) ? rawStyle : 'sweet_friendly';
      const cueNote = typeof args.cueNote === 'string' ? args.cueNote : undefined;

      return {
        response: { status: 'updated', emotion, voiceStyle },
        emotionUpdate: { emotion, voiceStyle, cueNote },
      };
    }

    case 'openApp': {
      const appQuery = String(args.appName ?? '').trim();
      const key = normalizeText(appQuery);
      const matchedEntry =
        SUPPORTED_APPS[key] ??
        Object.entries(SUPPORTED_APPS).find(([k, v]) =>
          k.includes(key) || normalizeText(v.displayName).includes(key)
        )?.[1];

      if (!matchedEntry) {
        return {
          response: {
            status: 'not_installed',
            appName: appQuery || 'requested app',
            message: `${appQuery || 'That app'} is not available in the supported launcher list.`,
          },
          actionCard: {
            id: makeId('app'),
            type: 'open_app',
            appName: appQuery || 'Unknown App',
            packageName: 'unavailable',
            url: '',
            installed: false,
            createdAt: Date.now(),
          },
        };
      }

      if (matchedEntry.url === '#settings') {
        return {
          response: { status: 'opened', appName: 'Settings' },
          openSettingsSection: 'voice',
        };
      }

      return {
        response: {
          status: 'ready_to_open',
          appName: matchedEntry.displayName,
          packageName: matchedEntry.packageName,
          note: 'Launcher card displayed so the user can open it safely.',
        },
        actionCard: {
          id: makeId('app'),
          type: 'open_app',
          appName: matchedEntry.displayName,
          packageName: matchedEntry.packageName,
          url: matchedEntry.url,
          installed: true,
          createdAt: Date.now(),
        },
      };
    }

    case 'searchAndCallContact': {
      if (!ctx.contactsEnabled) {
        return {
          response: {
            status: 'permission_required',
            permission: 'READ_CONTACTS',
            message: 'Contacts access is currently turned off. Ask the user kindly to enable Contacts permission in Settings.',
          },
          openSettingsSection: 'permissions',
        };
      }

      const contactName = String(args.contactName ?? '').trim();
      const confirmed = Boolean(args.confirmed);
      const matches = findContacts(contactName, ctx.contacts);

      if (matches.length === 0) {
        return {
          response: {
            status: 'not_found',
            contactName,
            message: `No contact matching "${contactName}" was found. Offer to add them in Contacts.`,
          },
        };
      }

      if (matches.length > 1) {
        return {
          response: {
            status: 'ambiguous',
            matches: matches.map((m) => ({ name: m.name, relation: m.relation, phone: m.phone })),
            message: 'Multiple contacts match. Ask the user to clarify which person they want to call.',
          },
          actionCard: {
            id: makeId('call'),
            type: 'call_contact',
            contactName,
            ambiguousMatches: matches,
            requiresConfirmation: true,
            createdAt: Date.now(),
          },
        };
      }

      const contact = matches[0];
      if (!confirmed) {
        return {
          response: {
            status: 'confirmation_required',
            contact: { name: contact.name, relation: contact.relation, phone: contact.phone },
            message: `Found ${contact.name}. Ask the user for confirmation before dialing, or tell them they can tap Call Now on screen.`,
          },
          actionCard: {
            id: makeId('call'),
            type: 'call_contact',
            contactName: contact.name,
            phone: contact.phone,
            relation: contact.relation,
            requiresConfirmation: true,
            confirmed: false,
            createdAt: Date.now(),
          },
        };
      }

      return {
        response: {
          status: 'call_ready',
          contact: { name: contact.name, phone: contact.phone },
          message: `Dialer card confirmed for ${contact.name}.`,
        },
        actionCard: {
          id: makeId('call'),
          type: 'call_contact',
          contactName: contact.name,
          phone: contact.phone,
          relation: contact.relation,
          requiresConfirmation: false,
          confirmed: true,
          createdAt: Date.now(),
        },
      };
    }

    case 'sendWhatsAppMessage': {
      if (!ctx.contactsEnabled) {
        return {
          response: {
            status: 'permission_required',
            permission: 'READ_CONTACTS',
            message: 'Contacts access is disabled. Ask the user to allow Contacts in Settings.',
          },
          openSettingsSection: 'permissions',
        };
      }

      const contactName = String(args.contactName ?? '').trim();
      const message = String(args.message ?? '').trim();
      const matches = findContacts(contactName, ctx.contacts);

      if (matches.length === 0) {
        return {
          response: {
            status: 'not_found',
            contactName,
            message: `Could not find ${contactName} in contacts.`,
          },
        };
      }

      if (matches.length > 1) {
        return {
          response: {
            status: 'ambiguous',
            matches: matches.map((m) => ({ name: m.name, relation: m.relation })),
            message: 'Multiple contacts matched. Ask which person should receive the WhatsApp message.',
          },
        };
      }

      const target = matches[0];
      const waPhone = sanitizePhoneForWa(target.phone);
      const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;

      return {
        response: {
          status: 'draft_prepared',
          contactName: target.name,
          phone: target.phone,
          message,
          note: 'WhatsApp message draft prepared for user review. Do NOT claim the message was already sent or delivered.',
        },
        actionCard: {
          id: makeId('wa'),
          type: 'whatsapp_message',
          contactName: target.name,
          phone: target.phone,
          message,
          waUrl,
          createdAt: Date.now(),
        },
      };
    }

    case 'sendGmail': {
      const rawRecipient = String(args.recipientEmail ?? '').trim();
      const subject = String(args.subject ?? '').trim();
      const body = String(args.body ?? '').trim();

      let resolvedEmail = rawRecipient;
      if (!rawRecipient.includes('@') && ctx.contactsEnabled) {
        const matches = findContacts(rawRecipient, ctx.contacts);
        if (matches[0]?.email) {
          resolvedEmail = matches[0].email;
        }
      }

      const mailtoUrl = `mailto:${encodeURIComponent(resolvedEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(resolvedEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

      return {
        response: {
          status: 'draft_prepared',
          recipientEmail: resolvedEmail,
          subject,
          note: 'Email composer draft is ready for the user to review and send. Do NOT say the email has already been sent.',
        },
        actionCard: {
          id: makeId('gmail'),
          type: 'send_gmail',
          recipientEmail: resolvedEmail,
          subject,
          body,
          mailtoUrl,
          gmailUrl,
          createdAt: Date.now(),
        },
      };
    }

    case 'getBatteryStatus': {
      const level = ctx.telemetry.batteryLevel;
      const charging = ctx.telemetry.batteryCharging;
      if (level === null) {
        return {
          response: {
            status: 'unavailable',
            message: 'Browser did not expose hardware battery percentage on this device.',
          },
          actionCard: {
            id: makeId('sys'),
            type: 'system_info',
            title: 'Battery Status',
            detail: 'Battery sensor unavailable on this browser',
            createdAt: Date.now(),
          },
        };
      }
      const pct = Math.round(level * 100);
      const stateText = charging ? `${pct}% · Charging` : `${pct}% remaining`;
      return {
        response: { status: 'ok', percentage: pct, charging: Boolean(charging) },
        actionCard: {
          id: makeId('sys'),
          type: 'system_info',
          title: 'Battery',
          detail: stateText,
          createdAt: Date.now(),
        },
      };
    }

    case 'getCurrentDateTime': {
      const tz = ctx.telemetry.timezone || 'Asia/Kolkata';
      const now = new Date();
      let formattedTime = now.toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: tz,
      });
      let formattedDate = now.toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: tz,
      });
      return {
        response: {
          status: 'ok',
          time: formattedTime,
          date: formattedDate,
          timezone: tz,
        },
        actionCard: {
          id: makeId('time'),
          type: 'system_info',
          title: formattedTime,
          detail: formattedDate,
          createdAt: Date.now(),
        },
      };
    }

    case 'getWeather': {
      const location = String(args.location ?? 'Bhubaneswar').trim() || 'Bhubaneswar';
      const weather = await fetchLiveWeather(location);
      if (!weather) {
        return {
          response: {
            status: 'error',
            message: `Could not reach the live weather service for ${location} right now.`,
          },
        };
      }
      return {
        response: { status: 'ok', weather },
        actionCard: {
          id: makeId('weather'),
          type: 'weather',
          weather,
          createdAt: Date.now(),
        },
      };
    }

    case 'adjustMediaVolume': {
      const raw = Number(args.level ?? 80);
      const clamped = Math.max(0, Math.min(100, Number.isFinite(raw) ? Math.round(raw) : 80));
      return {
        response: { status: 'ok', volumePercent: clamped },
        volumeUpdate: clamped,
        actionCard: {
          id: makeId('vol'),
          type: 'system_info',
          title: 'Voice Volume',
          detail: `Set to ${clamped}%`,
          createdAt: Date.now(),
        },
      };
    }

    case 'openSystemSettings': {
      const section = String(args.section ?? 'voice').toLowerCase();
      return {
        response: { status: 'opened', section },
        openSettingsSection: section,
      };
    }

    case 'startNavigation': {
      const destination = String(args.destination ?? '').trim();
      const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
      return {
        response: {
          status: 'ready',
          destination,
          note: 'Google Maps route card is ready for the user to launch.',
        },
        actionCard: {
          id: makeId('nav'),
          type: 'navigation',
          destination,
          mapsUrl,
          createdAt: Date.now(),
        },
      };
    }

    case 'setAlarm': {
      const time = String(args.time ?? '').trim();
      const label = String(args.label ?? 'Aaiyra Reminder').trim() || 'Aaiyra Reminder';
      const alarm = {
        id: makeId('alarm'),
        time,
        label,
        enabled: true,
      };
      return {
        response: { status: 'scheduled', alarm },
        actionCard: {
          id: makeId('alarm-card'),
          type: 'alarm',
          alarm,
          createdAt: Date.now(),
        },
      };
    }

    case 'createCalendarEvent': {
      const title = String(args.title ?? 'Event').trim();
      const dateTime = String(args.dateTime ?? 'Soon').trim();
      const notes = typeof args.notes === 'string' ? args.notes.trim() : '';
      const event = {
        id: makeId('event'),
        title,
        dateTime,
        notes: notes || undefined,
      };
      const calendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&details=${encodeURIComponent(
        [dateTime, notes].filter(Boolean).join(' — ')
      )}`;
      return {
        response: { status: 'created', event },
        actionCard: {
          id: makeId('cal-card'),
          type: 'calendar_event',
          event,
          calendarUrl,
          createdAt: Date.now(),
        },
      };
    }

    case 'searchWeb': {
      const query = String(args.query ?? '').trim();
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      return {
        response: { status: 'ready', query },
        actionCard: {
          id: makeId('web'),
          type: 'web_search',
          query,
          searchUrl,
          createdAt: Date.now(),
        },
      };
    }

    default:
      return {
        response: { status: 'unsupported_tool', name },
      };
  }
}
