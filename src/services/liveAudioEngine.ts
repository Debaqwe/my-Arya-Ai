import type {
  ClientDeviceTelemetry,
  ContactItem,
  DeviceActionCard,
  EmotionState,
  LanguageMode,
  VoiceStyle,
} from '../types/aaiyra';

export interface LiveSessionCallbacks {
  onStatusChange: (status: 'connecting' | 'connected' | 'disconnected') => void;
  onSpeakingChange: (isSpeaking: boolean) => void;
  onUserSpeechChange: (isUserSpeaking: boolean) => void;
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onTurnComplete: () => void;
  onInterrupted: () => void;
  onToolRunning: (names: string[]) => void;
  onActionCard: (card: DeviceActionCard) => void;
  onEmotionUpdate: (emotion: EmotionState, voiceStyle: VoiceStyle, cueNote?: string) => void;
  onVolumeUpdate: (level: number) => void;
  onOpenSettings: (section: string) => void;
  onError: (message: string) => void;
}

export interface LiveSessionStartOptions {
  languageMode: LanguageMode;
  voiceStyle: VoiceStyle;
  voiceName: string;
  odiaRectifierEnabled: boolean;
  contacts: ContactItem[];
  contactsEnabled: boolean;
  telemetry: ClientDeviceTelemetry;
  initialGreetingPrompt?: string;
}

