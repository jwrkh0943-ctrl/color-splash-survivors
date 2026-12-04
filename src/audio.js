// v23: 실제 악기로 렌더링한 BGM 파일 재생 엔진 (마림바·뮤직박스·플럭·패드·드럼 8곡)
//  - 이전 버전의 Web Audio 실시간 신스 루프(비프/전자음)는 폐기.
//  - 로비/스테이지별 곡 + 보스전 전용 곡을 크로스페이드로 전환한다.
//  - 효과음(SFX)은 Web Audio로 즉시 합성해 지연 없이 재생한다.
window.SoundFX = (() => {
  const MUTE_KEY = 'color_splash_mute';
  let muted = (() => {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; }
  })();

  // ---------------- BGM (파일 재생) ----------------
  const BGM_SRC = {
    main: 'assets/audio/bgm23_main.mp3',
    meadow: 'assets/audio/bgm23_meadow.mp3',
    beach: 'assets/audio/bgm23_beach.mp3',
    candy: 'assets/audio/bgm23_candy.mp3',
    cosmos: 'assets/audio/bgm23_cosmos.mp3',
    snow: 'assets/audio/bgm23_snow.mp3',
    castle: 'assets/audio/bgm23_castle.mp3',
    boss: 'assets/audio/bgm23_boss.mp3',
  };
  const BGM_VOL = 0.55;

  const players = {};
  let trackId = 'main';        // 현재 흐르는 곡
  let wantedId = 'main';       // 보스/피버 상태를 반영한 목표 곡
  let bossMode = false;
  let feverMode = false;
  let playing = false;
  let fadeTimer = null;
  let volumeBoost = 1;
  let stageTrack = 'main';

  const getPlayer = (id) => {
    if (!BGM_SRC[id]) return null;
    if (!players[id]) {
      const a = new Audio();
      a.src = BGM_SRC[id];
      a.loop = true;
      a.preload = 'auto';
      a.volume = 0;
      a.muted = muted;
      a.addEventListener('error', () => { a.dataset.failed = '1'; });
      players[id] = a;
    }
    return players[id];
  };

  const fadeTo = (from, to, ms = 420) => {
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
    const t0 = performance.now();
    const fromVol = from ? from.volume : 0;
    if (from && from !== to) {
      // 재생 중이던 곡 정지 예약
    }
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      if (to) to.volume = Math.min(1, targetVolume() * k);
      if (from && from !== to) from.volume = Math.max(0, fromVol * (1 - k));
      if (k >= 1) {
        clearInterval(fadeTimer);
        fadeTimer = null;
        if (from && from !== to) {
          try { from.pause(); } catch (e) { /* ignore */ }
          from.currentTime = 0;
        }
      }
    }, 40);
  };

  const targetVolume = () => Math.min(1, BGM_VOL * (feverMode ? 1.18 : 1) * volumeBoost);

  const startPlay = (id) => {
    const p = getPlayer(id);
    if (!p || p.dataset.failed === '1') return false;
    p.muted = muted;
    const pr = p.play();
    if (pr && pr.catch) pr.catch(() => { /* 자동재생 차단 → 다음 터치에서 재시도 */ });
    return true;
  };

  // 목표 곡 계산: 보스전 > 스테이지 곡
  const desiredTrack = () => (bossMode ? 'boss' : (stageTrack || 'main'));

  const syncTrack = () => {
    wantedId = desiredTrack();
    if (wantedId === trackId && playing) {
      const p = players[trackId];
      if (p) p.volume = targetVolume();
      return;
    }
    if (!playing) {
      trackId = wantedId;
      return;
    }
    const from = players[trackId];
    const to = getPlayer(wantedId);
    if (!to) return;
    if (to.dataset.failed === '1') return;
    to.volume = 0;
    to.currentTime = 0;
    startPlay(wantedId);
    fadeTo(from, to, 420);
    trackId = wantedId;
  };

  const playTrack = (id = 'main') => {
    stageTrack = BGM_SRC[id] ? id : 'main';
    if (bossMode) {
      // 보스전 중이면 스테이지 곡만 기억하고 보스 곡 유지
      syncTrack();
      return;
    }
    if (!playing) {
      playing = true;
      trackId = stageTrack;
      const p = getPlayer(trackId);
      if (p) {
        p.volume = 0;
        startPlay(trackId);
        fadeTo(null, p, 500);
      }
      return;
    }
    syncTrack();
  };

  const stopMusic = () => {
    playing = false;
    Object.values(players).forEach((p) => {
      try { p.pause(); p.currentTime = 0; } catch (e) { /* ignore */ }
    });
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
  };

  // ---------------- SFX (Web Audio) ----------------
  let ctx = null;
  let master = null;
  const ensureCtx = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.9;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 4;
        comp.attack.value = 0.004;
        comp.release.value = 0.15;
        master.connect(comp);
        comp.connect(ctx.destination);
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };

  const tone = (freq, dur, type = 'triangle', vol = 0.14, slideTo = null, delay = 0) => {
    if (muted) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  };

  const bell = (freq, dur = 0.3, vol = 0.12, delay = 0) => {
    if (muted) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0006, now + dur);
    g.connect(master);
    [1, 2.76, 5.4].forEach((m, i) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * m;
      const og = c.createGain();
      og.gain.value = i === 0 ? 1 : i === 1 ? 0.35 : 0.16;
      o.connect(og);
      og.connect(g);
      o.start(now);
      o.stop(now + dur + 0.02);
    });
  };

  return {
    toggleMute: () => {
      muted = !muted;
      try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
      Object.values(players).forEach((p) => { p.muted = muted; });
      return muted;
    },
    isMuted: () => muted,
    playTrack,
    startBGM: () => playTrack(stageTrack),
    stopBGM: () => stopMusic(),
    setFever: (on) => {
      feverMode = !!on;
      if (playing && players[trackId]) {
        const p = players[trackId];
        p.volume = targetVolume();
      }
    },
    setBoss: (on) => {
      bossMode = !!on;
      syncTrack();
    },
    currentTrack: () => trackId,
    debugState: () => ({
      playing,
      track: trackId,
      wanted: neededTrackId(),
      boss: bossMode,
      fever: feverMode,
      muted,
      stageTrack,
    }),
    // ---- 효과음 ----
    playBoing: () => tone(260, 0.16, 'sine', 0.16, 540),
    playPop: () => tone(520, 0.09, 'sine', 0.12, 920),
    playQuack: () => {
      tone(420, 0.08, 'sawtooth', 0.09, 310);
      tone(450, 0.09, 'sawtooth', 0.09, 290, 0.07);
    },
    playBoom: () => {
      tone(180, 0.22, 'square', 0.11, 55);
      tone(90, 0.3, 'sine', 0.12, 40, 0.01);
    },
    playGem: () => bell(1320, 0.14, 0.07),
    // v23: 젬 연쇄 — 많이 먹을수록 반음씩 올라가는 반짝이는 소리
    playGemChain: (n = 0) => {
      const step = Math.min(14, Math.floor((n || 0) / 2));
      bell(1046 * Math.pow(2, step / 12), 0.12, 0.055);
      if (n >= 4) bell(1568 * Math.pow(2, step / 12), 0.1, 0.04, 0.02);
    },
    // v23: 콤보 — 콤보가 쌓일수록 타격음이 계단식으로 올라간다
    playCombo: (step = 0) => {
      const f = 660 * Math.pow(2, Math.min(15, step) / 12);
      bell(f, 0.1, 0.075);
      tone(f * 0.5, 0.06, 'triangle', 0.05);
    },
    playPickup: () => {
      [660, 880, 1180].forEach((f, i) => bell(f, 0.14, 0.08, i * 0.05));
    },
    playBoost: () => {
      [440, 660, 880, 1320].forEach((f, i) => tone(f, 0.14, 'square', 0.06, null, i * 0.045));
    },
    playLevelUp: () => {
      [523, 659, 784, 1046].forEach((f, i) => bell(f, 0.26, 0.1, i * 0.07));
    },
    playEvolve: () => {
      [587, 740, 880, 1175, 1480].forEach((f, i) => bell(f, 0.34, 0.1, i * 0.065));
    },
    playBossWarn: () => {
      [330, 220, 330, 220].forEach((f, i) => tone(f, 0.18, 'sawtooth', 0.11, null, i * 0.16));
    },
    playFever: () => {
      [523, 659, 784, 1046, 1318].forEach((f, i) => bell(f, 0.3, 0.1, i * 0.055));
    },
    playHit: () => {
      tone(160, 0.12, 'sawtooth', 0.11, 80);
      tone(600, 0.05, 'square', 0.05, 300);
    },
  };

  function neededTrackId() {
    return bossMode ? 'boss' : stageTrack;
  }
})();
