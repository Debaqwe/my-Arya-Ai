import { useState } from 'react';
import { Bell, Check, Mic, Radio, ShieldCheck, Users, Volume2 } from 'lucide-react';
import type { PermissionSettings } from '../types/aaiyra';

interface OnboardingViewProps {
  permissions: PermissionSettings;
  voiceName: string;
  onRequestMicrophone: () => Promise<boolean>;
  onRequestNotifications: () => Promise<void>;
  onToggleContacts: (enabled: boolean) => void;
  onToggleWakeWord: (enabled: boolean) => void;
  onComplete: (startImmediately: boolean) => void;
}

export function OnboardingView({
  permissions,
  voiceName,
  onRequestMicrophone,
  onRequestNotifications,
  onToggleContacts,
  onToggleWakeWord,
  onComplete,
}: OnboardingViewProps) {
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [micLoading, setMicLoading] = useState(false);

  const playOdiaGreeting = async () => {
    if (isPlayingPreview) return;
    setIsPlayingPreview(true);
    setPreviewError(null);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: 'ବାବୁ, microphone permission ଟା on କର। ତାହେଲେ ସିନା ମୁଁ ତୁମ ସହ କଥା ହେଇପାରିବି!',
          voiceName,
          languageMode: 'odia_english',
          voiceStyle: 'playful_teasing',
          rectifyOdia: true,
        }),
      });
      const data = (await res.json()) as { audioWavBase64?: string; error?: string };
      if (!res.ok || !data.audioWavBase64) {
        throw new Error(data.error || 'Unable to play voice preview right now.');
      }
      const audio = new Audio(`data:audio/wav;base64,${data.audioWavBase64}`);
      audio.onended = () => setIsPlayingPreview(false);
      audio.onerror = () => setIsPlayingPreview(false);
      await audio.play();
    } catch (err) {
      setIsPlayingPreview(false);
      setPreviewError(err instanceof Error ? err.message : 'Voice preview unavailable.');
    }
  };

  const handleMicRequest = async () => {
    setMicLoading(true);
    await onRequestMicrophone();
    setMicLoading(false);
  };

  return (
    <div className="relative z-20 w-full max-w-2xl mx-auto px-4 py-6 sm:py-10 flex flex-col justify-center min-h-[calc(100vh-80px)]">
      <div className="rounded-3xl bg-[#0b0e1d]/85 backdrop-blur-2xl border border-white/10 p-6 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <p className="text-xs text-cyan-300 tracking-wide">
              ଓଡ଼ିଆ · English · हिन्दी · Personal Voice Companion
            </p>
            <h1
              className="text-2xl sm:text-3xl font-semibold text-white mt-1.5 tracking-tight"
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            >
              Meet Aaiyra AI
            </h1>
          </div>

          <button
            type="button"
            onClick={playOdiaGreeting}
            disabled={isPlayingPreview}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-xs font-medium text-cyan-200 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Volume2 className="w-4 h-4" />
            {isPlayingPreview ? 'Playing Voice…' : 'Hear Aaiyra'}
          </button>
        </div>

        <div className="mt-5">
          <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
            “ବାବୁ, microphone permission ଟା on କର। ତାହେଲେ ସିନା ମୁଁ ତୁମ ସହ କଥା ହେଇପାରିବି!”
          </p>
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
            Aaiyra speaks authentic Odia, Odia-English, English, and Hindi in real time with AI-rectified Odia pronunciation.
          </p>
          {previewError && (
            <p className="text-xs text-rose-300 mt-2">{previewError}</p>
          )}
        </div>

        <div className="mt-6 divide-y divide-white/8">
          {/* Microphone */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-400/20 flex items-center justify-center text-violet-300 shrink-0">
                <Mic className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-medium text-white">Microphone Access</h2>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Required for real-time voice conversation and instant speech interruption.
                </p>
                {permissions.microphone === 'denied' && (
                  <p className="text-xs text-amber-300 mt-1">
                    Blocked by browser settings. Click the lock icon in your address bar to allow microphone access.
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleMicRequest}
              disabled={micLoading || permissions.microphone === 'granted'}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 ${
                permissions.microphone === 'granted'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                  : 'bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white'
              }`}
            >
              {permissions.microphone === 'granted' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Allowed
                </>
              ) : micLoading ? (
                'Requesting…'
              ) : (
                'Allow Mic'
              )}
            </button>
          </div>

          {/* Contacts */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/20 flex items-center justify-center text-blue-300 shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-medium text-white">Contacts & Quick Calls</h2>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Lets Aaiyra find contacts like Maa or friends to prepare calls and WhatsApp drafts — always with your confirmation.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={permissions.contactsEnabled}
              onClick={() => onToggleContacts(!permissions.contactsEnabled)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                permissions.contactsEnabled
                  ? 'bg-cyan-500/15 text-cyan-200 border-cyan-400/30'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              {permissions.contactsEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          {/* Notifications */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/20 flex items-center justify-center text-cyan-300 shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-medium text-white">Alarms & Reminders</h2>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Allows timely alerts when you ask Aaiyra to set alarms or schedule events.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onRequestNotifications}
              disabled={permissions.notifications === 'granted'}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                permissions.notifications === 'granted'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                  : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/10'
              }`}
            >
              {permissions.notifications === 'granted'
                ? 'Allowed'
                : permissions.notifications === 'denied'
                  ? 'Blocked'
                  : 'Enable Alerts'}
            </button>
          </div>

          {/* Local Wake Word Standby */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/20 flex items-center justify-center text-fuchsia-300 shrink-0">
                <Radio className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-medium text-white">Wake-Word Standby (“Hey Aaiyra”)</h2>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Listens locally for “Aaiyra” or “Hey Aaiyra” with a visible indicator. Standby audio is never streamed to Gemini until woken.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={permissions.backgroundWakeWord}
              onClick={() => onToggleWakeWord(!permissions.backgroundWakeWord)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                permissions.backgroundWakeWord
                  ? 'bg-violet-500/20 text-violet-200 border-violet-400/35'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              {permissions.backgroundWakeWord ? 'Standby On' : 'Manual Only'}
            </button>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Private by design · Stop listening anytime with one tap</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onComplete(false)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-300 transition-colors whitespace-nowrap"
            >
              Open Orb
            </button>
            <button
              type="button"
              onClick={() => onComplete(true)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 text-xs font-semibold text-white shadow-lg shadow-violet-900/30 transition-all whitespace-nowrap"
            >
              Start Talking with Aaiyra
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
