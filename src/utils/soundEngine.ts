import { SoundProfile } from '../types/rental';

let sharedAudioCtx: AudioContext | null = null;
let alarmLoopTimer: number | null = null;
let alarmStopTimeout: number | null = null;
let singleAlarmTimeout: number | null = null;
const activeAlarmOscillators = new Set<OscillatorNode>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

function playRichVoice(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  options: {
    type?: OscillatorType;
    harmonicType?: OscillatorType;
    harmonicRatio?: number;
    harmonicLevel?: number;
    cutoffHz?: number;
    gainScale?: number;
    trackAsAlarm?: boolean;
  } = {}
): void {
  const {
    type = 'triangle',
    harmonicType = 'sine',
    harmonicRatio = 2,
    harmonicLevel = 0.35,
    cutoffHz = 4200,
    gainScale = 0.38,
    trackAsAlarm = false,
  } = options;

  const startTime = ctx.currentTime + startOffset;
  const oscMain = ctx.createOscillator();
  const oscHarm = ctx.createOscillator();
  const harmGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  oscMain.type = type;
  oscMain.frequency.setValueAtTime(freq, startTime);

  oscHarm.type = harmonicType;
  oscHarm.frequency.setValueAtTime(freq * harmonicRatio, startTime);
  harmGain.gain.setValueAtTime(harmonicLevel, startTime);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoffHz, startTime);
  filter.Q.setValueAtTime(1.2, startTime);

  const safeVol = Math.max(0.01, Math.min(1, volume));
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.exponentialRampToValueAtTime(safeVol * gainScale, startTime + 0.015);
  env.gain.exponentialRampToValueAtTime(safeVol * gainScale * 0.6, startTime + Math.max(0.03, duration * 0.45));
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  oscMain.connect(filter);
  oscHarm.connect(harmGain);
  harmGain.connect(filter);
  filter.connect(env);
  env.connect(ctx.destination);

  if (trackAsAlarm) {
    activeAlarmOscillators.add(oscMain);
    activeAlarmOscillators.add(oscHarm);
    oscMain.onended = () => {
      activeAlarmOscillators.delete(oscMain);
      activeAlarmOscillators.delete(oscHarm);
      try {
        oscMain.disconnect();
        oscHarm.disconnect();
        harmGain.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // ignore
      }
    };
  }

  oscMain.start(startTime);
  oscHarm.start(startTime);
  oscMain.stop(startTime + duration + 0.04);
  oscHarm.stop(startTime + duration + 0.04);
}

/**
 * Tono melódico cálido (acorde de marimba + arpa) cada vez que se agenda un pedido.
 */
export function playBookingChime(volume = 0.85): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  // Acorde Cmaj9 ascendente + eco cálido
  const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
  notes.forEach((freq, idx) => {
    playRichVoice(ctx, freq, idx * 0.075, 0.55, volume, {
      type: 'triangle',
      harmonicType: 'sine',
      harmonicRatio: 2,
      harmonicLevel: 0.3,
      cutoffHz: 3800,
      gainScale: 0.32,
    });
  });
  // Nota grave de apoyo
  playRichVoice(ctx, 261.63, 0, 0.75, volume, {
    type: 'sine',
    harmonicRatio: 1.5,
    harmonicLevel: 0.2,
    gainScale: 0.28,
  });
}

/**
 * Tono alegre de confirmación al entregar o recoger equipo.
 */
export function playSuccessTone(volume = 0.85): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  playRichVoice(ctx, 587.33, 0, 0.26, volume, { type: 'triangle', harmonicRatio: 2, gainScale: 0.32 });
  playRichVoice(ctx, 783.99, 0.09, 0.28, volume, { type: 'triangle', harmonicRatio: 2, gainScale: 0.32 });
  playRichVoice(ctx, 1174.66, 0.18, 0.5, volume, { type: 'sine', harmonicRatio: 2, gainScale: 0.35 });
}

export function getCycleDurationMs(profile: SoundProfile): number {
  if (profile === 'phone_alarm') return 3300;
  if (profile === 'party_marimba') return 2900;
  if (profile === 'celebration_bell') return 2800;
  return 2600;
}

/**
 * Reproduce un ciclo del tono de alarma seleccionado.
 * - 'phone_alarm': Alarma clásica de teléfono con cuerpo armónico (bip-bip-bip-bip).
 * - 'party_marimba': Acordes rítmicos de marimba cálida estilo app moderna.
 * - 'celebration_bell': Campanas armónicas de evento con resonancia suave.
 * - 'dispatch_alert': Fanfarria energética para alertar en bodega / dispositivos conectados.
 */
