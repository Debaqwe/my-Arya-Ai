import { useState } from 'react';
import {
  AlarmClock,
  Calendar,
  Plus,
  Shield,
  Sliders,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  LANGUAGE_MODE_LABELS,
  VOICE_STYLE_LABELS,
  type AlarmItem,
  type CalendarEventItem,
  type ContactItem,
  type LanguageMode,
  type PermissionSettings,
  type VoiceOption,
  type VoiceStyle,
} from '../types/aaiyra';

export type SettingsTab = 'voice' | 'permissions' | 'contacts' | 'alarms';

interface SettingsDrawerProps {
  isOpen: boolean;
  activeTab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
  onClose: () => void;
  languageMode: LanguageMode;
  onLanguageChange: (mode: LanguageMode) => void;
  voiceStyle: VoiceStyle;
  onVoiceStyleChange: (style: VoiceStyle) => void;
  voiceName: string;
  voices: VoiceOption[];
  onVoiceNameChange: (name: string) => void;
  odiaRectifierEnabled: boolean;
  onToggleOdiaRectifier: (enabled: boolean) => void;
  volume: number;
  onVolumeChange: (level: number) => void;
  subtitlesEnabled: boolean;
  onToggleSubtitles: (enabled: boolean) => void;
  permissions: PermissionSettings;
  onRequestMicrophone: () => Promise<boolean>;
  onRequestNotifications: () => Promise<void>;
  onToggleContactsPermission: (enabled: boolean) => void;
  onToggleWakeWord: (enabled: boolean) => void;
  onReopenOnboarding: () => void;
  contacts: ContactItem[];
  onAddContact: (contact: Omit<ContactItem, 'id'>) => void;
  onDeleteContact: (id: string) => void;
  alarms: AlarmItem[];
  onDeleteAlarm: (id: string) => void;
  events: CalendarEventItem[];
  onDeleteEvent: (id: string) => void;
}

