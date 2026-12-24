let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType,
  gainAmount: number,
  endFreq?: number,
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(gainAmount, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export function playSelectSound(enabled: boolean) {
  if (!enabled) return;
  playTone(520, 0.055, "sine", 0.08, 660);
}

export function playMoveSound(enabled: boolean) {
  if (!enabled) return;
  playTone(210, 0.09, "triangle", 0.2, 110);
}

export function playCaptureSound(enabled: boolean) {
  if (!enabled) return;
  playTone(320, 0.13, "sawtooth", 0.16, 95);
  setTimeout(() => playTone(160, 0.09, "triangle", 0.15, 75), 35);
}

export function playCastleSound(enabled: boolean) {
  if (!enabled) return;
  playTone(200, 0.08, "triangle", 0.16, 120);
  setTimeout(() => playTone(250, 0.09, "triangle", 0.16, 140), 90);
}

export function playCheckSound(enabled: boolean) {
  if (!enabled) return;
  playTone(587.33, 0.14, "sine", 0.16);
  setTimeout(() => playTone(880, 0.22, "triangle", 0.14), 70);
}

export function playGameOverSound(enabled: boolean) {
  if (!enabled) return;
  playTone(440, 0.18, "triangle", 0.16);
  setTimeout(() => playTone(554.37, 0.18, "triangle", 0.16), 120);
  setTimeout(() => playTone(659.25, 0.36, "triangle", 0.18), 240);
}