function downsampleTo16k(input: Float32Array, sourceRate: number): Float32Array {
  if (sourceRate === 16000) return input;
  const ratio = sourceRate / 16000;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const result = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const srcIndex = i * ratio;
    const low = Math.floor(srcIndex);
    const high = Math.min(low + 1, input.length - 1);
    const frac = srcIndex - low;
    result[i] = input[low] * (1 - frac) + input[high] * frac;
  }
  return result;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const pcm16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export class LiveAudioEngine {
  private ws: WebSocket | null = null;
  private micStream: MediaStream | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private inputAnalyser: AnalyserNode | null = null;
  private outputAnalyser: AnalyserNode | null = null;
  private outputGain: GainNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private isMuted = false;
  private isSpeaking = false;
  private isUserSpeaking = false;
  private volume = 0.85;
  private vadSilenceFrames = 0;
  private inputFreqData = new Uint8Array(64);
  private outputFreqData = new Uint8Array(64);
  private callbacks: LiveSessionCallbacks;
  private greetingToSend: string | null = null;
  private isStopping = false;

  constructor(callbacks: LiveSessionCallbacks) {
    this.callbacks = callbacks;
  }

  public async start(options: LiveSessionStartOptions): Promise<void> {
    this.isStopping = false;
    this.greetingToSend = options.initialGreetingPrompt ?? null;
    this.volume = Math.max(0, Math.min(1, options.telemetry.volume / 100));
    this.callbacks.onStatusChange('connecting');

    try {
      // 1. Capture microphone
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });

      // 2. Initialize 16kHz input and 24kHz output audio contexts
      this.inputCtx = new AudioContext({ sampleRate: 16000 });
      this.outputCtx = new AudioContext({ sampleRate: 24000 });

      if (this.inputCtx.state === 'suspended') await this.inputCtx.resume();
      if (this.outputCtx.state === 'suspended') await this.outputCtx.resume();

      this.inputAnalyser = this.inputCtx.createAnalyser();
      this.inputAnalyser.fftSize = 128;
      this.inputAnalyser.smoothingTimeConstant = 0.72;
      this.inputFreqData = new Uint8Array(this.inputAnalyser.frequencyBinCount);

      this.outputAnalyser = this.outputCtx.createAnalyser();
      this.outputAnalyser.fftSize = 128;
      this.outputAnalyser.smoothingTimeConstant = 0.72;
      this.outputFreqData = new Uint8Array(this.outputAnalyser.frequencyBinCount);

      this.outputGain = this.outputCtx.createGain();
      this.outputGain.gain.value = this.volume;
      this.outputGain.connect(this.outputAnalyser);
      this.outputAnalyser.connect(this.outputCtx.destination);

      // 3. Open WebSocket to server-side Gemini Live bridge
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/live`;
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        if (!this.ws || this.isStopping) return;
        this.ws.send(
          JSON.stringify({
            type: 'start',
            languageMode: options.languageMode,
            voiceStyle: options.voiceStyle,
            voiceName: options.voiceName,
            odiaRectifierEnabled: options.odiaRectifierEnabled,
            contacts: options.contacts,
            contactsEnabled: options.contactsEnabled,
            telemetry: options.telemetry,
          })
        );
      };

      this.ws.onmessage = (event) => {
        this.handleServerMessage(event.data);
      };

      this.ws.onerror = () => {
        if (!this.isStopping) {
          this.callbacks.onError('Lost connection to Aaiyra voice server.');
        }
      };

      this.ws.onclose = () => {
        if (!this.isStopping) {
          this.cleanupMedia();
          this.callbacks.onStatusChange('disconnected');
        }
      };
    } catch (err) {
      this.cleanupMedia();
      this.callbacks.onStatusChange('disconnected');
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Please allow microphone access to talk with Aaiyra.'
          : err instanceof Error
            ? err.message
            : 'Unable to access microphone.';
      this.callbacks.onError(message);
    }
  }

  private startMicrophoneStreaming(): void {
    if (!this.inputCtx || !this.micStream || !this.inputAnalyser) return;
    if (this.processorNode) return;

    const source = this.inputCtx.createMediaStreamSource(this.micStream);
    this.processorNode = this.inputCtx.createScriptProcessor(2048, 1, 1);

    // Silent sink prevents microphone audio feedback out of speakers
    const silentGain = this.inputCtx.createGain();
    silentGain.gain.value = 0;

    source.connect(this.inputAnalyser);
    this.inputAnalyser.connect(this.processorNode);
    this.processorNode.connect(silentGain);
    silentGain.connect(this.inputCtx.destination);

    const actualRate = this.inputCtx.sampleRate;

    this.processorNode.onaudioprocess = (e) => {
      if (this.isMuted || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;

      const raw = e.inputBuffer.getChannelData(0);

      // Lightweight energy VAD for responsive visual feedback
      let sumSq = 0;
      for (let i = 0; i < raw.length; i++) {
        sumSq += raw[i] * raw[i];
      }
      const rms = Math.sqrt(sumSq / raw.length);
      if (rms > 0.018) {
        this.vadSilenceFrames = 0;
        if (!this.isUserSpeaking) {
          this.isUserSpeaking = true;
          this.callbacks.onUserSpeechChange(true);
        }
      } else {
        this.vadSilenceFrames += 1;
        if (this.isUserSpeaking && this.vadSilenceFrames > 7) {
          this.isUserSpeaking = false;
          this.callbacks.onUserSpeechChange(false);
        }
      }

      const pcm16k = downsampleTo16k(raw, actualRate);
      const base64 = float32ToPcm16Base64(pcm16k);
      this.ws.send(JSON.stringify({ type: 'audio', data: base64 }));
    };
  }

  private handleServerMessage(rawData: string): void {
    try {
      const msg = JSON.parse(rawData) as Record<string, unknown>;

      switch (msg.type) {
        case 'session_ready': {
          this.callbacks.onStatusChange('connected');
          this.startMicrophoneStreaming();
          if (this.greetingToSend && this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'prompt_greeting', text: this.greetingToSend }));
            this.greetingToSend = null;
          }
          break;
        }

        case 'audio': {
          if (typeof msg.data === 'string') {
            this.schedulePcm24kChunk(msg.data);
          }
          break;
        }

        case 'interrupted': {
          this.interruptPlayback();
          this.callbacks.onInterrupted();
          break;
        }

        case 'input_transcript': {
          if (typeof msg.text === 'string') {
            this.callbacks.onInputTranscript(msg.text);
          }
          break;
        }

        case 'output_transcript': {
          if (typeof msg.text === 'string') {
            this.callbacks.onOutputTranscript(msg.text);
          }
          break;
        }

        case 'output_transcript_rectified': {
          if (typeof msg.text === 'string') {
            this.callbacks.onOutputTranscript(` ${msg.text}`);
          }
          break;
        }

        case 'turn_complete': {
          this.callbacks.onTurnComplete();
          break;
        }

        case 'tool_running': {
          if (Array.isArray(msg.names)) {
            this.callbacks.onToolRunning(msg.names.map(String));
          }
          break;
        }

        case 'action_card': {
          if (msg.card && typeof msg.card === 'object') {
            this.callbacks.onActionCard(msg.card as DeviceActionCard);
          }
          break;
        }

        case 'emotion_update': {
          if (typeof msg.emotion === 'string' && typeof msg.voiceStyle === 'string') {
            this.callbacks.onEmotionUpdate(
              msg.emotion as EmotionState,
              msg.voiceStyle as VoiceStyle,
              typeof msg.cueNote === 'string' ? msg.cueNote : undefined
            );
          }
          break;
        }

        case 'volume_update': {
          if (typeof msg.level === 'number') {
            this.setVolume(msg.level);
            this.callbacks.onVolumeUpdate(msg.level);
          }
          break;
        }

        case 'open_settings': {
          if (typeof msg.section === 'string') {
            this.callbacks.onOpenSettings(msg.section);
          }
          break;
        }

        case 'error': {
          const message = typeof msg.message === 'string' ? msg.message : 'Live voice session error.';
          this.callbacks.onError(message);
          break;
        }

        case 'session_closed': {
          this.stop();
          break;
        }
      }
    } catch {
      // Ignore malformed JSON frames
    }
  }

  private schedulePcm24kChunk(base64: string): void {
    if (!this.outputCtx || !this.outputGain) return;
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume();
    }

    const float32 = base64Pcm16ToFloat32(base64);
    if (float32.length === 0) return;

    const buffer = this.outputCtx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const source = this.outputCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.outputGain);

    const now = this.outputCtx.currentTime;
    const startAt = Math.max(now + 0.015, this.nextStartTime);
    this.nextStartTime = startAt + buffer.duration;

    this.activeSources.add(source);
    if (!this.isSpeaking) {
      this.isSpeaking = true;
      this.callbacks.onSpeakingChange(true);
    }

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && this.isSpeaking) {
        this.isSpeaking = false;
        this.callbacks.onSpeakingChange(false);
      }
    };

    source.start(startAt);
  }

  public interruptPlayback(notifyServer = false): void {
    for (const source of this.activeSources) {
      try {
        source.onended = null;
        source.stop();
        source.disconnect();
      } catch {
        // already stopped
      }
    }
    this.activeSources.clear();
    this.nextStartTime = 0;
    if (this.isSpeaking) {
      this.isSpeaking = false;
      this.callbacks.onSpeakingChange(false);
    }
    if (notifyServer && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'manual_interrupt' }));
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted && this.isUserSpeaking) {
      this.isUserSpeaking = false;
      this.callbacks.onUserSpeechChange(false);
    }
  }

  public setVolume(percent: number): void {
    this.volume = Math.max(0, Math.min(1, percent / 100));
    if (this.outputGain && this.outputCtx) {
      this.outputGain.gain.setTargetAtTime(this.volume, this.outputCtx.currentTime, 0.03);
    }
  }

  public updateContext(payload: {
    languageMode?: LanguageMode;
    voiceStyle?: VoiceStyle;
    voiceName?: string;
    odiaRectifierEnabled?: boolean;
    contacts?: ContactItem[];
    contactsEnabled?: boolean;
    telemetry?: ClientDeviceTelemetry;
  }): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'update_context', ...payload }));
    }
  }

  public getAudioLevels(): { inputLevel: number; outputLevel: number; bands: number[] } {
    let inputLevel = 0;
    let outputLevel = 0;
    const bands = new Array<number>(16).fill(0);

    if (this.inputAnalyser && !this.isMuted) {
      this.inputAnalyser.getByteFrequencyData(this.inputFreqData);
      let sum = 0;
      for (let i = 0; i < this.inputFreqData.length; i++) {
        sum += this.inputFreqData[i];
      }
      inputLevel = Math.min(1, sum / (this.inputFreqData.length * 140));
    }

    if (this.outputAnalyser && this.isSpeaking) {
      this.outputAnalyser.getByteFrequencyData(this.outputFreqData);
      let sum = 0;
      for (let i = 0; i < this.outputFreqData.length; i++) {
        sum += this.outputFreqData[i];
      }
      outputLevel = Math.min(1, sum / (this.outputFreqData.length * 120));
    }

    const activeData = this.isSpeaking ? this.outputFreqData : this.inputFreqData;
    if (activeData.length >= 16) {
      const step = Math.max(1, Math.floor(activeData.length / 16));
      for (let b = 0; b < 16; b++) {
        bands[b] = Math.min(1, activeData[b * step] / 210);
      }
    }

    return { inputLevel, outputLevel, bands };
  }

  private cleanupMedia(): void {
    this.interruptPlayback();

    if (this.processorNode) {
      try {
        this.processorNode.disconnect();
        this.processorNode.onaudioprocess = null;
      } catch {
        // ignore
      }
      this.processorNode = null;
    }

    if (this.micStream) {
      for (const track of this.micStream.getTracks()) {
        track.stop();
      }
      this.micStream = null;
    }

    if (this.inputCtx) {
      void this.inputCtx.close().catch(() => {});
      this.inputCtx = null;
    }

    if (this.outputCtx) {
      void this.outputCtx.close().catch(() => {});
      this.outputCtx = null;
    }

    this.inputAnalyser = null;
    this.outputAnalyser = null;
    this.outputGain = null;
    this.isUserSpeaking = false;
  }

  public stop(): void {
    this.isStopping = true;
    this.cleanupMedia();
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.callbacks.onStatusChange('disconnected');
  }
}

export function playAcousticCue(kind: 'wake' | 'connect' | 'alarm'): void {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const notes =
      kind === 'wake'
        ? [523.25, 659.25, 783.99]
        : kind === 'connect'
          ? [440, 587.33]
          : [783.99, 987.77, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.085 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.26);
    });

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Audio playback blocked or unavailable
  }
}
