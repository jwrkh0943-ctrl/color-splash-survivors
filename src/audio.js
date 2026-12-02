// 스테이지별 고음질 CC0 BGM + Web Audio 효과음 엔진
window.SoundFX = (() => {
  let ctx = null;
  const MUTE_KEY = 'color_splash_mute';
  let muted = (() => {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; }
  })();
  let bgm = null;
  let currentTrack = null;
  let feverMode = false;

  const TRACKS = {
    main: 'assets/audio/bgm_main.ogg?v=12',
    meadow: 'assets/audio/bgm_meadow.mp3?v=12',
    beach: 'assets/audio/bgm_beach.mp3?v=12',
    candy: 'assets/audio/bgm_candy.mp3?v=12',
    cosmos: 'assets/audio/bgm_cosmos.mp3?v=12',
    snow: 'assets/audio/bgm_snow.ogg?v=12',
    castle: 'assets/audio/bgm_castle.ogg?v=12',
  };

  const ensureCtx = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };

  const playTrack = (trackId = 'main') => {
    ensureCtx();
    const src = TRACKS[trackId] || TRACKS.main;
    if (currentTrack === trackId && bgm) {
      bgm.muted = muted;
      bgm.playbackRate = feverMode ? 1.14 : 1.0;
      if (bgm.paused) bgm.play().catch(() => {});
      return;
    }
    if (bgm) {
      bgm.pause();
      bgm.currentTime = 0;
    }
    currentTrack = trackId;
    bgm = new Audio(src);
    bgm.loop = true;
    bgm.volume = trackId === 'main' ? 0.42 : 0.38;
    bgm.muted = muted;
    bgm.playbackRate = feverMode ? 1.14 : 1.0;
    bgm.play().catch(() => {});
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

  const startBGM = (trackId) => playTrack(trackId || currentTrack || 'main');

  const stopBGM = () => {
    if (bgm) bgm.pause();
  };

  const setFever = (isFever) => {
    feverMode = isFever;
    if (bgm) bgm.playbackRate = isFever ? 1.14 : 1.0;
  };

  return {
    toggleMute: () => {
      muted = !muted;
      try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (bgm) bgm.muted = muted;
      return muted;
    },
    isMuted: () => muted,
    playTrack,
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
    playEvolve: () => {
      [587, 740, 880, 1175, 1480].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.16), i * 65));
    },
    playBossWarn: () => {
      [330, 220, 330, 220].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'sawtooth', 0.13), i * 160));
    },
    playFever: () => {
      [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sine', 0.15), i * 60));
    },
    playHit: () => tone(160, 0.12, 'sawtooth', 0.12, 80),
  };
})();