export function SettingsDrawer({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  languageMode,
  onLanguageChange,
  voiceStyle,
  onVoiceStyleChange,
  voiceName,
  voices,
  onVoiceNameChange,
  odiaRectifierEnabled,
  onToggleOdiaRectifier,
  volume,
  onVolumeChange,
  subtitlesEnabled,
  onToggleSubtitles,
  permissions,
  onRequestMicrophone,
  onRequestNotifications,
  onToggleContactsPermission,
  onToggleWakeWord,
  onReopenOnboarding,
  contacts,
  onAddContact,
  onDeleteContact,
  alarms,
  onDeleteAlarm,
  events,
  onDeleteEvent,
}: SettingsDrawerProps) {
  const [newName, setNewName] = useState('');
  const [newRelation, setNewRelation] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [testingVoiceId, setTestingVoiceId] = useState<string | null>(null);
  const [customOdiaInput, setCustomOdiaInput] = useState('');
  const [rectifiedPreview, setRectifiedPreview] = useState<string | null>(null);
  const [isTestingPhrase, setIsTestingPhrase] = useState(false);

  if (!isOpen) return null;

  const playRectifiedSpeech = async (text: string, targetVoiceId: string) => {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        voiceName: targetVoiceId,
        languageMode,
        voiceStyle,
        rectifyOdia: odiaRectifierEnabled,
      }),
    });
    const data = (await res.json()) as { audioWavBase64?: string; rectifiedText?: string };
    if (res.ok && data.audioWavBase64) {
      if (data.rectifiedText) {
        setRectifiedPreview(data.rectifiedText);
      }
      const audio = new Audio(`data:audio/wav;base64,${data.audioWavBase64}`);
      await new Promise<void>((resolve) => {
        audio.onended = () => resolve();
        audio.onerror = () => resolve();
        audio.play().catch(() => resolve());
      });
    }
  };

  const handleTestVoice = async (id: string) => {
    if (testingVoiceId || isTestingPhrase) return;
    setTestingVoiceId(id);
    try {
      const sampleText =
        languageMode === 'hindi'
          ? 'नमस्ते! मैं आइरा हूँ। आज क्या प्लान है?'
          : languageMode === 'english'
            ? 'Hey there! I am Aaiyra. Ready to make today interesting?'
            : 'ନମସ୍କାର ବାବୁ! ମୁଁ ଆଇରା କହୁଛି। ଆଜି କଣ ପ୍ଲାନ ଅଛି?';
      await playRectifiedSpeech(sampleText, id);
    } finally {
      setTestingVoiceId(null);
    }
  };

  const handleTestOdiaPhrase = async (phrase: string) => {
    const trimmed = phrase.trim();
    if (!trimmed || isTestingPhrase || testingVoiceId) return;
    setIsTestingPhrase(true);
    try {
      await playRectifiedSpeech(trimmed, voiceName);
    } finally {
      setIsTestingPhrase(false);
    }
  };

  const handleCreateContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    onAddContact({
      name: newName.trim(),
      relation: newRelation.trim() || undefined,
      phone: newPhone.trim(),
      email: newEmail.trim() || undefined,
      aliases: [newName.trim().toLowerCase(), ...(newRelation.trim() ? [newRelation.trim().toLowerCase()] : [])],
    });
    setNewName('');
    setNewRelation('');
    setNewPhone('');
    setNewEmail('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-label="Aaiyra Companion Settings"
        className="relative z-10 w-full max-w-md h-full bg-[#090c18]/95 backdrop-blur-2xl border-l border-white/10 flex flex-col shadow-2xl"
      >
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2
              className="text-lg font-semibold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Companion Studio
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Aaiyra AI · Developed by Yasin Xpertz
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-6 pt-4 pb-2">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/5 border border-white/8">
            {(
              [
                { id: 'voice', label: 'Voice', icon: Sliders },
                { id: 'permissions', label: 'Privacy', icon: Shield },
                { id: 'contacts', label: 'Contacts', icon: Users },
                { id: 'alarms', label: 'Schedule', icon: AlarmClock },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-violet-600/30 text-white border border-violet-400/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
          {activeTab === 'voice' && (
            <>
              <section className="rounded-2xl bg-violet-500/8 border border-violet-400/20 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium text-white">
                      AI Odia Pronunciation Rectifier
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      Normalizes spoken Odia into pure Odia Unicode (ଓଡ଼ିଆ) and speaks with Bhubaneswar–Cuttack vowel & retroflex articulation.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={odiaRectifierEnabled}
                    onClick={() => onToggleOdiaRectifier(!odiaRectifierEnabled)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      odiaRectifierEnabled
                        ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-100'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {odiaRectifierEnabled ? 'Active' : 'Off'}
                  </button>
                </div>

                <div className="pt-2 border-t border-white/8 space-y-2">
                  <div className="text-xs text-slate-400">Verify Odia Pronunciation</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'କଣ କରୁଛୁ ବାବୁ?',
                      'ମନ ଖରାପ କରନି, ମୁଁ ଶୁଣୁଛି।',
                      'ଭଲ ଅଛି ତ? ଚାଲ କିଛି interesting କରିବା!',
                    ].map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        disabled={isTestingPhrase}
                        onClick={() => handleTestOdiaPhrase(phrase)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-xs text-slate-200 transition-colors disabled:opacity-50"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Type Odia or Romanized (e.g. kana karuchu)"
                      value={customOdiaInput}
                      onChange={(e) => setCustomOdiaInput(e.target.value)}
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      disabled={isTestingPhrase || !customOdiaInput.trim()}
                      onClick={() => handleTestOdiaPhrase(customOdiaInput)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      {isTestingPhrase ? 'Speaking…' : 'Speak'}
                    </button>
                  </div>
                  {rectifiedPreview && (
                    <p className="text-xs text-cyan-200/90 pt-1">
                      Rectified script: {rectifiedPreview}
                    </p>
                  )}
                </div>
              </section>

              <section>
                <h3 className="text-xs font-medium text-slate-400 mb-2.5">
                  Conversation Language
                </h3>
                <div className="grid grid-cols-1 gap-2">
                  {(Object.keys(LANGUAGE_MODE_LABELS) as LanguageMode[]).map((mode) => {
                    const meta = LANGUAGE_MODE_LABELS[mode];
                    const selected = languageMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onLanguageChange(mode)}
                        className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                          selected
                            ? 'bg-violet-600/20 border-violet-400/40 text-white'
                            : 'bg-white/4 border-white/8 text-slate-300 hover:bg-white/8'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium">{meta.label}</div>
                          <div className="text-xs text-slate-400 truncate">{meta.hint}</div>
                        </div>
                        <span className="text-xs text-cyan-300 shrink-0 whitespace-nowrap">
                          {meta.native}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <h3 className="text-xs font-medium text-slate-400 mb-2.5">
                  Voice Delivery Style
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(VOICE_STYLE_LABELS) as VoiceStyle[]).map((style) => {
                    const selected = voiceStyle === style;
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => onVoiceStyleChange(style)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors ${
                          selected
                            ? 'bg-cyan-500/15 border-cyan-400/40 text-white'
                            : 'bg-white/4 border-white/8 text-slate-300 hover:bg-white/8'
                        }`}
                      >
                        {VOICE_STYLE_LABELS[style]}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <h3 className="text-xs font-medium text-slate-400 mb-2.5">
                  Female Voice Persona
                </h3>
                <div className="space-y-2">
                  {voices.map((v) => {
                    const selected = voiceName === v.id;
                    return (
                      <div
                        key={v.id}
                        className={`rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors ${
                          selected
                            ? 'bg-violet-600/20 border-violet-400/40'
                            : 'bg-white/4 border-white/8'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onVoiceNameChange(v.id)}
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="text-sm font-medium text-white truncate">
                            {v.displayName}
                          </div>
                          <div className="text-xs text-slate-400 truncate mt-0.5">
                            {v.description}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTestVoice(v.id)}
                          disabled={testingVoiceId !== null}
                          aria-label={`Preview ${v.displayName} voice`}
                          className="min-w-[40px] min-h-[40px] rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center text-cyan-300 shrink-0 disabled:opacity-50"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="pt-2 border-t border-white/8 space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-slate-300">Voice Output Volume</span>
                    <span className="font-mono tabular-nums text-cyan-300">{volume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={volume}
                    onChange={(e) => onVolumeChange(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm text-white font-medium">Spoken Captions</div>
                    <div className="text-xs text-slate-400">
                      Show subtle live Odia, English, and Hindi subtitles beneath the orb
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={subtitlesEnabled}
                    onClick={() => onToggleSubtitles(!subtitlesEnabled)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      subtitlesEnabled
                        ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {subtitlesEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'permissions' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white/4 border border-white/8 p-4 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-white">Microphone</div>
                    <div className="text-xs text-slate-400">
                      Status: {permissions.microphone === 'granted' ? 'Allowed' : permissions.microphone === 'denied' ? 'Blocked in browser' : 'Not requested yet'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onRequestMicrophone}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white whitespace-nowrap shrink-0"
                  >
                    {permissions.microphone === 'granted' ? 'Verified' : 'Allow'}
                  </button>
                </div>

                <div className="pt-3 border-t border-white/8 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-white">Wake-Word Standby</div>
                    <div className="text-xs text-slate-400">
                      Listens locally for “Aaiyra” or “Hey Aaiyra” without streaming standby audio
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={permissions.backgroundWakeWord}
                    onClick={() => onToggleWakeWord(!permissions.backgroundWakeWord)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 ${
                      permissions.backgroundWakeWord
                        ? 'bg-violet-600/25 border-violet-400/40 text-violet-100'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {permissions.backgroundWakeWord ? 'Active' : 'Off'}
                  </button>
                </div>

                <div className="pt-3 border-t border-white/8 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-white">Contacts Directory</div>
                    <div className="text-xs text-slate-400">
                      Required for voice calling and WhatsApp message drafts
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={permissions.contactsEnabled}
                    onClick={() => onToggleContactsPermission(!permissions.contactsEnabled)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 ${
                      permissions.contactsEnabled
                        ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {permissions.contactsEnabled ? 'Allowed' : 'Disabled'}
                  </button>
                </div>

                <div className="pt-3 border-t border-white/8 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-white">Notifications</div>
                    <div className="text-xs text-slate-400">
                      Status: {permissions.notifications === 'granted' ? 'Allowed' : permissions.notifications === 'denied' ? 'Blocked' : 'Not enabled'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onRequestNotifications}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white whitespace-nowrap shrink-0"
                  >
                    {permissions.notifications === 'granted' ? 'Allowed' : 'Enable'}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReopenOnboarding();
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition-colors"
              >
                Review Permission Onboarding
              </button>
            </div>
          )}

          {activeTab === 'contacts' && (
            <div className="space-y-5">
              <form
                onSubmit={handleCreateContact}
                className="rounded-2xl bg-white/4 border border-white/8 p-4 space-y-3"
              >
                <div className="text-xs font-medium text-slate-300">Add Contact for Voice Calls & WhatsApp</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Name (e.g. Maa)"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    placeholder="Relation (optional)"
                    value={newRelation}
                    onChange={(e) => setNewRelation(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-slate-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    required
                    placeholder="Phone (+91...)"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-slate-500 font-mono"
                  />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-slate-500"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-xs font-medium text-white inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save Contact
                </button>
              </form>

              <div className="divide-y divide-white/8">
                {contacts.map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white truncate">
                        {c.name}
                        {c.relation ? (
                          <span className="text-xs font-normal text-slate-400"> · {c.relation}</span>
                        ) : null}
                      </div>
                      <div className="text-xs text-slate-400 font-mono tabular-nums truncate">
                        {c.phone}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteContact(c.id)}
                      aria-label={`Remove ${c.name}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-white/5 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'alarms' && (
            <div className="space-y-6">
              <section>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-3">
                  <AlarmClock className="w-4 h-4 text-cyan-300" />
                  <span>Scheduled Alarms</span>
                </div>
                {alarms.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No alarms yet. Ask Aaiyra by voice to set an alarm anytime.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {alarms.map((alarm) => (
                      <div
                        key={alarm.id}
                        className="rounded-xl bg-white/4 border border-white/8 p-3 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-base font-semibold text-cyan-200 font-mono tabular-nums">
                            {alarm.time}
                          </div>
                          <div className="text-xs text-slate-400">{alarm.label}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteAlarm(alarm.id)}
                          aria-label={`Delete alarm ${alarm.time}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-white/5"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="pt-4 border-t border-white/8">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-3">
                  <Calendar className="w-4 h-4 text-violet-300" />
                  <span>Calendar Events</span>
                </div>
                {events.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No calendar events yet. Ask Aaiyra to schedule a meeting or reminder.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-xl bg-white/4 border border-white/8 p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{ev.title}</div>
                          <div className="text-xs text-cyan-300">{ev.dateTime}</div>
                          {ev.notes && (
                            <div className="text-xs text-slate-400 mt-0.5 truncate">{ev.notes}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteEvent(ev.id)}
                          aria-label={`Delete event ${ev.title}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-white/5 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
