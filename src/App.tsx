import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Captions,
  Hand,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  SlidersHorizontal,
} from 'lucide-react';
import { AaiyraOrb } from './components/AaiyraOrb';
import { ActionOverlay } from './components/ActionOverlay';
import { OnboardingView } from './components/OnboardingView';
import { SettingsDrawer, type SettingsTab } from './components/SettingsDrawer';
import {
  loadAlarms,
  loadCalendarEvents,
  loadContacts,
  loadLanguageMode,
  loadOdiaRectifierEnabled,
  loadOnboardingDone,
  loadPermissions,
  loadSubtitlesEnabled,
  loadVoiceName,
  loadVoiceStyle,
  readDeviceTelemetry,
  saveAlarms,
  saveCalendarEvents,
  saveContacts,
  saveLanguageMode,
  saveOdiaRectifierEnabled,
  saveOnboardingDone,
  savePermissions,
  saveSubtitlesEnabled,
  saveVoiceName,
  saveVoiceStyle,
} from './services/deviceStorage';
import { LiveAudioEngine, playAcousticCue } from './services/liveAudioEngine';
import { LocalWakeWordService } from './services/wakeWordService';
import {
  EMOTION_LABELS,
  LANGUAGE_MODE_LABELS,
  type AlarmItem,
  type CalendarEventItem,
  type ContactItem,
  type DeviceActionCard,
  type EmotionState,
  type LanguageMode,
  type OrbState,
  type PermissionSettings,
  type VoiceOption,
  type VoiceStyle,
} from './types/aaiyra';

const FALLBACK_VOICES: VoiceOption[] = [
  {
    id: 'en-in-commercial-2',
    displayName: 'Aaiyra Bright (India)',
    description: 'Youthful, bright, breezy Indian female voice — best for Odia & Odia-English',
  },
  {
    id: 'en-in-commercial-3',
    displayName: 'Aaiyra Crisp (India)',
    description: 'Confident, clear, young Indian female voice with crisp consonant clarity',
  },
  {
    id: 'en-in-commercial-11',
    displayName: 'Aaiyra Warm (India)',
    description: 'Warm, expressive, engaging Indian female companion voice',
  },
  {
    id: 'bn-in-assistant-1',
    displayName: 'Eastern Soft (East India)',
    description: 'Conversational Eastern Indian female voice with naturally rounded vowels',
  },
];

const QUICK_LANGUAGES: Array<{ id: LanguageMode; short: string }> = [
  { id: 'odia_english', short: 'Odia + Eng' },
  { id: 'odia', short: 'ଓଡ଼ିଆ' },
  { id: 'english', short: 'English' },
  { id: 'hindi', short: 'हिन्दी' },
  { id: 'auto', short: 'Auto' },
];

