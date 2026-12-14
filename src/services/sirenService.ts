let audioCtx: AudioContext | null = null;
let osc: OscillatorNode | null = null;
let gainNode: GainNode | null = null;
let sweepTimer: number | null = null;

export function isSirenActive(): boolean {
  return osc !== null;
}

export function startEmergencySiren(): boolean {
  if (osc) return true;
  if (typeof window === 'undefined') return false;

  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioContextClass) return false;

  try {
    audioCtx = new AudioContextClass();
    osc = audioCtx.createOscillator();
    gainNode = audioCtx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(720, audioCtx.currentTime);
    gainNode.gain.setValueAtTime(0.22, audioCtx.currentTime);

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();

    let high = false;
    sweepTimer = window.setInterval(() => {
      if (!audioCtx || !osc) return;
      high = !high;
      osc.frequency.setTargetAtTime(
        high ? 1120 : 680,
        audioCtx.currentTime,
        0.06,
      );
    }, 320);

    return true;
  } catch {
    stopEmergencySiren();
    return false;
  }
}

export function stopEmergencySiren(): void {
  if (sweepTimer !== null) {
    window.clearInterval(sweepTimer);
    sweepTimer = null;
  }
  if (osc) {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      // Ignore already-stopped oscillator
    }
    osc = null;
  }
  if (gainNode) {
    try {
      gainNode.disconnect();
    } catch {
      // Ignore
    }
    gainNode = null;
  }
  if (audioCtx) {
    try {
      void audioCtx.close();
    } catch {
      // Ignore
    }
    audioCtx = null;
  }
}
