// 실제 CC0 경쾌한 MP3 BGM + Web Audio 웃긴 효과음 엔진
window.SoundFX = (() => {
  let ctx = null;
  let muted = false;
  let bgm = null;
  let feverMode = false;

  const ensureCtx = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };

  const ensureBGM = () => {
    if (!bgm) {
      bgm = new Audio('assets/audio/bgm_main.mp3');
      bgm.loop = true;
      bgm.volume = 0.42;
    }
    return bgm;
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

  const startBGM = () => {
    ensureCtx();
    const b = ensureBGM();
    b.muted = muted;
    b.playbackRate = feverMode ? 1.15 : 1.0;
    b.play().catch(() => {});
  };

  const stopBGM = () => {
    if (bgm) bgm.pause();
  };

  const setFever = (isFever) => {
    feverMode = isFever;
    if (bgm) bgm.playbackRate = isFever ? 1.15 : 1.0;
  };

  return {
    toggleMute: () => {
      muted = !muted;
      if (bgm) bgm.muted = muted;
      return muted;
    },
    isMuted: () => muted,
    startBGM,
    stopBGM,
    setFever,
    playBoing: () => tone(260, 0.16, 'sine', 0.16, 540),
    playPop: () => tone(520, 0.09, 'sine', 0.12, 920),
    playQuack: () => {
      tone(420, 0.08, 'sawtooth', 0.09, 310);
      setTimeout(() => tone(450, 0.09, 'sawtooth', 0.09, 290), 70);
    },
    playBoom: () => tone(180, 0.22, 'square', 0.11, 55),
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
