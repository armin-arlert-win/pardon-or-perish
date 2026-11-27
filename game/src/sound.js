// PARDON OR PERISH — sound: tiny WebAudio synth, no audio files.
// Every effect is a few oscillator notes, so the game ships no assets
// and stays silent until the player first presses a key or clicks
// (browsers block audio before a user gesture).

export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    jump() {
      tone(420, 0.14, 'square', 0.10, 0, 760);
    },
    flap() {
      tone(560, 0.10, 'square', 0.08, 0, 900);
    },
    pickup() {
      tone(880, 0.09, 'sine', 0.12);
      tone(1320, 0.12, 'sine', 0.10, 0.07);
    },
    dash() {
      tone(300, 0.22, 'sawtooth', 0.09, 0, 1200);
    },
    shield() {
      tone(660, 0.10, 'triangle', 0.12);
      tone(990, 0.14, 'triangle', 0.10, 0.08);
    },
    hit() {
      tone(180, 0.22, 'sawtooth', 0.16, 0, 70);
    },
    spotted() {
      tone(220, 0.12, 'square', 0.12);
      tone(220, 0.12, 'square', 0.12, 0.14);
    },
    caught() {
      tone(392, 0.22, 'sawtooth', 0.14);
      tone(311, 0.22, 'sawtooth', 0.14, 0.20);
      tone(233, 0.42, 'sawtooth', 0.16, 0.40);
    },
    escaped() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.13, i * 0.13));
    },
    stage() {
      tone(784, 0.12, 'triangle', 0.11);
      tone(1047, 0.18, 'triangle', 0.11, 0.10);
    },
  };
}
