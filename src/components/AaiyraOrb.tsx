import { useEffect, useRef } from 'react';
import type { EmotionState, OrbState } from '../types/aaiyra';

interface AaiyraOrbProps {
  orbState: OrbState;
  emotion: EmotionState;
  getAudioLevels: () => { inputLevel: number; outputLevel: number; bands: number[] };
  onToggleSession: () => void;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface Palette {
  primary: Rgb;
  secondary: Rgb;
  accent: Rgb;
}

const EMOTION_PALETTES: Record<EmotionState, Palette> = {
  calm: {
    primary: { r: 124, g: 58, b: 237 }, // Neon Violet
    secondary: { r: 59, g: 130, b: 246 }, // Electric Blue
    accent: { r: 34, g: 211, b: 238 }, // Cyan
  },
  happy: {
    primary: { r: 168, g: 85, b: 247 },
    secondary: { r: 56, g: 189, b: 248 },
    accent: { r: 245, g: 158, b: 11 },
  },
  excited: {
    primary: { r: 192, g: 38, b: 211 },
    secondary: { r: 56, g: 189, b: 248 },
    accent: { r: 251, g: 191, b: 36 },
  },
  affectionate: {
    primary: { r: 236, g: 72, b: 153 },
    secondary: { r: 168, g: 85, b: 247 },
    accent: { r: 129, g: 140, b: 248 },
  },
  humorous: {
    primary: { r: 217, g: 70, b: 239 },
    secondary: { r: 6, g: 182, b: 212 },
    accent: { r: 139, g: 92, b: 246 },
  },
  sarcastic: {
    primary: { r: 168, g: 85, b: 247 },
    secondary: { r: 232, g: 121, b: 249 },
    accent: { r: 34, g: 211, b: 238 },
  },
  encouraging: {
    primary: { r: 139, g: 92, b: 246 },
    secondary: { r: 56, g: 189, b: 248 },
    accent: { r: 52, g: 211, b: 153 },
  },
  sad: {
    primary: { r: 79, g: 70, b: 229 },
    secondary: { r: 37, g: 99, b: 235 },
    accent: { r: 45, g: 212, b: 191 },
  },
  lonely: {
    primary: { r: 99, g: 102, b: 241 },
    secondary: { r: 147, g: 51, b: 234 },
    accent: { r: 56, g: 189, b: 248 },
  },
  disappointed: {
    primary: { r: 99, g: 102, b: 241 },
    secondary: { r: 59, g: 130, b: 246 },
    accent: { r: 94, g: 234, b: 212 },
  },
  angry: {
    primary: { r: 14, g: 165, b: 233 },
    secondary: { r: 99, g: 102, b: 241 },
    accent: { r: 52, g: 211, b: 153 },
  },
  frustrated: {
    primary: { r: 56, g: 189, b: 248 },
    secondary: { r: 99, g: 102, b: 241 },
    accent: { r: 45, g: 212, b: 191 },
  },
  fearful: {
    primary: { r: 79, g: 70, b: 229 },
    secondary: { r: 45, g: 212, b: 191 },
    accent: { r: 129, g: 140, b: 248 },
  },
  anxious: {
    primary: { r: 59, g: 130, b: 246 },
    secondary: { r: 45, g: 212, b: 191 },
    accent: { r: 139, g: 92, b: 246 },
  },
  confused: {
    primary: { r: 99, g: 102, b: 241 },
    secondary: { r: 34, g: 211, b: 238 },
    accent: { r: 192, g: 132, b: 252 },
  },
};

interface Particle {
  angle: number;
  radiusFactor: number;
  speed: number;
  size: number;
  phase: number;
  layer: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(curr: Rgb, target: Rgb, t: number): Rgb {
  return {
    r: lerp(curr.r, target.r, t),
    g: lerp(curr.g, target.g, t),
    b: lerp(curr.b, target.b, t),
  };
}

function rgba(c: Rgb, a: number): string {
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${a})`;
}

export function AaiyraOrb({
  orbState,
  emotion,
  getAudioLevels,
  onToggleSession,
}: AaiyraOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(orbState);
  const emotionRef = useRef(emotion);
  const getAudioRef = useRef(getAudioLevels);

  stateRef.current = orbState;
  emotionRef.current = emotion;
  getAudioRef.current = getAudioLevels;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Seed deterministic orbiting particles
    const particles: Particle[] = Array.from({ length: 52 }, (_, i) => ({
      angle: (i / 52) * Math.PI * 2 + (i % 5) * 0.23,
      radiusFactor: 1.08 + ((i * 19) % 100) / 145,
      speed: (i % 2 === 0 ? 1 : -1) * (0.12 + ((i * 7) % 10) * 0.025),
      size: 1.1 + ((i * 13) % 10) * 0.18,
      phase: i * 0.71,
      layer: i % 3,
    }));

    let currentPalette: Palette = {
      primary: { ...EMOTION_PALETTES.calm.primary },
      secondary: { ...EMOTION_PALETTES.calm.secondary },
      accent: { ...EMOTION_PALETTES.calm.accent },
    };

    let smoothedEnergy = 0;
    let smoothedBands = new Array<number>(16).fill(0);
    let animFrame = 0;
    let time = 0;
    let lastTs = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (!prefersReducedMotion) {
        time += dt;
      }

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const cx = width / 2;
      const cy = height / 2;
      const baseRadius = Math.min(width, height) * 0.24;

      const state = stateRef.current;
      const targetPalette =
        state === 'error'
          ? {
              primary: { r: 244, g: 63, b: 94 },
              secondary: { r: 168, g: 85, b: 247 },
              accent: { r: 251, g: 146, b: 60 },
            }
          : state === 'listening'
            ? {
                primary: { r: 56, g: 189, b: 248 },
                secondary: { r: 124, g: 58, b: 237 },
                accent: { r: 34, g: 211, b: 238 },
              }
            : EMOTION_PALETTES[emotionRef.current] ?? EMOTION_PALETTES.calm;

      currentPalette = {
        primary: lerpRgb(currentPalette.primary, targetPalette.primary, 0.045),
        secondary: lerpRgb(currentPalette.secondary, targetPalette.secondary, 0.045),
        accent: lerpRgb(currentPalette.accent, targetPalette.accent, 0.045),
      };

      const { inputLevel, outputLevel, bands } = getAudioRef.current();
      const targetEnergy =
        state === 'speaking'
          ? Math.max(0.24, outputLevel)
          : state === 'listening'
            ? Math.max(0.14, inputLevel)
            : state === 'thinking' || state === 'connecting'
              ? 0.28
              : state === 'standby'
                ? 0.08
                : 0.04;

      smoothedEnergy = lerp(smoothedEnergy, targetEnergy, 0.14);
      for (let i = 0; i < 16; i++) {
        smoothedBands[i] = lerp(smoothedBands[i], bands[i] ?? 0, 0.2);
      }

      ctx.clearRect(0, 0, width, height);

      // Slow breath factor
      const breathSpeed =
        state === 'thinking' || state === 'connecting'
          ? 2.8
          : state === 'speaking'
            ? 2.2
            : state === 'listening'
              ? 1.7
              : 0.9;
      const breath = Math.sin(time * breathSpeed) * 0.5 + 0.5;
      const dynamicRadius =
        baseRadius *
        (1 + breath * 0.045 + smoothedEnergy * (state === 'speaking' ? 0.19 : 0.13));

      // 1. Deep holographic outer bloom
      const outerGlow = ctx.createRadialGradient(
        cx,
        cy,
        dynamicRadius * 0.2,
        cx,
        cy,
        dynamicRadius * 2.35
      );
      outerGlow.addColorStop(0, rgba(currentPalette.accent, 0.24 + smoothedEnergy * 0.18));
      outerGlow.addColorStop(0.38, rgba(currentPalette.primary, 0.18 + smoothedEnergy * 0.14));
      outerGlow.addColorStop(0.7, rgba(currentPalette.secondary, 0.07));
      outerGlow.addColorStop(1, 'rgba(5, 5, 10, 0)');
      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, dynamicRadius * 2.35, 0, Math.PI * 2);
      ctx.fill();

      // 2. Standby / Listening subtle sonar ripples
      if (state === 'listening' || state === 'standby' || state === 'speaking') {
        const ringCount = state === 'speaking' ? 3 : 2;
        for (let r = 0; r < ringCount; r++) {
          const cycle = ((time * (state === 'standby' ? 0.25 : 0.55) + r / ringCount) % 1);
          const ringRadius = dynamicRadius * (1.06 + cycle * 0.85);
          const alpha = (1 - cycle) * (state === 'standby' ? 0.16 : 0.26 + smoothedEnergy * 0.22);
          ctx.strokeStyle = rgba(
            r % 2 === 0 ? currentPalette.accent : currentPalette.primary,
            alpha
          );
          ctx.lineWidth = state === 'speaking' ? 1.6 : 1.1;
          ctx.beginPath();
          ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 3. Orbiting luminous particles
      for (const p of particles) {
        const speedMult =
          state === 'thinking' || state === 'connecting'
            ? 2.4
            : state === 'speaking'
              ? 1.5 + smoothedEnergy * 1.4
              : 0.7;
        const a = p.angle + time * p.speed * speedMult;
        const radialOsc =
          Math.sin(time * 1.4 + p.phase) * 8 + smoothedEnergy * (p.layer === 0 ? 22 : 12);
        const r = dynamicRadius * p.radiusFactor + radialOsc;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r * (0.94 + Math.sin(time * 0.4 + p.phase) * 0.06);

        const color =
          p.layer === 0
            ? currentPalette.accent
            : p.layer === 1
              ? currentPalette.primary
              : currentPalette.secondary;
        const alpha = 0.25 + (Math.sin(time * 2 + p.phase) * 0.5 + 0.5) * 0.55;

        ctx.fillStyle = rgba(color, alpha);
        ctx.beginPath();
        ctx.arc(px, py, p.size * (1 + smoothedEnergy * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Layered volumetric plasma wave membranes
      const layers = [
        { color: currentPalette.secondary, alpha: 0.34, scale: 1.07, speed: 0.9, lobes: 4 },
        { color: currentPalette.primary, alpha: 0.48, scale: 1.01, speed: -1.15, lobes: 5 },
        { color: currentPalette.accent, alpha: 0.42, scale: 0.94, speed: 1.45, lobes: 3 },
      ];

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let l = 0; l < layers.length; l++) {
        const layer = layers[l];
        const steps = 96;
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * Math.PI * 2;
          const bandIdx = Math.floor((i / steps) * 16) % 16;
          const bandAmp = smoothedBands[bandIdx] ?? 0;

          const waveA = Math.sin(theta * layer.lobes + time * layer.speed + l * 1.3);
          const waveB = Math.cos(theta * (layer.lobes + 2) - time * layer.speed * 1.3);
          const wobble =
            (waveA * 0.55 + waveB * 0.45) *
            (state === 'idle' ? 4.5 : 8 + smoothedEnergy * 24 + bandAmp * 18);

          const r = dynamicRadius * layer.scale + wobble;
          const x = cx + Math.cos(theta) * r;
          const y = cy + Math.sin(theta) * r;

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();

        const grad = ctx.createRadialGradient(
          cx - dynamicRadius * 0.25,
          cy - dynamicRadius * 0.25,
          dynamicRadius * 0.08,
          cx,
          cy,
          dynamicRadius * 1.25
        );
        grad.addColorStop(0, rgba({ r: 245, g: 248, b: 255 }, layer.alpha * 0.8));
        grad.addColorStop(0.45, rgba(layer.color, layer.alpha));
        grad.addColorStop(1, rgba(layer.color, 0.04));

        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = rgba(layer.color, 0.35 + smoothedEnergy * 0.35);
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // 5. Inner holographic core & specular glass highlight
      const coreGrad = ctx.createRadialGradient(
        cx - dynamicRadius * 0.22,
        cy - dynamicRadius * 0.24,
        dynamicRadius * 0.05,
        cx,
        cy,
        dynamicRadius * 0.88
      );
      coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      coreGrad.addColorStop(0.24, rgba(currentPalette.accent, 0.72));
      coreGrad.addColorStop(0.62, rgba(currentPalette.primary, 0.48));
      coreGrad.addColorStop(1, 'rgba(10, 10, 26, 0.1)');

      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, dynamicRadius * 0.82, 0, Math.PI * 2);
      ctx.fill();

      // 6. Focused thinking orbital arcs
      if (state === 'thinking' || state === 'connecting') {
        for (let k = 0; k < 2; k++) {
          const arcAngle = time * (k === 0 ? 2.6 : -2.1) + k * Math.PI;
          ctx.strokeStyle = rgba(
            k === 0 ? currentPalette.accent : currentPalette.primary,
            0.78
          );
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, dynamicRadius * (1.18 + k * 0.1), arcAngle, arcAngle + Math.PI * 0.68);
          ctx.stroke();
        }
      }

      ctx.restore();

      animFrame = window.requestAnimationFrame(draw);
    };

    animFrame = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(animFrame);
      ro.disconnect();
    };
  }, []);

  const ariaLabel =
    orbState === 'idle' || orbState === 'standby' || orbState === 'error'
      ? 'Start live voice conversation with Aaiyra'
      : 'End live voice conversation with Aaiyra';

  return (
    <div className="relative flex items-center justify-center w-full max-w-[460px] aspect-square select-none">
      <canvas
        ref={canvasRef}
        className="w-full h-full pointer-events-none"
        aria-hidden="true"
      />
      <button
        type="button"
        onClick={onToggleSession}
        aria-label={ariaLabel}
        className="absolute w-[56%] h-[56%] rounded-full bg-transparent transition-transform duration-200 active:scale-95 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-4 focus-visible:ring-offset-[#05050a]"
      />
    </div>
  );
}
