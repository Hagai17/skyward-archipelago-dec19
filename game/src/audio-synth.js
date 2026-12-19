// All sound is synthesised live with WebAudio — no audio files, no network.
// A puttering radial engine (sawtooth + filtered noise tracking throttle),
// wind rush that grows with airspeed, a two-note chime per ring, a stall
// horn, touchdown thump and a little harbour-bell fanfare on landing.
export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, master = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 62;
    const engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { const white = Math.random() * 2 - 1; last = (last + 0.03 * white) / 1.03; data[i] = last * 3.2; }
    noise.buffer = buffer; noise.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 900;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(master);
    noise.start();
    return true;
  }

  function tone(freq, at, dur, type, vol) {
    if (!ctx) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + at);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
    osc.connect(gain).connect(master);
    osc.start(ctx.currentTime + at); osc.stop(ctx.currentTime + at + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    get muted() { return muted; },
    /** Continuous engine + wind, called every frame while flying. */
    update(plane, flying) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(48 + plane.throttle * 74 + plane.speed * 0.22, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.055 + plane.throttle * 0.075 : 0, t, 0.12);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.16, plane.speed / 620) : 0, t, 0.15);
    },
    ringChime(combo) { if (ensure()) { tone(880 + combo * 60, 0, 0.34, 'sine', 0.22); tone(1318 + combo * 60, 0.09, 0.42, 'sine', 0.18); } },
    perfectChime() { if (ensure()) { tone(1046, 0, 0.3, 'triangle', 0.24); tone(1568, 0.08, 0.4, 'triangle', 0.2); tone(2093, 0.16, 0.55, 'sine', 0.16); } },
    stallHorn() { if (ensure()) tone(196, 0, 0.22, 'square', 0.07); },
    thump() { if (ensure()) tone(58, 0, 0.4, 'sine', 0.4); },
    crash() { if (ensure()) { tone(44, 0, 0.9, 'sawtooth', 0.32); tone(31, 0.05, 1.1, 'sine', 0.4); } },
    fanfare() { if (ensure()) [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.14, 0.6, 'triangle', 0.2)); },
    click() { if (ensure()) tone(660, 0, 0.08, 'sine', 0.12); },
  };
}