export default function App() {
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !loadOnboardingDone());
  const [languageMode, setLanguageMode] = useState<LanguageMode>(() => loadLanguageMode());
  const [voiceStyle, setVoiceStyle] = useState<VoiceStyle>(() => loadVoiceStyle());
  const [voiceName, setVoiceName] = useState<string>(() => loadVoiceName());
  const [odiaRectifierEnabled, setOdiaRectifierEnabled] = useState<boolean>(() =>
    loadOdiaRectifierEnabled()
  );
  const [voices, setVoices] = useState<VoiceOption[]>(FALLBACK_VOICES);
  const [volume, setVolume] = useState<number>(85);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(() => loadSubtitlesEnabled());
  const [permissions, setPermissions] = useState<PermissionSettings>(() => loadPermissions());
  const [contacts, setContacts] = useState<ContactItem[]>(() => loadContacts());
  const [alarms, setAlarms] = useState<AlarmItem[]>(() => loadAlarms());
  const [events, setEvents] = useState<CalendarEventItem[]>(() => loadCalendarEvents());

  const [sessionStatus, setSessionStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isThinkingTool, setIsThinkingTool] = useState(false);
  const [emotion, setEmotion] = useState<EmotionState>('calm');
  const [wakeStatus, setWakeStatus] = useState<'inactive' | 'listening' | 'unsupported' | 'blocked'>('inactive');

  const [userCaption, setUserCaption] = useState('');
  const [aaiyraCaption, setAaiyraCaption] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [actionCards, setActionCards] = useState<DeviceActionCard[]>([]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('voice');

  const engineRef = useRef<LiveAudioEngine | null>(null);
  const wakeServiceRef = useRef<LocalWakeWordService | null>(null);
  const captionTimeoutRef = useRef<number | null>(null);

  // Refs for fresh state inside async/audio callbacks
  const stateSnapshotRef = useRef({
    languageMode,
    voiceStyle,
    voiceName,
    odiaRectifierEnabled,
    contacts,
    contactsEnabled: permissions.contactsEnabled,
    volume,
    backgroundWakeWord: permissions.backgroundWakeWord,
    sessionStatus,
  });
  stateSnapshotRef.current = {
    languageMode,
    voiceStyle,
    voiceName,
    odiaRectifierEnabled,
    contacts,
    contactsEnabled: permissions.contactsEnabled,
    volume,
    backgroundWakeWord: permissions.backgroundWakeWord,
    sessionStatus,
  };

  // Load curated female voices from server
  useEffect(() => {
    let mounted = true;
    fetch('/api/voices')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { voices?: VoiceOption[] } | null) => {
        if (mounted && data?.voices && data.voices.length > 0) {
          setVoices(data.voices);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Persist settings
  useEffect(() => saveLanguageMode(languageMode), [languageMode]);
  useEffect(() => saveVoiceStyle(voiceStyle), [voiceStyle]);
  useEffect(() => saveVoiceName(voiceName), [voiceName]);
  useEffect(() => saveOdiaRectifierEnabled(odiaRectifierEnabled), [odiaRectifierEnabled]);
  useEffect(() => saveContacts(contacts), [contacts]);
  useEffect(() => saveAlarms(alarms), [alarms]);
  useEffect(() => saveCalendarEvents(events), [events]);
  useEffect(() => savePermissions(permissions), [permissions]);
  useEffect(() => saveSubtitlesEnabled(subtitlesEnabled), [subtitlesEnabled]);

  const scheduleCaptionFade = useCallback(() => {
    if (captionTimeoutRef.current !== null) {
      window.clearTimeout(captionTimeoutRef.current);
    }
    captionTimeoutRef.current = window.setTimeout(() => {
      setUserCaption('');
      setAaiyraCaption('');
    }, 9000);
  }, []);

  const stopSession = useCallback(() => {
    engineRef.current?.stop();
    setSessionStatus('disconnected');
    setIsSpeaking(false);
    setIsUserSpeaking(false);
    setIsThinkingTool(false);
    setIsMuted(false);
  }, []);

  const startSession = useCallback(async (wakeTriggered = false) => {
    setErrorBanner(null);
    // Stop wake-word standby cleanly before acquiring 16kHz mic stream
    wakeServiceRef.current?.stop();

    if (!engineRef.current) {
      engineRef.current = new LiveAudioEngine({
        onStatusChange: (status) => {
          setSessionStatus(status);
          if (status === 'connected') {
            playAcousticCue('connect');
            setPermissions((prev) => ({ ...prev, microphone: 'granted' }));
          }
          if (status === 'disconnected') {
            setIsSpeaking(false);
            setIsUserSpeaking(false);
            setIsThinkingTool(false);
            setIsMuted(false);
          }
        },
        onSpeakingChange: (speaking) => {
          setIsSpeaking(speaking);
          if (speaking) {
            setIsThinkingTool(false);
          }
        },
        onUserSpeechChange: (speaking) => {
          setIsUserSpeaking(speaking);
        },
        onInputTranscript: (text) => {
          setUserCaption((prev) => `${prev}${text}`.slice(-220));
          setAaiyraCaption('');
          scheduleCaptionFade();
        },
        onOutputTranscript: (text) => {
          setAaiyraCaption((prev) => `${prev}${text}`.slice(-320));
          scheduleCaptionFade();
        },
        onTurnComplete: () => {
          setIsThinkingTool(false);
          scheduleCaptionFade();
        },
        onInterrupted: () => {
          setIsSpeaking(false);
          setIsThinkingTool(false);
          setAaiyraCaption('');
        },
        onToolRunning: () => {
          setIsThinkingTool(true);
        },
        onActionCard: (card) => {
          setIsThinkingTool(false);
          setActionCards((prev) => [card, ...prev].slice(0, 3));
          if (card.type === 'alarm') {
            setAlarms((prev) => [card.alarm, ...prev]);
          } else if (card.type === 'calendar_event') {
            setEvents((prev) => [card.event, ...prev]);
          }
        },
        onEmotionUpdate: (nextEmotion, nextStyle) => {
          setEmotion(nextEmotion);
          setVoiceStyle(nextStyle);
        },
        onVolumeUpdate: (level) => {
          setVolume(level);
        },
        onOpenSettings: (section) => {
          const valid: SettingsTab[] = ['voice', 'permissions', 'contacts', 'alarms'];
          setSettingsTab(valid.includes(section as SettingsTab) ? (section as SettingsTab) : 'voice');
          setSettingsOpen(true);
        },
        onError: (message) => {
          setErrorBanner(message);
          if (message.toLowerCase().includes('microphone')) {
            setPermissions((prev) => ({ ...prev, microphone: 'denied' }));
          }
        },
      });
    }

    const snap = stateSnapshotRef.current;
    const telemetry = await readDeviceTelemetry(snap.volume);
    const greetingPrompt = wakeTriggered
      ? 'The user just woke you with your wake phrase "Hey Aaiyra". Greet them spontaneously in 1 short warm sentence in the active language mode.'
      : undefined;

    await engineRef.current.start({
      languageMode: snap.languageMode,
      voiceStyle: snap.voiceStyle,
      voiceName: snap.voiceName,
      odiaRectifierEnabled: snap.odiaRectifierEnabled,
      contacts: snap.contacts,
      contactsEnabled: snap.contactsEnabled,
      telemetry,
      initialGreetingPrompt: greetingPrompt,
    });
  }, [scheduleCaptionFade]);

  // Manage local wake-word standby cleanly when session is idle
  useEffect(() => {
    if (!wakeServiceRef.current) {
      wakeServiceRef.current = new LocalWakeWordService(
        () => {
          playAcousticCue('wake');
          void startSession(true);
        },
        (status) => {
          setWakeStatus(status);
        }
      );
    }

    if (
      !showOnboarding &&
      permissions.backgroundWakeWord &&
      sessionStatus === 'disconnected'
    ) {
      wakeServiceRef.current.start();
    } else {
      wakeServiceRef.current.stop();
    }
  }, [permissions.backgroundWakeWord, sessionStatus, showOnboarding, startSession]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      wakeServiceRef.current?.stop();
      engineRef.current?.stop();
      if (captionTimeoutRef.current !== null) {
        window.clearTimeout(captionTimeoutRef.current);
      }
    };
  }, []);

  // Push live context updates mid-session when language, voice style, rectifier, or contacts change
  useEffect(() => {
    if (sessionStatus === 'connected' && engineRef.current) {
      engineRef.current.updateContext({
        languageMode,
        voiceStyle,
        voiceName,
        odiaRectifierEnabled,
        contacts,
        contactsEnabled: permissions.contactsEnabled,
      });
    }
  }, [
    languageMode,
    voiceStyle,
    voiceName,
    odiaRectifierEnabled,
    contacts,
    permissions.contactsEnabled,
    sessionStatus,
  ]);

  // Check active alarms every 15 seconds
  useEffect(() => {
    if (alarms.length === 0) return;
    const interval = window.setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const current24 = `${hh}:${mm}`;

      setAlarms((prev) => {
        let changed = false;
        const next = prev.map((alarm) => {
          if (alarm.enabled && !alarm.triggered && alarm.time.includes(current24)) {
            changed = true;
            playAcousticCue('alarm');
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              new Notification('Aaiyra Alarm', { body: `${alarm.time} · ${alarm.label}` });
            }
            setActionCards((cards) =>
              [
                {
                  id: `ring-${Date.now()}`,
                  type: 'system_info' as const,
                  title: `Alarm · ${alarm.time}`,
                  detail: alarm.label,
                  createdAt: Date.now(),
                },
                ...cards,
              ].slice(0, 3)
            );
            return { ...alarm, triggered: true };
          }
          return alarm;
        });
        return changed ? next : prev;
      });
    }, 15000);
    return () => window.clearInterval(interval);
  }, [alarms.length]);

  const requestMicrophonePermission = async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) track.stop();
      setPermissions((prev) => ({ ...prev, microphone: 'granted' }));
      setErrorBanner(null);
      return true;
    } catch {
      setPermissions((prev) => ({ ...prev, microphone: 'denied' }));
      return false;
    }
  };

  const requestNotificationPermission = async (): Promise<void> => {
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      setPermissions((prev) => ({ ...prev, notifications: result }));
    } catch {
      // ignore
    }
  };

  const handleToggleSession = () => {
    if (sessionStatus === 'disconnected') {
      void startSession(false);
    } else {
      stopSession();
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    engineRef.current?.setMuted(next);
  };

  const handleManualInterrupt = () => {
    engineRef.current?.interruptPlayback(true);
    setIsSpeaking(false);
  };

  const handleVolumeChange = (level: number) => {
    setVolume(level);
    engineRef.current?.setVolume(level);
  };

  const handleConfirmCall = (cardId: string, contact: { name: string; phone: string }) => {
    setActionCards((prev) =>
      prev.map((c) =>
        c.id === cardId && c.type === 'call_contact'
          ? { ...c, confirmed: true, requiresConfirmation: false, contactName: contact.name, phone: contact.phone }
          : c
      )
    );
  };

  const handleSelectAmbiguousContact = (cardId: string, contact: ContactItem) => {
    setActionCards((prev) =>
      prev.map((c) =>
        c.id === cardId && c.type === 'call_contact'
          ? {
              ...c,
              contactName: contact.name,
              phone: contact.phone,
              relation: contact.relation,
              ambiguousMatches: undefined,
              requiresConfirmation: true,
              confirmed: false,
            }
          : c
      )
    );
  };

  const getAudioLevels = useCallback(() => {
    if (!engineRef.current) {
      return { inputLevel: 0, outputLevel: 0, bands: [] };
    }
    return engineRef.current.getAudioLevels();
  }, []);

  // Derive Orb visual state
  const orbState: OrbState = errorBanner
    ? 'error'
    : sessionStatus === 'connecting'
      ? 'connecting'
      : sessionStatus === 'connected'
        ? isSpeaking
          ? 'speaking'
          : isThinkingTool
            ? 'thinking'
            : 'listening'
        : wakeStatus === 'listening'
          ? 'standby'
          : 'idle';

  const stateHeadline =
    orbState === 'connecting'
      ? 'Connecting to Aaiyra…'
      : orbState === 'speaking'
        ? 'Aaiyra is speaking'
        : orbState === 'thinking'
          ? 'Working on it…'
          : orbState === 'listening'
            ? isMuted
              ? 'Microphone muted'
              : isUserSpeaking
                ? 'Listening closely…'
                : 'Listening · Speak naturally'
            : orbState === 'standby'
              ? 'Standby · Say “Hey Aaiyra”'
              : orbState === 'error'
                ? 'Voice connection paused'
                : 'Tap the orb to talk';

  const activeCaptionText = aaiyraCaption || userCaption;
  const activeCaptionSpeaker = aaiyraCaption ? 'Aaiyra' : userCaption ? 'You' : null;

  return (
    <div className="relative min-h-screen w-full bg-[#05050a] text-[#f2f4ff] flex flex-col overflow-hidden">
      {/* Subtle deep-space ambient holographic lighting */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(91, 33, 182, 0.16) 0%, rgba(30, 58, 138, 0.08) 38%, rgba(5, 5, 10, 1) 74%)',
        }}
      />

      {/* Top Bar Contract: 3 clean single-line zones */}
      <header className="relative z-30 w-full max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8 shrink-0">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            if (showOnboarding) {
              saveOnboardingDone(true);
              setShowOnboarding(false);
            }
          }}
          className="text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Aaiyra AI
        </a>

        {/* Clean single-line language selector tabs */}
        <nav
          aria-label="Language mode"
          className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]"
        >
          {QUICK_LANGUAGES.map((lang) => {
            const active = languageMode === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => setLanguageMode(lang.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-violet-600/30 text-white border border-violet-400/30'
                    : 'text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                {lang.short}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => {
            setSettingsTab('voice');
            setSettingsOpen(true);
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-4 h-4 text-cyan-300" />
          <span>Settings</span>
        </button>
      </header>

      {/* Main Stage */}
      {showOnboarding ? (
        <OnboardingView
          permissions={permissions}
          voiceName={voiceName}
          onRequestMicrophone={requestMicrophonePermission}
          onRequestNotifications={requestNotificationPermission}
          onToggleContacts={(enabled) =>
            setPermissions((prev) => ({ ...prev, contactsEnabled: enabled }))
          }
          onToggleWakeWord={(enabled) =>
            setPermissions((prev) => ({ ...prev, backgroundWakeWord: enabled }))
          }
          onComplete={(startNow) => {
            saveOnboardingDone(true);
            setShowOnboarding(false);
            if (startNow) {
              void startSession(false);
            }
          }}
        />
      ) : (
        <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 pb-6 flex flex-col items-center justify-between">
          {/* Mobile language switcher (clean single row, scrolls horizontally if needed) */}
          <div className="md:hidden w-full overflow-x-auto pb-1">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08] mx-auto">
              {QUICK_LANGUAGES.map((lang) => {
                const active = languageMode === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => setLanguageMode(lang.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-violet-600/30 text-white border border-violet-400/30'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {lang.short}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center Spatial Stage: Orb + Optional Side Action Cards on Desktop */}
          <div className="w-full flex-1 flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-12 my-auto py-2">
            {/* Primary Focal Anchor: Central Holographic Orb */}
            <div className="flex flex-col items-center justify-center w-full max-w-xl">
              <AaiyraOrb
                orbState={orbState}
                emotion={emotion}
                getAudioLevels={getAudioLevels}
                onToggleSession={handleToggleSession}
              />

              {/* Clean unboxed typographic voice status & emotional aura */}
              <div className="mt-1 text-center space-y-1.5 max-w-lg px-2">
                <h1
                  className="text-xl sm:text-2xl font-medium text-white tracking-tight"
                  style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
                >
                  {stateHeadline}
                </h1>

                <p className="text-xs sm:text-sm text-slate-400">
                  <span>{LANGUAGE_MODE_LABELS[languageMode].native}</span>
                  <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                  <span>{EMOTION_LABELS[emotion]}</span>
                  {odiaRectifierEnabled && (languageMode === 'odia' || languageMode === 'odia_english') && (
                    <>
                      <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                      <span className="text-cyan-300/90">Odia AI Tuned</span>
                    </>
                  )}
                </p>
              </div>

              {/* Transient Spoken Captions (Voice-first, zero chat UI) */}
              <div className="mt-5 min-h-[54px] w-full max-w-lg px-4 flex items-center justify-center">
                {errorBanner ? (
                  <div
                    role="alert"
                    className="w-full rounded-2xl bg-rose-950/50 border border-rose-400/25 px-4 py-3 text-center"
                  >
                    <p className="text-xs sm:text-sm text-rose-200">{errorBanner}</p>
                  </div>
                ) : subtitlesEnabled && activeCaptionText ? (
                  <p className="text-sm sm:text-base text-center text-slate-200/90 leading-relaxed transition-opacity duration-300">
                    <span className="text-cyan-300 font-medium mr-1.5">
                      {activeCaptionSpeaker}:
                    </span>
                    {activeCaptionText}
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm text-center text-slate-500 leading-relaxed">
                    {sessionStatus === 'connected'
                      ? 'Interrupt anytime by speaking — try “Aaiyra, kana karuchu?” or “YouTube kholide”'
                      : 'Speak naturally in Odia, English, or Hindi · Voice-only companion'}
                  </p>
                )}
              </div>
            </div>

            {/* Contextual Tool Action Cards (only appear when Aaiyra executes a native device action) */}
            {actionCards.length > 0 && (
              <div className="w-full lg:w-[390px] shrink-0 flex justify-center">
                <ActionOverlay
                  cards={actionCards}
                  onDismiss={(id) =>
                    setActionCards((prev) => prev.filter((c) => c.id !== id))
                  }
                  onConfirmCall={handleConfirmCall}
                  onSelectAmbiguousContact={handleSelectAmbiguousContact}
                />
              </div>
            )}
          </div>

          {/* Bottom Ergonomic Voice Dock */}
          <footer className="w-full max-w-xl mx-auto pt-2 flex flex-col items-center gap-3">
            <div className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 sm:gap-3 px-3 py-2.5 rounded-2xl bg-[#0b0e1d]/80 backdrop-blur-xl border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.5)]">
              {/* Local Wake-Word Standby Toggle */}
              <button
                type="button"
                onClick={() => {
                  const next = !permissions.backgroundWakeWord;
                  setPermissions((prev) => ({ ...prev, backgroundWakeWord: next }));
                }}
                aria-pressed={permissions.backgroundWakeWord}
                title={
                  LocalWakeWordService.isSupported()
                    ? 'Toggle local “Hey Aaiyra” wake-word standby'
                    : 'Wake-word standby requires a browser supporting Speech Recognition'
                }
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 border ${
                  permissions.backgroundWakeWord
                    ? 'bg-violet-600/25 border-violet-400/40 text-violet-100'
                    : 'bg-white/[0.04] border-transparent text-slate-400 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Radio className="w-4 h-4" />
                <span className="hidden sm:inline">Hey Aaiyra</span>
              </button>

              {/* Mute Mic (when connected) */}
              {sessionStatus === 'connected' && (
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                  className={`min-w-[44px] min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
                    isMuted
                      ? 'bg-rose-500/20 border-rose-400/35 text-rose-200'
                      : 'bg-white/[0.06] border-white/10 text-slate-200 hover:bg-white/[0.12]'
                  }`}
                >
                  {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Mute'}</span>
                </button>
              )}

              {/* Primary Talk / End Call CTA */}
              <button
                type="button"
                onClick={handleToggleSession}
                className={`min-h-[48px] px-6 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 active:scale-[0.98] ${
                  sessionStatus === 'disconnected'
                    ? 'bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 text-white shadow-lg shadow-violet-900/35'
                    : 'bg-rose-600/90 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/40'
                }`}
              >
                {sessionStatus === 'disconnected' ? (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>Talk to Aaiyra</span>
                  </>
                ) : (
                  <>
                    <PhoneOff className="w-4 h-4" />
                    <span>End Session</span>
                  </>
                )}
              </button>

              {/* Tap-to-Interrupt when Aaiyra is speaking */}
              {sessionStatus === 'connected' && isSpeaking && (
                <button
                  type="button"
                  onClick={handleManualInterrupt}
                  aria-label="Interrupt Aaiyra"
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-medium text-cyan-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Hand className="w-4 h-4" />
                  <span className="hidden sm:inline">Interrupt</span>
                </button>
              )}

              {/* Captions Toggle */}
              <button
                type="button"
                onClick={() => setSubtitlesEnabled((prev) => !prev)}
                aria-pressed={subtitlesEnabled}
                aria-label={subtitlesEnabled ? 'Hide live captions' : 'Show live captions'}
                className={`min-w-[44px] min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center justify-center transition-colors shrink-0 border ${
                  subtitlesEnabled
                    ? 'bg-cyan-500/15 border-cyan-400/30 text-cyan-200'
                    : 'bg-white/[0.04] border-transparent text-slate-400 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Captions className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11px] text-slate-500 tracking-wide">
              Aaiyra AI · Crafted by Yasin Xpertz
            </p>
          </footer>
        </main>
      )}

      {/* Slide-Over Companion Settings */}
      <SettingsDrawer
        isOpen={settingsOpen}
        activeTab={settingsTab}
        onTabChange={setSettingsTab}
        onClose={() => setSettingsOpen(false)}
        languageMode={languageMode}
        onLanguageChange={setLanguageMode}
        voiceStyle={voiceStyle}
        onVoiceStyleChange={setVoiceStyle}
        voiceName={voiceName}
        voices={voices}
        onVoiceNameChange={setVoiceName}
        odiaRectifierEnabled={odiaRectifierEnabled}
        onToggleOdiaRectifier={setOdiaRectifierEnabled}
        volume={volume}
        onVolumeChange={handleVolumeChange}
        subtitlesEnabled={subtitlesEnabled}
        onToggleSubtitles={setSubtitlesEnabled}
        permissions={permissions}
        onRequestMicrophone={requestMicrophonePermission}
        onRequestNotifications={requestNotificationPermission}
        onToggleContactsPermission={(enabled) =>
          setPermissions((prev) => ({ ...prev, contactsEnabled: enabled }))
        }
        onToggleWakeWord={(enabled) =>
          setPermissions((prev) => ({ ...prev, backgroundWakeWord: enabled }))
        }
        onReopenOnboarding={() => setShowOnboarding(true)}
        contacts={contacts}
        onAddContact={(contact) =>
          setContacts((prev) => [
            { ...contact, id: `c-${Date.now()}` },
            ...prev,
          ])
        }
        onDeleteContact={(id) =>
          setContacts((prev) => prev.filter((c) => c.id !== id))
        }
        alarms={alarms}
        onDeleteAlarm={(id) =>
          setAlarms((prev) => prev.filter((a) => a.id !== id))
        }
        events={events}
        onDeleteEvent={(id) =>
          setEvents((prev) => prev.filter((e) => e.id !== id))
        }
      />
    </div>
  );
}
