let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainVal = 0.08,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export const soundFx = {
  click(enabled: boolean) {
    if (!enabled) return;
    playTone(520, 0.06, 'triangle', 0.04);
  },
  craftSuccess(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.14, 'triangle', 0.06, 0);
    playTone(659.25, 0.18, 'sine', 0.06, 0.06);
  },
  discovery(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.14, 'triangle', 0.07, 0);
    playTone(659.25, 0.14, 'triangle', 0.07, 0.07);
    playTone(783.99, 0.22, 'sine', 0.08, 0.14);
    playTone(1046.5, 0.34, 'sine', 0.07, 0.22);
  },
  fail(enabled: boolean) {
    if (!enabled) return;
    playTone(210, 0.12, 'sawtooth', 0.03, 0);
    playTone(175, 0.16, 'sawtooth', 0.025, 0.07);
  },
  coin(enabled: boolean) {
    if (!enabled) return;
    playTone(987.77, 0.08, 'sine', 0.05, 0);
    playTone(1318.51, 0.18, 'sine', 0.05, 0.05);
  },
  travel(enabled: boolean) {
    if (!enabled) return;
    playTone(392.0, 0.14, 'triangle', 0.05, 0);
    playTone(493.88, 0.16, 'triangle', 0.05, 0.08);
    playTone(587.33, 0.24, 'sine', 0.05, 0.16);
  },
  objectiveComplete(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 0.15, 'triangle', 0.07, 0);
    playTone(554.37, 0.15, 'triangle', 0.07, 0.09);
    playTone(659.25, 0.18, 'triangle', 0.07, 0.18);
    playTone(880, 0.4, 'sine', 0.08, 0.28);
  },
};
