// v26: 오프닝/로비 BGM이 첫 터치에서 반드시 나도록 재생 경로를 다시 짰다.
//  - v24: 실제 악기로 렌더링한 BGM 파일 재생 엔진 + 손맛 위주 효과음(SFX) 전면 보강.
//  - 페이지에 들어오는 즉시 메인 BGM 재생을 시도하고, 브라우저·웹뷰가 자동재생을 막으면
//    같은 곡을 무음(muted) 프리롤로 미리 틀어 두었다가 첫 터치/클릭/키 입력 순간 소리만 올린다.
//  - iOS 사파리·인앱 웹뷰는 pointerdown에서 play()를 거부하는 경우가 있어
//    touchstart·touchend·click·keydown까지 함께 잡고, 거부되면 playing 플래그를 되돌려
//    다음 제스처에서 반드시 다시 시도한다(예전엔 한 번 거부되면 playing=true로 굳어 계속 무음이었다).
//  - 로비/스테이지별 곡 + 보스전 전용 곡은 크로스페이드로 전환한다.
window.SoundFX = (() => {
  const MUTE_KEY = 'color_splash_mute';
  let muted = (() => {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; }
  })();

  // ---------------- BGM (파일 재생) ----------------
  const BGM_SRC = {
    main: 'assets/audio/bgm24_main.mp3',
    meadow: 'assets/audio/bgm24_meadow.mp3',
    beach: 'assets/audio/bgm24_beach.mp3',
    candy: 'assets/audio/bgm24_candy.mp3',
    cosmos: 'assets/audio/bgm24_cosmos.mp3',
    snow: 'assets/audio/bgm24_snow.mp3',
    castle: 'assets/audio/bgm24_castle.mp3',
    boss: 'assets/audio/bgm24_boss.mp3',
  };
  const BGM_VOL = 0.58;

  const players = {};
  let trackId = 'main';        // 현재(또는 마지막으로 시도한) 곡
  let wantedId = 'main';       // 보스/피버 상태를 반영한 목표 곡
  let bossMode = false;
  let feverMode = false;
  let playing = false;         // 재생 시도가 실제로 성공했는지
  let blocked = true;          // 자동재생이 막혀 첫 제스처를 기다리는 중
  let silenced = false;        // 정책 때문에 무음으로만 재생 중 → 첫 제스처에서 소리만 올린다
  let stopped = false;         // stopBGM()으로 의도적으로 멈춘 상태(게임오버 등)
  let fadeTimer = null;
  let volumeBoost = 1;
  let stageTrack = 'main';
  let attemptSeq = 0;

  const getPlayer = (id) => {
    if (!BGM_SRC[id]) return null;
    if (!players[id]) {
      const a = new Audio();
      a.src = BGM_SRC[id];
      a.loop = true;
      a.preload = 'auto';
      a.volume = BGM_VOL;
      a.muted = muted;
      a.setAttribute('playsinline', '');
      try { a.playsInline = true; } catch (e) { /* ignore */ }
      a.addEventListener('error', () => { a.dataset.failed = '1'; });
      // v26: 웹뷰(iOS·안드로이드)에서 미디어가 확실히 로드되도록 DOM에 붙이고 미리 로드를 걸어 둔다.
      try {
        a.style.display = 'none';
        document.body.appendChild(a);
      } catch (e) { /* ignore */ }
      players[id] = a;
    }
    return players[id];
  };

  const targetVolume = () => Math.min(1, BGM_VOL * (feverMode ? 1.16 : 1) * volumeBoost);

  const fadeTo = (from, to, ms = 420) => {
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
    const t0 = performance.now();
    const fromVol = from ? from.volume : 0;
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      if (to) to.volume = Math.min(1, targetVolume() * k);
      if (from && from !== to) from.volume = Math.max(0, fromVol * (1 - k));
      if (k >= 1) {
        clearInterval(fadeTimer);
        fadeTimer = null;
        if (from && from !== to) {
          // 위치를 되돌리면 다시 시킹하며 버퍼가 끊기는 경우가 있어 그대로 둔다
          try { from.pause(); } catch (e) { /* ignore */ }
        }
      }
    }, 40);
  };

  // 재생 시도: 성공하면 playing=true, 거부되면 playing=false로 되돌려 다음 제스처에서 다시 시도한다.
  // silent=true 는 자동재생 정책을 피하기 위한 무음 프리롤(나중에 소리만 올린다).
  const attemptPlay = (id, silent) => {
    const p = getPlayer(id);
    if (!p || p.dataset.failed === '1') return Promise.resolve(false);
    p.muted = silent ? true : muted;
    const seq = ++attemptSeq;
    const settle = (ok) => {
      if (seq !== attemptSeq) return ok;
      playing = ok;
      blocked = !ok;
      if (ok) { silenced = !!silent; stopped = false; }
      if (ok && !prefetchScheduled) {
        prefetchScheduled = true;
        setTimeout(prefetchRest, 3000);
      }
      return ok;
    };
    let pr;
    try { pr = p.play(); } catch (e) { return Promise.resolve(settle(false)); }
    if (!pr || typeof pr.then !== 'function') return Promise.resolve(settle(!p.paused));
    return pr.then(() => settle(true)).catch(() => settle(false));
  };

  const startTrack = (id) => {
    const p = getPlayer(id);
    if (!p) return;
    p.volume = targetVolume();
    attemptPlay(id, false);
  };

  // v26: 첫 재생이 성공한 뒤 나머지 곡을 미리 받아 두어 로비→스테이지→보스 전환이 즉시 이어지게 한다.
  //      (이미 재생 중인 곡은 건드리지 않는다)
  let prefetchScheduled = false;
  const prefetchRest = () => {
    Object.keys(BGM_SRC).forEach((id) => {
      const existing = players[id];
      if (existing && (!existing.paused || existing.networkState === 2)) return;
      const a = getPlayer(id);
      if (!a || a.dataset.failed === '1' || !a.paused) return;
      try { a.preload = 'auto'; a.load(); } catch (e) { /* ignore */ }
    });
  };

  // 목표 곡 계산: 보스전 > 스테이지 곡
  const desiredTrack = () => (bossMode ? 'boss' : (stageTrack || 'main'));

  const syncTrack = () => {
    if (stopped) return;
    wantedId = desiredTrack();
    const cur = players[trackId];
    if (wantedId === trackId) {
      if (cur) {
        cur.volume = targetVolume();
        if (cur.paused) attemptPlay(trackId, false);
      }
      return;
    }
    const from = cur || null;
    const wasPlaying = playing && from && !from.paused;
    const to = getPlayer(wantedId);
    if (!to || to.dataset.failed === '1') return;
    to.volume = wasPlaying ? 0 : targetVolume();
    try { to.currentTime = 0; } catch (e) { /* ignore */ }
    trackId = wantedId;
    attemptPlay(wantedId, false).then((ok) => {
      if (ok && wasPlaying) fadeTo(from, to, 420);
    });
  };

  const playTrack = (id = 'main') => {
    stageTrack = BGM_SRC[id] ? id : 'main';
    stopped = false;
    if (bossMode) {
      // 보스전 중이면 스테이지 곡만 기억하고 보스 곡 유지
      syncTrack();
      return;
    }
    if (!playing) {
      trackId = desiredTrack();
      startTrack(trackId);
      return;
    }
    syncTrack();
  };

  const stopMusic = () => {
    playing = false;
    stopped = true;
    // 위치(재생 시간)는 그대로 두고 멈춘다 — 다시 켜질 때 시킹 없이 바로 이어진다
    Object.values(players).forEach((p) => {
      try { p.pause(); } catch (e) { /* ignore */ }
    });
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
  };

  // 첫 제스처 처리: 오디오 컨텍스트 resume → 무음 프리롤된 BGM 소리 올리기 → 막힌 재생 재시도
  const unlockAudio = () => {
    const c = ensureCtx();
    if (c && c.state === 'suspended') {
      try { c.resume(); } catch (e) { /* ignore */ }
    }
    if (stopped) return;
    if (!playing) {
      trackId = desiredTrack();
      const p = getPlayer(trackId);
      if (!p) return;
      p.muted = muted;
      p.volume = targetVolume();
      attemptPlay(trackId, false).then((ok) => { if (ok) fadeTo(null, p, 260); });
      return;
    }
    const p = players[trackId];
    if (!p) return;
    const wasSilent = silenced;
    if (silenced) { p.muted = muted; silenced = false; }
    if (p.paused || wasSilent) attemptPlay(trackId, false);
  };

  // 페이지 진입 즉시 오프닝 BGM 재생 시도 (막히면 무음 프리롤 → 첫 제스처에서 소리 ON)
  const bootBGM = () => {
    stopped = false;
    trackId = desiredTrack();
    const p = getPlayer(trackId);
    if (!p) return;
    p.volume = targetVolume();
    attemptPlay(trackId, false).then((ok) => {
      if (ok || muted) return;
      attemptPlay(trackId, true).then((ok2) => {
        if (ok2) { const q = players[trackId]; if (q) q.volume = targetVolume(); }
      });
    });
  };

  // 브라우저·웹뷰 자동재생 정책: 화면 어디든 첫 터치/클릭/키 입력에서 바로 소리가 나도록
  ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'].forEach((ev) => {
    window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || stopped) return;
    const p = players[trackId];
    if (playing && p && p.paused) attemptPlay(trackId, false);
  });

  // ---------------- SFX (Web Audio) ----------------
  let ctx = null;
  let master = null;
  let noiseBuf = null;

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

  // 짧은 화이트노이즈 버퍼 (타격음 임팩트용)
  const getNoise = () => {
    const c = ensureCtx();
    if (!c) return null;
    if (!noiseBuf) {
      const len = Math.floor(c.sampleRate * 0.6);
      noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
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
    g.gain.linearRampToValueAtTime(vol, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  };

  // 노이즈 임팩트: 밴드패스/하이패스를 훑으며 짧게 터진다
  const noiseHit = (dur = 0.09, vol = 0.1, f0 = 2200, f1 = 500, q = 1.1, delay = 0) => {
    if (muted) return;
    const c = ensureCtx();
    const buf = getNoise();
    if (!c || !buf) return;
    const now = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, now);
    bp.frequency.exponentialRampToValueAtTime(Math.max(80, f1), now + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0006, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(now);
    src.stop(now + dur + 0.02);
  };

  const bell = (freq, dur = 0.3, vol = 0.12, delay = 0, partials = [1, 2.76, 5.4]) => {
    if (muted) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0006, now + dur);
    g.connect(master);
    partials.forEach((m, i) => {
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

  const semi = (step) => Math.pow(2, Math.max(0, Math.min(18, step || 0)) / 12);

  // v26: 페이지 진입 즉시 오프닝 BGM 재생 시도 (정책에 막히면 첫 제스처에서 소리 ON)
  bootBGM();

  return {
    toggleMute: () => {
      muted = !muted;
      try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
      Object.values(players).forEach((p) => { p.muted = muted; });
      silenced = false;
      // 소리를 켜는 순간이 곧 사용자 제스처라 여기서 BGM을 확실히 되살린다(게임오버 등으로 멈춘 상태는 제외)
      if (!muted && !stopped) {
        if (!playing) {
          unlockAudio();
        } else {
          const p = players[trackId];
          if (p) { p.volume = targetVolume(); if (p.paused) attemptPlay(trackId, false); }
        }
      }
      return muted;
    },
    isMuted: () => muted,
    // 첫 제스처에서 직접 호출할 수도 있는 공개 핸들
    unlock: () => unlockAudio(),
    playTrack,
    startBGM: () => { stopped = false; playTrack(stageTrack); },
    stopBGM: () => stopMusic(),
    setFever: (on) => {
      feverMode = !!on;
      if (playing && players[trackId] && !players[trackId].muted) {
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
      wanted: bossMode ? 'boss' : stageTrack,
      boss: bossMode,
      fever: feverMode,
      muted,
      stageTrack,
      blocked,
      silenced,
      stopped,
      ctx: ctx ? ctx.state : 'none',
      players: Object.keys(players).map((k) => ({
        id: k,
        paused: players[k].paused,
        t: Number(players[k].currentTime.toFixed(2)),
        vol: Number(players[k].volume.toFixed(2)),
        muted: players[k].muted,
        ready: players[k].readyState,
        failed: players[k].dataset.failed === '1',
      })),
    }),

    // ---- 효과음 ----
    playBoing: () => {
      tone(260, 0.16, 'sine', 0.17, 560);
      noiseHit(0.05, 0.05, 1600, 900, 1.4);
    },
    playPop: () => {
      noiseHit(0.045, 0.07, 2800, 1200, 1.2);
      tone(520, 0.08, 'sine', 0.1, 940);
    },
    playQuack: () => {
      tone(420, 0.08, 'sawtooth', 0.09, 310);
      tone(450, 0.09, 'sawtooth', 0.09, 290, 0.07);
    },
    playBoom: () => {
      noiseHit(0.22, 0.12, 900, 160, 0.8);
      tone(150, 0.26, 'sine', 0.16, 46);
      tone(70, 0.34, 'sine', 0.14, 38, 0.01);
    },
    playGem: () => bell(1320, 0.14, 0.07),
    // 젬 연쇄 — 많이 먹을수록 반음씩 올라가는 반짝이는 소리
    playGemChain: (n = 0) => {
      const step = Math.min(14, Math.floor((n || 0) / 2));
      bell(1046 * Math.pow(2, step / 12), 0.12, 0.055);
      if (n >= 4) bell(1568 * Math.pow(2, step / 12), 0.1, 0.04, 0.02);
    },
    // v24: 기본 타격음 — 노이즈 임팩트 + 짧은 톤 바디 (콤보가 쌓이면 살짝 올라간다)
    playHit: (step = 0) => {
      const k = semi(step);
      noiseHit(0.055, 0.085, 2600 * k, 900, 1.1);
      tone(190 * k, 0.075, 'triangle', 0.085, 105);
    },
    // v24: 크리티컬 "팡/챙" — 예리한 하이노이즈 + 밝은 벨 + 살짝 내려가는 사인
    playCrit: (step = 0) => {
      const k = semi((step || 0) + 3);
      noiseHit(0.07, 0.12, 6200, 2200, 0.9);
      bell(1760 * k, 0.2, 0.085, 0, [1, 2.2, 4.1]);
      tone(880 * k, 0.12, 'square', 0.05, 520);
      tone(220, 0.09, 'sine', 0.08, 120, 0.005);
    },
    // v24: 콤보 — 콤보가 쌓일수록 타격음이 계단식으로 올라간다
    playCombo: (step = 0) => {
      const f = 660 * Math.pow(2, Math.min(15, step) / 12);
      bell(f, 0.1, 0.075);
      tone(f * 0.5, 0.06, 'triangle', 0.05);
    },
    // v24: 플레이어 피격 — 낮게 깔리는 둔탁한 노이즈 + 하강 톤 (적 타격음과 구분)
    playHurt: () => {
      noiseHit(0.16, 0.13, 700, 180, 0.8);
      tone(220, 0.2, 'sawtooth', 0.1, 90);
      tone(110, 0.26, 'sine', 0.09, 55, 0.01);
    },
    // v24: 처치 "퐁" — 적이 사라지는 가벼운 소리
    playKill: (step = 0) => {
      const k = semi(step);
      noiseHit(0.05, 0.06, 1800 * k, 600, 1.3);
      tone(330 * k, 0.1, 'sine', 0.07, 620 * k);
    },
    // v24: 묵직한 스윙/충격 (대왕 뿅망치·폭발 범위기)
    playSwing: () => {
      noiseHit(0.13, 0.09, 700, 2600, 0.7);
      tone(120, 0.16, 'sine', 0.09, 60);
    },
    playShock: () => {
      noiseHit(0.16, 0.1, 1600, 300, 0.8);
      tone(110, 0.2, 'sine', 0.12, 50);
      tone(55, 0.3, 'sine', 0.1, 35, 0.01);
    },
    playPickup: () => {
      [660, 880, 1180].forEach((f, i) => bell(f, 0.14, 0.08, i * 0.05));
    },
    playBoost: () => {
      [440, 660, 880, 1320].forEach((f, i) => tone(f, 0.14, 'square', 0.06, null, i * 0.045));
    },
    // v24: 레벨업 — 3화음 팡파르 + 반짝이
    playLevelUp: () => {
      [523, 659, 784].forEach((f) => bell(f, 0.3, 0.07));
      [523, 659, 784, 1046].forEach((f, i) => bell(f, 0.28, 0.1, 0.05 + i * 0.075));
      noiseHit(0.12, 0.04, 5200, 3200, 1.5, 0.02);
    },
    playEvolve: () => {
      [587, 740, 880].forEach((f) => bell(f, 0.4, 0.06));
      [587, 740, 880, 1175, 1480].forEach((f, i) => bell(f, 0.36, 0.1, i * 0.065));
      noiseHit(0.2, 0.05, 6000, 4000, 1.6);
    },
    playBossWarn: () => {
      [330, 220, 330, 220].forEach((f, i) => tone(f, 0.18, 'sawtooth', 0.11, null, i * 0.16));
      noiseHit(0.5, 0.05, 400, 120, 0.6);
    },
    playFever: () => {
      [523, 659, 784].forEach((f) => bell(f, 0.34, 0.06));
      [523, 659, 784, 1046, 1318].forEach((f, i) => bell(f, 0.3, 0.1, i * 0.055));
    },
    // v24: 아르카나 해금 징글
    playUnlock: () => {
      bell(784, 0.5, 0.09);
      [659, 784, 988, 1318].forEach((f, i) => bell(f, 0.4, 0.09, 0.06 + i * 0.09));
      noiseHit(0.26, 0.045, 6800, 4200, 1.7, 0.05);
    },

    // ===== v25 =====
    // 레벨업 카드가 한 장씩 톡톡 튀어나올 때 (i번째 카드일수록 살짝 높게)
    playCardTick: (i = 0) => {
      const f = 740 * Math.pow(2, Math.min(5, i) / 12);
      noiseHit(0.03, 0.035, 3600, 2000, 1.6);
      tone(f, 0.07, 'sine', 0.055, f * 1.35);
    },
    // 카드를 골랐을 때 — "착" 하는 손맛 + 반짝
    playCardPick: () => {
      noiseHit(0.05, 0.09, 3000, 900, 1.1);
      tone(620, 0.09, 'triangle', 0.1, 300);
      [988, 1318, 1568].forEach((f, i) => bell(f, 0.18, 0.07, 0.02 + i * 0.045));
    },
    // 대시 — 바람 가르는 소리 + 짧은 상승
    playDash: () => {
      noiseHit(0.17, 0.1, 500, 3400, 0.7);
      tone(300, 0.13, 'sine', 0.07, 760);
    },
    // 필드 오브젝트가 부서질 때
    playBreak: () => {
      noiseHit(0.11, 0.09, 2200, 600, 1.0);
      tone(420, 0.09, 'triangle', 0.08, 210);
      bell(1175, 0.16, 0.05);
    },
    // 잭팟 슬롯: 돌아가는 틱
    playSlotTick: (i = 0) => {
      const f = 900 + (i % 4) * 90;
      noiseHit(0.025, 0.05, 5200, 3200, 1.8);
      tone(f, 0.04, 'square', 0.045);
    },
    // 슬롯 한 칸이 멈출 때
    playSlotLand: (i = 0) => {
      const f = 660 * Math.pow(2, Math.min(6, i) / 12);
      bell(f, 0.2, 0.09, 0, [1, 2.4, 3.9]);
      noiseHit(0.05, 0.07, 3400, 1200, 1.2);
    },
    // 잭팟 팡파르 (tier 1 / 3 / 5)
    playJackpot: (tier = 1) => {
      const seq = tier >= 5
        ? [523, 659, 784, 1046, 1318, 1568]
        : tier >= 3 ? [523, 659, 784, 1046] : [523, 659, 784];
      seq.forEach((f, i) => bell(f, 0.36, 0.1, i * 0.07));
      bell(seq[0] / 2, 0.5, 0.09, 0);
      noiseHit(0.22, 0.05, 6400, 3800, 1.5, 0.02);
      if (tier >= 5) {
        [0.32, 0.54, 0.76].forEach((d) => { bell(2093, 0.22, 0.07, d, [1, 2.1]); });
        noiseHit(0.3, 0.06, 7200, 4600, 1.6, 0.32);
      }
    },
  };
})();
