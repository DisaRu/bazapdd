const PddSound = (() => {
  let ctx = null;
  let enabled = true;

  function getCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, type, duration, delay = 0, gainVal = 0.14) {
    const ac = getCtx();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    setEnabled(val) { enabled = Boolean(val); },
    isEnabled() { return enabled; },
    click() { tone(520, "sine", 0.045, 0, 0.06); },
    correct() {
      tone(523.25, "triangle", 0.14, 0, 0.15);
      tone(659.25, "triangle", 0.22, 0.09, 0.16);
    },
    wrong() {
      tone(190, "sawtooth", 0.18, 0, 0.12);
      tone(145, "sawtooth", 0.24, 0.11, 0.12);
    },
    reset() {
      tone(392, "triangle", 0.12, 0, 0.13);
      tone(311.13, "triangle", 0.14, 0.09, 0.13);
      tone(233.08, "triangle", 0.24, 0.18, 0.14);
    },
    win() {
      tone(523.25, "triangle", 0.16, 0, 0.15);
      tone(659.25, "triangle", 0.16, 0.11, 0.15);
      tone(783.99, "triangle", 0.32, 0.22, 0.18);
    }
  };
})();
