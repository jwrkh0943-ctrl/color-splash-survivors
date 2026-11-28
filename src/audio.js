// Web Audio API 카툰 신스 BGM & 웃긴 효과음 엔진 (100% 자체 생성)
window.SoundFX = (() => {
  let ctx = null;
  let muted = false;
  let bgmTimer = null;
  let step = 0;
  let feverMode = false;

  const ensureCtx = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };

  const tone = (freq, dur, type = 'triangle', vol = 0.14, slideTo = null) => {
    if (muted) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur);
  };

  // 경쾌한 132 BPM 카툰 어드벤처 멜로디
  const melody = [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33,
                  523.25, 659.25, 783.99, 1046.5, 987.77, 880, 783.99, 659.25];
  const bass = [130.81, 130.81, 196.0, 196.0, 174.61, 174.61, 196.0, 196.0,
                130.81, 130.81, 164.81, 164.81, 174.61, 196.0, 130.81, 196.0];

  const startBGM = () => {
    stopBGM();
    ensureCtx();
    const interval = feverMode ? 155 : 220;
    bgmTimer = setInterval(() => {
      if (muted) return;
      const idx = step % melody.length;
      const mult = feverMode ? 1.122 : 1.0; // 피버 시 키 업!
      tone(melody[idx] * mult, 0.14, 'triangle', 0.055);
      if (step % 2 === 0) tone(bass[idx] * mult, 0.18, 'sine', 0.07);
      step++;
    }, interval);
  };

  const stopBGM = () => {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  };

  const setFever = (isFever) => {
    if (feverMode === isFever) return;
    feverMode = isFever;
    if (bgmTimer) startBGM();
  };

  return {
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    isMuted: () => muted,
    startBGM,
    stopBGM,
    setFever,
    playBoing: () => tone(260, 0.16, 'sine', 0.16, 540), // 뿅망치 "뿅!"
    playPop: () => tone(520, 0.09, 'sine', 0.12, 920),   // 비눗방울 "퐁!"
    playQuack: () => {
      tone(420, 0.08, 'sawtooth', 0.09, 310);
      setTimeout(() => tone(450, 0.09, 'sawtooth', 0.09, 290), 70);
    },
    playBoom: () => tone(180, 0.22, 'square', 0.11, 55), // 팝콘 펑!
    playGem: () => tone(880, 0.08, 'triangle', 0.09, 1320),
    playLevelUp: () => {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.13), i * 75));
    },
    playFever: () => {
      [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sine', 0.15), i * 60));
    },
    playHit: () => tone(160, 0.12, 'sawtooth', 0.12, 80),
  };
})();
