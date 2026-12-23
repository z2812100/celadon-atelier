// Zero-Dependency Web Audio API Procedural Soundscape for Celadon Atelier
window.CA = window.CA || {};

CA.Audio = (() => {
  let ctx = null;
  let muted = false;
  let wheelOsc = null;
  let wheelGain = null;
  let clayNoiseGain = null;
  let clayFilter = null;
  let kilnGain = null;
  let kilnFilter = null;

  // Chinese Pentatonic Scale (宫商角徵羽: C5, D5, E5, G5, A5, C6, D6, E6)
  const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      setupContinuousNodes();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function createNoiseBuffer(audioCtx, seconds = 2) {
    const len = audioCtx.sampleRate * seconds;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish noise
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.06) * 0.45;
    }
    return buf;
  }

  function setupContinuousNodes() {
    if (!ctx) return;
    const noiseBuf = createNoiseBuffer(ctx, 2);

    // Subtle potter's wheel motor / wood hum
    wheelOsc = ctx.createOscillator();
    wheelOsc.type = 'triangle';
    wheelOsc.frequency.value = 68;
    const wheelLP = ctx.createBiquadFilter();
    wheelLP.type = 'lowpass';
    wheelLP.frequency.value = 180;
    wheelGain = ctx.createGain();
    wheelGain.gain.value = 0.0;
    wheelOsc.connect(wheelLP);
    wheelLP.connect(wheelGain);
    wheelGain.connect(ctx.destination);
    wheelOsc.start();

    // Wet clay friction noise while hands touch clay
    const claySrc = ctx.createBufferSource();
    claySrc.buffer = noiseBuf;
    claySrc.loop = true;
    clayFilter = ctx.createBiquadFilter();
    clayFilter.type = 'bandpass';
    clayFilter.frequency.value = 460;
    clayFilter.Q.value = 1.6;
    clayNoiseGain = ctx.createGain();
    clayNoiseGain.gain.value = 0.0;
    claySrc.connect(clayFilter);
    clayFilter.connect(clayNoiseGain);
    clayNoiseGain.connect(ctx.destination);
    claySrc.start();

    // Kiln fire hearth roar
    const kilnSrc = ctx.createBufferSource();
    kilnSrc.buffer = noiseBuf;
    kilnSrc.loop = true;
    kilnFilter = ctx.createBiquadFilter();
    kilnFilter.type = 'lowpass';
    kilnFilter.frequency.value = 180;
    kilnGain = ctx.createGain();
    kilnGain.gain.value = 0.0;
    kilnSrc.connect(kilnFilter);
    kilnFilter.connect(kilnGain);
    kilnGain.connect(ctx.destination);
    kilnSrc.start();
  }

  function setMuted(flag) {
    muted = flag;
    if (muted && ctx) {
      const t = ctx.currentTime;
      if (wheelGain) wheelGain.gain.setTargetAtTime(0, t, 0.05);
      if (clayNoiseGain) clayNoiseGain.gain.setTargetAtTime(0, t, 0.05);
      if (kilnGain) kilnGain.gain.setTargetAtTime(0, t, 0.05);
    }
  }

  function isMuted() {
    return muted;
  }

  function updateWheel(rpm, sculptPressure) {
    if (!ctx || muted || !wheelGain) return;
    const t = ctx.currentTime;
    const normRpm = Math.min(1, rpm / 120);
    wheelOsc.frequency.setTargetAtTime(48 + normRpm * 52, t, 0.08);
    wheelGain.gain.setTargetAtTime(normRpm > 0.02 ? 0.014 * normRpm : 0.0, t, 0.1);

    const p = Math.min(1, sculptPressure);
    clayFilter.frequency.setTargetAtTime(360 + p * 540, t, 0.05);
    clayNoiseGain.gain.setTargetAtTime(p * 0.095, t, 0.04);
  }

  function updateKiln(heatLevel) {
    if (!ctx || muted || !kilnGain) return;
    const t = ctx.currentTime;
    kilnFilter.frequency.setTargetAtTime(140 + heatLevel * 440, t, 0.12);
    kilnGain.gain.setTargetAtTime(heatLevel * 0.18, t, 0.12);
  }

  // Delicate Chinese pentatonic porcelain chime
  function playChime(noteIndex = 0, vol = 0.09) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const freq = PENTA[((noteIndex % PENTA.length) + PENTA.length) % PENTA.length];
    const osc = c.createOscillator();
    const osc2 = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 2.003, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);

    const g2 = c.createGain();
    g2.gain.value = 0.18;

    osc.connect(gain);
    osc2.connect(g2);
    g2.connect(gain);
    gain.connect(c.destination);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + 1.0);
    osc2.stop(t + 1.0);
  }

  // Soft brush stroke whisper
  function playBrushTick(vNorm = 0.5) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320 + vNorm * 340, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.018, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  // Crisp glassy porcelain cooling crackle ping ("开片清脆声"!)
  function playCracklePing() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const base = 2400 + Math.random() * 2400;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.94, t + 0.14);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.055, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  // Physically-inspired modal porcelain tap resonance ("敲瓷听声，声如磐玉")
  function playPorcelainTap(fundamentalHz = 560) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;

    // Authentic ceramic vessel modal overtone ratios
    const modes = [
      { ratio: 1.0, amp: 0.15, decay: 2.1 },
      { ratio: 2.68, amp: 0.065, decay: 1.25 },
      { ratio: 4.86, amp: 0.028, decay: 0.65 },
      { ratio: 7.22, amp: 0.012, decay: 0.32 },
    ];

    // Subtle glassy fingertip knock transient
    const knock = c.createOscillator();
    const knockGain = c.createGain();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(fundamentalHz * 3.8, t);
    knock.frequency.exponentialRampToValueAtTime(fundamentalHz * 1.4, t + 0.025);
    knockGain.gain.setValueAtTime(0.09, t);
    knockGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
    knock.connect(knockGain);
    knockGain.connect(c.destination);
    knock.start(t);
    knock.stop(t + 0.04);

    for (const m of modes) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamentalHz * m.ratio, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(m.amp, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + m.decay);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + m.decay + 0.05);
    }
  }

  function playWaterSplash() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = createNoiseBuffer(c, 0.45);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(650, t);
    bp.frequency.exponentialRampToValueAtTime(1900, t + 0.16);
    bp.frequency.exponentialRampToValueAtTime(820, t + 0.36);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    src.connect(bp); bp.connect(g); g.connect(c.destination);
    src.start(t); src.stop(t + 0.4);
  }

  function playCollapseThud() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.28);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    osc.connect(g); g.connect(c.destination);
    osc.start(t); osc.stop(t + 0.35);
  }

  function playSealChord() {
    [0, 2, 3, 5].forEach((n, idx) => {
      setTimeout(() => playChime(n, 0.075), idx * 95);
    });
  }

  // v3.0 Interactive Kiln Bellows Air Whoosh & Flame Swell
  function playBellowsPuff() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = createNoiseBuffer(c, 0.35);
    const lp = c.createBiquadFilter();
    lp.type = 'bandpass';
    lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(220, t);
    lp.frequency.exponentialRampToValueAtTime(720, t + 0.14);
    lp.frequency.exponentialRampToValueAtTime(260, t + 0.32);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    src.connect(lp); lp.connect(g); g.connect(c.destination);
    src.start(t); src.stop(t + 0.35);
  }

  // v3.0 Sharp Dry Ceramic Kiln Crack Snap
  function playCrackSnap() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1680, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.09);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(g); g.connect(c.destination);
    osc.start(t); osc.stop(t + 0.12);
    setTimeout(playCracklePing, 65);
  }

  // v3.0 24K Gold Kintsugi Repair Cascading Harmonic Shimmer
  function playKintsugiShimmer() {
    const c = ensure();
    if (!c) return;
    [0, 1, 2, 3, 4, 5, 6, 7].forEach((n, idx) => {
      setTimeout(() => playChime(n, 0.065), idx * 240);
    });
  }

  return {
    ensure,
    setMuted,
    isMuted,
    updateWheel,
    updateKiln,
    playChime,
    playBrushTick,
    playCracklePing,
    playPorcelainTap,
    playWaterSplash,
    playCollapseThud,
    playSealChord,
    playBellowsPuff,
    playCrackSnap,
    playKintsugiShimmer,
  };
})();
