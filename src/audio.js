// v22: 신나는 아케이드·카툰 댄스 BGM 엔진 (Web Audio 실시간 신디사이저, 142 BPM)
//  - 킥·스네어·하이햇 드럼 + 통통 튀는 베이스 + 귀에 꽂히는 리드 신스 + 코드 스탭
//  - 스테이지별 조성(키)이 바뀌고, 보스전/피버에는 레이어가 추가된다.
//  - SFX는 기존 Web Audio 효과음 유지 (무음 토글은 BGM·SFX 전부 적용)
window.SoundFX = (() => {
  let ctx = null;
  const MUTE_KEY = 'color_splash_mute';
  let muted = (() => {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; }
  })();

  const ensureCtx = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
      if (ctx) buildGraph();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };

  // ---------------- 오디오 그래프 ----------------
  let master = null;
  let musicBus = null;
  let drumBus = null;
  let delayNode = null;
  let delayGain = null;
  let comp = null;
  let noiseBuf = null;

  function buildGraph() {
    const c = ctx;
    comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 22;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    comp.connect(c.destination);

    master = c.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(comp);

    musicBus = c.createGain();
    musicBus.gain.value = 0.62;
    musicBus.connect(master);

    drumBus = c.createGain();
    drumBus.gain.value = 0.9;
    drumBus.connect(musicBus);

    // 리드 전용 딜레이 (짧은 에코로 반짝이는 느낌)
    delayNode = c.createDelay(1.0);
    delayNode.delayTime.value = 0.2;
    delayGain = c.createGain();
    delayGain.gain.value = 0.26;
    const fb = c.createGain();
    fb.gain.value = 0.22;
    delayNode.connect(delayGain);
    delayGain.connect(fb);
    fb.connect(delayNode);
    delayGain.connect(musicBus);

    // 노이즈 버퍼 (드럼용)
    const len = Math.floor(c.sampleRate * 1.2);
    noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  // ---------------- 악기 ----------------
  function kick(t, gain = 0.9, tune = 1) {
    const c = ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150 * tune, t);
    o.frequency.exponentialRampToValueAtTime(46 * tune, t + 0.11);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g);
    g.connect(drumBus);
    o.start(t);
    o.stop(t + 0.32);
    // 클릭(어택)
    const n = c.createBufferSource();
    n.buffer = noiseBuf;
    const nf = c.createBiquadFilter();
    nf.type = 'highpass';
    nf.frequency.value = 1200;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.18, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    n.connect(nf); nf.connect(ng); ng.connect(drumBus);
    n.start(t); n.stop(t + 0.04);
  }

  function noiseHit(t, { dur = 0.12, gain = 0.3, type = 'bandpass', freq = 1800, q = 0.9, pan = 0 } = {}) {
    const c = ctx;
    const n = c.createBufferSource();
    n.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = g;
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      out = p;
    }
    n.connect(f); f.connect(g); out.connect(drumBus);
    n.start(t);
    n.stop(t + dur + 0.02);
  }

  function snare(t, gain = 0.34) {
    noiseHit(t, { dur: 0.13, gain, freq: 1900, q: 0.8 });
    const c = ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.09);
    g.gain.setValueAtTime(gain * 0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g); g.connect(drumBus);
    o.start(t); o.stop(t + 0.12);
  }

  function clap(t, gain = 0.2) {
    for (let i = 0; i < 3; i++) {
      noiseHit(t + i * 0.012, { dur: 0.05, gain: gain * (i === 2 ? 1 : 0.6), freq: 2400, q: 1.2 });
    }
  }

  function hat(t, open = false, gain = 0.12, pan = 0.15) {
    noiseHit(t, { dur: open ? 0.16 : 0.045, gain, type: 'highpass', freq: 7800, q: 0.7, pan });
  }

  function tom(t, freq = 150, gain = 0.28) {
    const c = ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + 0.16);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(drumBus);
    o.start(t); o.stop(t + 0.22);
  }

  function midi(freq, semis) {
    return freq * Math.pow(2, semis / 12);
  }

  function bassNote(t, freq, dur = 0.16, gain = 0.26) {
    const c = ctx;
    const o = c.createOscillator();
    const o2 = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    o2.type = 'square';
    o.frequency.value = freq;
    o2.frequency.value = freq * 0.5;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(320, t + dur);
    f.Q.value = 5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(musicBus);
    o.start(t); o2.start(t);
    o.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
  }

  function stab(t, freqs, dur = 0.12, gain = 0.11) {
    const c = ctx;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(4200, t);
    f.frequency.exponentialRampToValueAtTime(1400, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g);
    g.connect(musicBus);
    freqs.forEach((fr, i) => {
      const o = c.createOscillator();
      o.type = i % 2 ? 'square' : 'sawtooth';
      o.frequency.value = fr;
      o.detune.value = (i - 1) * 6;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.02);
    });
  }

  function leadNote(t, freq, dur = 0.18, gain = 0.15, bright = 1) {
    const c = ctx;
    const o = c.createOscillator();
    const o2 = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'square';
    o2.type = 'triangle';
    o.frequency.value = freq;
    o2.frequency.value = freq * 2.005;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2600 * bright, t);
    f.frequency.exponentialRampToValueAtTime(1200, t + dur);
    f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); o2.connect(f); f.connect(g);
    g.connect(musicBus);
    g.connect(delayNode);
    o.start(t); o2.start(t);
    o.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
  }

  function arpNote(t, freq, gain = 0.06) {
    const c = ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + 0.13);
  }

  // ---------------- 곡 구성 ----------------
  // 스테이지별 조성: 근음 주파수 · 코드 진행(루트 기준 반음) · 멜로디 이조
  const STAGE_MUSIC = {
    main: { root: 261.63, prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], lead: 0, bright: 1.0 },
    meadow: { root: 261.63, prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], lead: 0, bright: 1.0 },
    beach: { root: 293.66, prog: [[0, 4, 7], [5, 9, 12], [9, 12, 16], [7, 11, 14]], lead: 2, bright: 1.05 },
    candy: { root: 329.63, prog: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], lead: 4, bright: 1.1 },
    cosmos: { root: 220.0, prog: [[0, 3, 7], [8, 12, 15], [10, 14, 17], [5, 8, 12]], lead: -2, bright: 0.9 },
    snow: { root: 349.23, prog: [[0, 4, 7], [2, 5, 9], [7, 11, 14], [5, 9, 12]], lead: 5, bright: 1.0 },
    castle: { root: 392.0, prog: [[0, 4, 7], [7, 11, 14], [5, 9, 12], [9, 12, 16]], lead: 7, bright: 1.05 },
  };

  // 펜타토닉 멜로디 (8분음표 32칸 = 4마디). 값은 스케일 인덱스, null은 쉼표
  const MELODY = [
    2, 4, 5, 4, 2, 1, 2, null,
    5, 4, 2, 4, 5, null, 4, null,
    2, 4, 5, 7, 5, 4, 2, null,
    1, 2, 4, 5, 4, null, null, null,
  ];
  const MELODY_B = [
    2, 4, 5, 7, 5, 4, 2, 4,
    5, 7, 5, 4, 2, null, 1, null,
    2, 4, 5, 7, 9, 7, 5, 4,
    5, 4, 2, 1, 2, null, null, null,
  ];
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];

  const KICK_PAT = [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
  const SNARE_PAT = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
  const HAT_PAT = [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1];
  const BASS_PAT = [0, 0, 12, 0, 7, 0, 12, 0, 0, 0, 12, 0, 7, 0, 10, 0];

  let playing = false;
  let schedulerId = null;
  let nextStepTime = 0;
  let step = 0;
  let barCount = 0;
  let trackId = 'main';
  let feverMode = false;
  let bossMode = false;
  let stepDur = 60 / 142 / 4;

  function cfg() {
    return STAGE_MUSIC[trackId] || STAGE_MUSIC.main;
  }

  function scheduleStep(s, t) {
    const c = cfg();
    const bar = Math.floor(s / 16);
    const i = s % 16;
    const chord = c.prog[bar % c.prog.length];
    const rootHz = c.root * (bossMode ? 0.9438 : 1); // 보스전은 반음 낮춰 긴장감
    const intense = feverMode || bossMode;

    // 드럼
    if (KICK_PAT[i] || (bossMode && (i === 3 || i === 7))) kick(t, i % 4 === 0 ? 0.95 : 0.6, bossMode ? 0.94 : 1);
    if (SNARE_PAT[i]) { snare(t, bossMode ? 0.4 : 0.33); if (intense) clap(t, 0.16); }
    if (HAT_PAT[i]) hat(t, false, i % 2 === 0 ? 0.13 : 0.08);
    else hat(t, false, intense ? 0.06 : 0.045, -0.12);
    if (i === 14) hat(t, true, 0.1);
    if (bossMode && (i === 13 || i === 15)) tom(t, i === 13 ? 170 : 130, 0.22);

    // 베이스 (8분음표 격자)
    if (i % 2 === 0) {
      const semi = BASS_PAT[i] + chord[0];
      const hz = midi(rootHz / 2, semi);
      bassNote(t, hz, stepDur * 1.7, 0.24);
    }

    // 코드 스탭 (2·4박의 엇박)
    if (i === 3 || i === 7 || i === 11 || (intense && i === 15)) {
      stab(t, chord.map((semi) => midi(rootHz, semi + (bossMode ? 0 : 0))), 0.11, 0.085);
    }
    if (feverMode && (i === 1 || i === 5 || i === 9 || i === 13)) {
      stab(t, chord.map((semi) => midi(rootHz * 2, semi)), 0.08, 0.06);
    }

    // 리드 멜로디 (8분음표)
    if (i % 2 === 0) {
      const mel = (barCount % 8 >= 4 ? MELODY_B : MELODY);
      const idx = bar * 8 + i / 2;
      const deg = mel[idx];
      if (deg !== null && deg !== undefined) {
        const semi = deg + c.lead + (feverMode ? 12 : 0);
        const hz = midi(rootHz * 2, semi);
        const dur = stepDur * (feverMode ? 1.1 : 1.7);
        leadNote(t, hz, dur, feverMode ? 0.17 : 0.135, c.bright + (feverMode ? 0.3 : 0));
        if (bossMode) leadNote(t, hz * 0.5, dur * 1.2, 0.07, 0.8);
      }
      // 하이 아르페지오 (피버·보스에서 화려하게)
      if (intense) {
        const tones = [chord[0], chord[1], chord[2], chord[1]];
        arpNote(t, midi(rootHz * 4, tones[(i / 2) % 4] + c.lead), feverMode ? 0.07 : 0.05);
      }
    }
  }

  function tick() {
    if (!playing || !ctx) return;
    const bpm = feverMode ? 148 : bossMode ? 146 : 142;
    stepDur = 60 / bpm / 4;
    while (nextStepTime < ctx.currentTime + 0.14) {
      scheduleStep(step, nextStepTime);
      nextStepTime += stepDur;
      step = (step + 1) % 64;
      if (step === 0) barCount++;
    }
  }

  function startMusic() {
    if (!ensureCtx()) return;
    if (playing) return;
    playing = true;
    step = 0;
    barCount = 0;
    nextStepTime = ctx.currentTime + 0.08;
    if (schedulerId) clearInterval(schedulerId);
    schedulerId = setInterval(tick, 25);
  }

  function stopMusic() {
    playing = false;
    if (schedulerId) { clearInterval(schedulerId); schedulerId = null; }
  }

  function playTrack(id = 'main') {
    const next = STAGE_MUSIC[id] ? id : 'main';
    if (next === trackId && playing) return;
    trackId = next;
    if (playing) {
      // 조성만 바꿔 이어서 (리듬 끊김 없이)
      return;
    }
    startMusic();
  }

  // ---------------- 효과음 ----------------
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
    g.connect(master);
    osc.start(now);
    osc.stop(now + dur);
  };

  return {
    toggleMute: () => {
      muted = !muted;
      try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
      return muted;
    },
    isMuted: () => muted,
    playTrack,
    startBGM: () => playTrack(trackId || 'main'),
    stopBGM: () => stopMusic(),
    setFever: (on) => { feverMode = !!on; },
    setBoss: (on) => { bossMode = !!on; },
    currentTrack: () => trackId,
    // 검증용: 마스터 출력 탭 (실제로 소리가 나는지 RMS로 확인할 때만 사용)
    debugTap: () => {
      if (!ctx || !master) return null;
      if (!window.__sfxTap) {
        const a = ctx.createAnalyser();
        a.fftSize = 2048;
        master.connect(a);
        window.__sfxTap = a;
      }
      return window.__sfxTap;
    },
    debugState: () => ({
      playing,
      step,
      barCount,
      track: trackId,
      fever: feverMode,
      boss: bossMode,
      muted,
      ctxState: ctx ? ctx.state : 'none',
      sampleRate: ctx ? ctx.sampleRate : 0,
    }),
    playBoing: () => tone(260, 0.16, 'sine', 0.16, 540),
    playPop: () => tone(520, 0.09, 'sine', 0.12, 920),
    playQuack: () => {
      tone(420, 0.08, 'sawtooth', 0.09, 310);
      setTimeout(() => tone(450, 0.09, 'sawtooth', 0.09, 290), 70);
    },
    playBoom: () => tone(180, 0.22, 'square', 0.11, 55),
    playGem: () => tone(880, 0.08, 'triangle', 0.09, 1320),
    playPickup: () => {
      [660, 880, 1180].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'triangle', 0.1), i * 55));
    },
    playBoost: () => {
      [440, 660, 880, 1320].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'square', 0.08), i * 45));
    },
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