export function playAlarmAlert(
  volume = 0.85,
  profile: SoundProfile = 'phone_alarm',
  onEnded?: () => void
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (singleAlarmTimeout !== null && typeof window !== 'undefined') {
    window.clearTimeout(singleAlarmTimeout);
    singleAlarmTimeout = null;
  }

  if (profile === 'phone_alarm') {
    for (let group = 0; group < 3; group++) {
      const groupOffset = group * 1.04;
      for (let pulse = 0; pulse < 4; pulse++) {
        const t = groupOffset + pulse * 0.135;
        playRichVoice(ctx, 1046.5, t, 0.09, volume, {
          type: 'square',
          harmonicType: 'sine',
          harmonicRatio: 2,
          harmonicLevel: 0.45,
          cutoffHz: 3400,
          gainScale: 0.26,
          trackAsAlarm: true,
        });
      }
    }
  } else if (profile === 'party_marimba') {
    const chords = [
      [523.25, 659.25, 783.99],
      [587.33, 739.99, 880.0],
      [659.25, 783.99, 1046.5],
    ];
    chords.forEach((chord, cIdx) => {
      const base = cIdx * 0.85;
      chord.forEach((freq, nIdx) => {
        playRichVoice(ctx, freq, base + nIdx * 0.07, 0.55, volume, {
          type: 'triangle',
          harmonicType: 'sine',
          harmonicRatio: 2,
          harmonicLevel: 0.3,
          cutoffHz: 4200,
          gainScale: 0.28,
          trackAsAlarm: true,
        });
      });
    });
  } else if (profile === 'celebration_bell') {
    const melody = [
      { f: 783.99, t: 0, d: 0.48 },
      { f: 987.77, t: 0.16, d: 0.48 },
      { f: 1174.66, t: 0.32, d: 0.65 },
      { f: 1046.5, t: 1.25, d: 0.48 },
      { f: 1318.51, t: 1.42, d: 0.85 },
    ];
    melody.forEach((m) => {
      playRichVoice(ctx, m.f, m.t, m.d, volume, {
        type: 'sine',
        harmonicType: 'triangle',
        harmonicRatio: 2.5,
        harmonicLevel: 0.22,
        cutoffHz: 4800,
        gainScale: 0.36,
        trackAsAlarm: true,
      });
    });
  } else {
    // 'dispatch_alert': Aviso de nuevo pedido en bodega/dispositivos
    const bursts = [0, 0.8, 1.6];
    bursts.forEach((base) => {
      playRichVoice(ctx, 659.25, base, 0.16, volume, {
        type: 'triangle',
        harmonicRatio: 1.5,
        gainScale: 0.34,
        trackAsAlarm: true,
      });
      playRichVoice(ctx, 880.0, base + 0.14, 0.16, volume, {
        type: 'triangle',
        harmonicRatio: 2,
        gainScale: 0.34,
        trackAsAlarm: true,
      });
      playRichVoice(ctx, 1174.66, base + 0.28, 0.32, volume, {
        type: 'sine',
        harmonicRatio: 2,
        gainScale: 0.38,
        trackAsAlarm: true,
      });
    });
  }

  if (onEnded && typeof window !== 'undefined') {
    singleAlarmTimeout = window.setTimeout(() => {
      singleAlarmTimeout = null;
      onEnded();
    }, getCycleDurationMs(profile));
  }
}

export function startAlarmLoop(
  volume: number,
  profile: SoundProfile,
  durationSeconds = 30,
  onAutoStop?: () => void
): void {
  stopAlarmLoop();
  playAlarmAlert(volume, profile);

  if (typeof window !== 'undefined') {
    const intervalMs = getCycleDurationMs(profile);
    alarmLoopTimer = window.setInterval(() => {
      playAlarmAlert(volume, profile);
    }, intervalMs);

    if (durationSeconds > 0) {
      alarmStopTimeout = window.setTimeout(() => {
        stopAlarmLoop();
        onAutoStop?.();
      }, durationSeconds * 1000);
    }
  }
}

export function stopAlarmLoop(): void {
  if (typeof window !== 'undefined') {
    if (alarmLoopTimer !== null) {
      window.clearInterval(alarmLoopTimer);
      alarmLoopTimer = null;
    }
    if (alarmStopTimeout !== null) {
      window.clearTimeout(alarmStopTimeout);
      alarmStopTimeout = null;
    }
    if (singleAlarmTimeout !== null) {
      window.clearTimeout(singleAlarmTimeout);
      singleAlarmTimeout = null;
    }
  }

  activeAlarmOscillators.forEach((osc) => {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      // ignore
    }
  });
  activeAlarmOscillators.clear();
}
