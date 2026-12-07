interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const WAKE_PATTERNS = [
  /\bhey\s*a+i*y*r+a+\b/i,
  /\ba+i+y*r+a+\b/i,
  /\ba+y+r+a+\b/i,
  /\bi+r+a+\b/i,
  /\bhey\s*ira\b/i,
  /ଆଇରା/,
  /ଆୟରା/,
  /आइरा/,
  /आयरा/,
];

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export class LocalWakeWordService {
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;
  private restartTimer: number | null = null;
  private onWake: (heardPhrase: string) => void;
  private onStatus: (status: 'inactive' | 'listening' | 'unsupported' | 'blocked') => void;

  constructor(
    onWake: (heardPhrase: string) => void,
    onStatus: (status: 'inactive' | 'listening' | 'unsupported' | 'blocked') => void
  ) {
    this.onWake = onWake;
    this.onStatus = onStatus;
  }

  public static isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  public start(): boolean {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.onStatus('unsupported');
      return false;
    }

    if (this.active) return true;
    this.active = true;
    this.spawnRecognizer(Ctor);
    return true;
  }

  private spawnRecognizer(Ctor: SpeechRecognitionCtor): void {
    if (!this.active) return;

    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-IN';

      rec.onresult = (event) => {
        if (!this.active) return;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i]?.[0]?.transcript?.trim() ?? '';
          if (!transcript) continue;
          if (WAKE_PATTERNS.some((pattern) => pattern.test(transcript))) {
            this.stop();
            this.onWake(transcript);
            return;
          }
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          this.active = false;
          this.onStatus('blocked');
          return;
        }
      };

      rec.onend = () => {
        if (!this.active) return;
        this.restartTimer = window.setTimeout(() => {
          if (this.active) {
            this.spawnRecognizer(Ctor);
          }
        }, 450);
      };

      this.recognition = rec;
      rec.start();
      this.onStatus('listening');
    } catch {
      this.active = false;
      this.onStatus('inactive');
    }
  }

  public stop(): void {
    this.active = false;
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.stop();
      } catch {
        // ignore stop errors
      }
      this.recognition = null;
    }
    this.onStatus('inactive');
  }
}
