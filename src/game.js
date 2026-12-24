(() => {
  const { HEROES, WEAPONS, PASSIVES, MOBS, STAGES, QUESTS, SECRETS, ARCANA, ARCANA_STARTERS, arcanaProgress, arcanaUnlocked: isArcanaUnlocked, UPGRADES, HYPER, PALETTE, TIERS, tierFor, nextTier, getSave, persist, getHero, getStage, getArcana, getDailyChallenge, dateKey, exportCode, importCode, powerOf, fmtPower, fmtPowerFull, heroScore, bestHeroFor, COSTUMES, COSTUME_BONUS_CAP, COSTUME_STATS, ownedCostumesOf, costumeBonus, RIVALS, RIVAL_TITLES, rivalWeekPoints, PASS_XP_PER_LEVEL, PASS_MAX_LEVEL, PASS_REWARDS, weekKeyOf, passSeasonInfo, nextWeekReset } = window.GameData;
  const Billing = window.Billing;
  const SFX = window.SoundFX;
  const I18N = window.I18N;
  const HeroArt = window.HeroArt;
  const t = (key, vars) => I18N.t(key, vars);
  const L = (obj, field = 'name') => I18N.L(obj, field);

  // ================= v32: Safe Mode 스위치 (승인 후 1줄로 ON) =================
  // 실제 Google Play 결제·AdMob SDK 호출은 프로덕션 승인 전까지 OFF 로 둔다.
  // 승인 후: SAFE_MODE = false / ADS_ENABLED = true 로 바꾸고, src/billing.js 의 BILLING_LIVE·ADS_LIVE 를 켜면 된다.
  const SAFE_MODE = true;   // true = 심사 안전 모드(프리미엄 시즌 패스 잠금 · 미리보기)
  const ADS_ENABLED = false; // true = 보상형 광고 슬롯(부활 · 골드 2배 · 무료 뽑기) 활성

  // v22: 스테이지 맵 2.8배 확장 (1800 → 3000, 면적 기준 2.78배)
  const WORLD = 3000;
  const CELL = 100; // 30 x 30 = 900 cells
  const GRID_N = WORLD / CELL;
  const PAINT_REF = 400; // 색칠 % 기준 셀 수 (v21 20x20 격자와 같은 체감)
  // v24: 바닥 물감이 계속 쌓여 화면이 복잡해지지 않도록 — 시간이 지나면 서서히 사라진다
  const PAINT_LIFE = 4.4;  // 물감 한 방울이 완전히 사라지기까지 (초)
  const PAINT_FADE = 2.3;  // 마지막 N초 동안 alpha 1 → 0 으로 자연 소멸
  const PAINT_MAX = 150;   // 동시에 남는 물감 최대 개수 (넘치면 가장 오래된 것부터 회수)
  // v24: 타격 손맛 — 히트스톱·카메라 셰이크·화이트 플래시 강도/쿨다운
  // v30: 타격감 강화 — 마이크로 히트스톱(25~45ms)·방향성 카메라 킥·슬로모 펄스·무지개 크리티컬
  const HITSTOP_CRIT_MS = 34;
  const HITSTOP_HEAVY_MS = 28;
  const HITSTOP_BOSS_MS = 42;
  const HITSTOP_RING_MS = 38;
  const HITSTOP_CAN_MS = 30;
  const HITSTOP_COOLDOWN_MS = 120;
  const SLOWMO_PULSE_MS = 350;
  const RAINBOW_COLS = ['#ffd400', '#ff7a00', '#ff4d8d', '#a855f7', '#38bdf8', '#10d998'];
  const INVULN_MS = 450; // v21: 피격 후 무적 시간(깜빡임 피드백과 같은 값)
  const BLINK_STEP_MS = 100; // 깜빡임 반주기(450ms 안에 2회 점멸)
  const PAINT_PCT = (n) => Math.min(100, Math.round((n / PAINT_REF) * 100));

  // 무기별 자동 발사 쿨타임 (base - lv*step, 최소 min)
  const WEAPON_FIRE = [
    { id: 'hammer', base: 1.35, step: 0.12, min: 0.55 },
    { id: 'bubble', base: 0.85, step: 0.08, min: 0.32 },
    { id: 'duck', base: 1.5, step: 0.12, min: 0.65 },
    { id: 'popcorn', base: 1.75, step: 0.14, min: 0.75 },
    { id: 'lemon', base: 0.55, step: 0.05, min: 0.22 },
    { id: 'balloon', base: 1.9, step: 0.15, min: 0.85 },
    { id: 'note', base: 1.5, step: 0.12, min: 0.7 },
    { id: 'prism', base: 2.1, step: 0.16, min: 0.95 },
    { id: 'fan', base: 1.35, step: 0.11, min: 0.6 },
    { id: 'snowball', base: 1.15, step: 0.1, min: 0.45 },
    { id: 'meteor', base: 1.85, step: 0.15, min: 0.85 },
    { id: 'thunder', base: 1.65, step: 0.13, min: 0.7 },
  ];

  // v22: 필드 오브젝트(맵을 돌아다닐 이유) — 무지개 부스트·자석 구슬·물감 폭탄·회복 딸기
  // v28: 물감통(Splash Can) 추가 — 먹으면 6초 동안 폭발 물감이 깔린다
  const FIELD_ITEMS = [
    { kind: 'rainbow', weight: 26, label: 'field.rainbow', color: 0xff4d8d },
    { kind: 'magnet', weight: 26, label: 'field.magnet', color: 0x38bdf8 },
    { kind: 'bomb', weight: 24, label: 'field.bomb', color: 0xef4444 },
    { kind: 'heal', weight: 24, label: 'field.heal', color: 0xff85a8 },
    { kind: 'can', weight: 12, label: 'field.can', color: 0xffd400 },
  ];

  // v23: 영웅별 고유 능력 — 숫자 차이를 넘어 "이 영웅은 이렇게 논다"가 느껴지게
  const HERO_PERKS = {
    pipi: { feverGain: 1.2 },        // 색칠 범위 +15%(기본) + 피버 충전 20%
    berry: { magnet: 1.35 },         // 이속 +15%(기본) + 보석 자석 범위 35%
    star: { crit: 0.1 },             // 공격력 +22%(기본) + 크리티컬 +10%p
    aurora: { feverGain: 1.5, feverDur: 2.0 }, // 피버 특화
    coco: { cd: 0.82 },              // 레몬 연사 특화 (전체 쿨 -18%)
    momo: { area: 0.25 },            // 폭발 범위 +25%
    luna: { cd: 0.88 },              // 쿨감 특화
    shine: { prism: 2 },             // 프리즘 빔 2줄
    penguin: { freeze: 1.7 },        // 눈덩이 빙결 지속 +70%
    dino: { meteor: 2 },             // 별똥별 +2발
    knight: { shield: 1 },           // 방패 위성 +1
    cloud: { thunder: 2 },           // 번개 연쇄 +2
  };

  // v24: 발사체 종류별 잔상 색
  const TRAIL_COLOR = {
    bubble_tex: 0x7dd3fc,
    lemon_tex: 0xfef08a,
    note_tex: 0xc084fc,
    duck_tex: 0xffd400,
    popcorn_tex: 0xfff3c4,
  };

  // v23: 콤보 단계별 타격음 음정 (연쇄 처치 손맛)
  const comboPitch = (n) => Math.min(15, Math.floor(n / 4));
  const COMBO_WINDOW = 2.4; // 초

  // ================= v25 =================
  // 레벨업 카드에 보여줄 무기 스탯 — 실제 castXxx 데미지 식과 1:1로 맞춤
  const WEAPON_STATS = {
    hammer: { dmg: (lv) => 26 + lv * 10, range: (lv) => 110 + lv * 16 },
    bubble: { dmg: (lv) => 18 + lv * 7, count: (lv) => Math.min(4, 1 + Math.floor((lv - 1) / 2)) },
    duck: { dmg: (lv) => 22 + lv * 8, count: (lv) => Math.min(3, 1 + Math.floor(lv / 2)) },
    popcorn: { dmg: (lv) => 28 + lv * 10 },
    lemon: { dmg: (lv) => 14 + lv * 5, count: (lv) => 1 + Math.floor(lv / 2) },
    balloon: { dmg: (lv) => 30 + lv * 11 },
    note: { dmg: (lv) => 18 + lv * 6, count: (lv) => 4 + lv * 2 },
    prism: { dmg: (lv) => 34 + lv * 12 },
    fan: { dmg: (lv) => 16 + lv * 5 },
    snowball: { dmg: (lv) => 18 + lv * 6, count: (lv) => (lv >= 5 ? 3 : 1) },
    meteor: { dmg: (lv) => 28 + lv * 8, count: (lv) => (lv >= 5 ? 4 : lv >= 3 ? 2 : 1) },
    thunder: { dmg: (lv) => 26 + lv * 9, hits: (lv) => (lv >= 5 ? 5 : 2 + Math.floor(lv / 2)) },
    roller: { dmg: (lv) => 14 + lv * 6, count: (lv) => 1 + lv },
    shield: { dmg: (lv) => 18 + lv * 7, count: (lv) => 1 + lv },
  };
  // 패시브 한 단계 효과 (카드에 +수치 → +수치 로 보여줌)
  const PASSIVE_STATS = {
    sneakers: { label: 'lvui.spd', pct: 15, unit: '%' },
    magnet: { label: 'lvui.pickup', pct: 35, unit: '%' },
    hourglass: { label: 'lvui.cd', pct: -8, unit: '%' },
    jelly: { label: 'lvui.size', pct: 15, unit: '%' },
    clover: { label: 'lvui.atk', pct: 15, unit: '%' },
    candy: { label: 'lvui.hp', pct: 25, unit: '' },
  };
  // 대시: 짧은 무적 + 잔상
  const DASH_CD_MS = 2400;
  const DASH_MS = 170;
  const DASH_INVULN_MS = 300;
  const DASH_SPEED = 800;

  // ================= v28: 루프 스플래시 · 물감통 =================
  // 최근 이동 궤적(경량 포인트 버퍼)이 자기 자신과 교차하면 닫힌 고리 안에서 폭발한다.
  const LOOP_MAX_POINTS = 72;   // 최대 궤적 포인트 (경량 캡)
  const LOOP_TRAIL_LIFE = 3.2;  // 초 — 이보다 오래된 궤적은 버림
  const LOOP_MIN_POINTS = 8;
  const LOOP_MIN_AREA = 3000;   // px^2 — 너무 작은 잔고리 방지
  const LOOP_CD_MS = 1000;      // 무한 꼼기 방지 쿨다운
  const LOOP_STEP = 34;         // 궤적 포인트 간 최소 거리(px)
  const CAN_DURATION = 6;       // 물감통 기본 지속(초)
  const CAN_MIRE_BONUS = 4;     // 먹물 룬 '부식성 먹물' 지속 +4초
  const CAN_ZONE_MAX = 24;      // 동시에 깔리는 폭발 물감 최대 개수
  const CAN_ZONE_R = 62;        // 폭발 물감 판정 반경
  const CAN_CHECK_EVERY_MS = 80; // 연쇄 폭발 판정 주기(저사양 보호)
  const NEON_COLS = [0xffd400, 0x00ffd5, 0xff4d8d, 0xa855f7, 0x38bdf8];

  // ================= v29: 최적화 (풀링·캡·정적 레이어 굽기) =================
  // 게임플레이·연출 규칙은 그대로 두고, 매 프레임 새로 만들던 tween/타이머/도형을 풀로 재사용한다.
  const GEM_CAP = 240;          // 동시에 남는 경험치 보석 최대치 (초과 드롭은 즉시 경험치로 합산 = 경제 동일)
  const PROJ_CAP = 150;         // 발사체 소프트 캡 (넘치면 화면 밖 먼 것부터 정리)
  const FX_RING_MAX = 40;       // 동시에 떠 있는 충격파 링 최대치
  const FX_FLASH_MAX = 28;      // 동시에 떠 있는 피격 플래시 최대치
  const FLOAT_POOL_N = 44;      // 데미지 숫자 풀 크기 (v30: 크리티컬·진화 팝업 여유)
  const RING_R_FRAC = 0.427;    // ring_tex(128px) 안에서 링 반지름 비율

  // v29: Phaser Graphics 스타일 API를 Canvas2D로 그대로 그려 주는 어댑터 (정적 바닥 레이어 굽기용)
  const rgba = (color, alpha) => `rgba(${(color >> 16) & 255},${(color >> 8) & 255},${color & 255},${alpha === undefined ? 1 : alpha})`;
  function makeCanvasGfx(c) {
    let fill = '#000', stroke = '#000', lw = 1;
    const begin = (fn) => { c.beginPath(); fn(); };
    return {
      fillStyle(color, alpha) { fill = rgba(color, alpha); },
      lineStyle(width, color, alpha) { lw = width; stroke = rgba(color, alpha); },
      fillRect(x, y, w, h) { c.fillStyle = fill; c.fillRect(x, y, w, h); },
      strokeRect(x, y, w, h) { c.strokeStyle = stroke; c.lineWidth = lw; c.strokeRect(x, y, w, h); },
      fillCircle(x, y, r) { c.fillStyle = fill; begin(() => c.arc(x, y, r, 0, Math.PI * 2)); c.fill(); },
      strokeCircle(x, y, r) { c.strokeStyle = stroke; c.lineWidth = lw; begin(() => c.arc(x, y, r, 0, Math.PI * 2)); c.stroke(); },
      fillEllipse(x, y, w, h) { c.fillStyle = fill; begin(() => c.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2)); c.fill(); },
      strokeEllipse(x, y, w, h) { c.strokeStyle = stroke; c.lineWidth = lw; begin(() => c.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2)); c.stroke(); },
      fillTriangle(x1, y1, x2, y2, x3, y3) { c.fillStyle = fill; begin(() => { c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); }); c.fill(); },
      strokeTriangle(x1, y1, x2, y2, x3, y3) { c.strokeStyle = stroke; c.lineWidth = lw; begin(() => { c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); }); c.stroke(); },
    };
  }

  let game = null;
  let activeScene = null;
  let previewIdx = Math.max(0, HEROES.findIndex((h) => h.id === getSave().selectedHero));
  let runArcanas = [];
  let warnTimer = null;
  let currentDrawerTab = null;
  let shopTab = 'passbundle';
  let recordTab = 'quest';
  let runDaily = false; // v19: 일일 도전 전투 여부
  let goBackToGameover = false; // 결과 화면 → 상점 → 닫으면 결과 화면으로 복귀
  // v31: 원탭 정비 상태
  let upgQty = '1';            // 연구소 강화 수량 '1' | '10' | 'max'
  let heroQty = '1';           // 영웅 레벨업 수량
  let mergeIncludeHigh = false; // 일괄 합성: EPIC·LEGENDARY 중복 포함 여부(기본 잠금)
  let gachaLast = null;        // 마지막 뽑기 결과(가챠 드로어에 요약 표시)
  // v32: 랭킹 탭 · 카운트다운 타이머
  let rankTab = 'power';       // 'power' | 'stage' | 'week'
  let seasonTimer = null;

  // 하단 토스트 안내
  function showToast(msg) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  // 정적 HTML 텍스트(data-i18n) 적용
  function applyStaticText() {
    I18N.apply();
    // v27: 전투 전에도 피버 라벨이 현재 언어로 맞춰져 있게 (영문 기기에서 '피버 0%' 잔여 제거)
    const feverEl = document.getElementById('hud-fever-text');
    if (feverEl) feverEl.textContent = t('hud.fever', { p: 0 });
  }

  // 화면 가운데 느낌표 경고
  // v25: 대시 버튼 상태(쿨타임) — HUD DOM을 갱신
  function dashUI(sc) {
    const btn = $('btn-dash');
    if (!btn) return;
    const scene = sc === undefined ? activeScene : sc;
    const hudHidden = $('hud-ui') ? $('hud-ui').classList.contains('hidden') : true;
    const show = !!scene && !scene.paused && !hudHidden;
    btn.classList.toggle('hidden-fight', !show);
    if (!show) return;
    const now = scene.time.now;
    const left = Math.max(0, (scene.dashReadyAt || 0) - now);
    const cooling = left > 0;
    btn.classList.toggle('cooling', cooling);
    btn.classList.toggle('ready', !cooling);
    const cd = $('dash-cd');
    if (cd) cd.textContent = cooling ? (left / 1000).toFixed(1) : '';
    const fill = $('dash-fill');
    if (fill) fill.style.setProperty('--p', `${Math.min(100, (1 - left / DASH_CD_MS) * 100)}%`);
  }

  function showWaveWarn(text) {
    const el = $('hud-wave-warn');
    if (!el) return;
    el.textContent = '⚠️';
    el.title = text || '';
    el.classList.remove('hidden');
    if (warnTimer) clearTimeout(warnTimer);
    warnTimer = setTimeout(() => el.classList.add('hidden'), 1500);
  }

  // ---------- 로비 UI 동기화 ----------
  const $ = (id) => document.getElementById(id);

  // ================= v31: 🎨 전투력 배지 · 델타 팝 =================
  function renderPowerBadge() {
    const save = getSave();
    const p = powerOf(save);
    const el = $('val-power');
    if (el) el.textContent = fmtPower(p);
    const badge = $('power-badge');
    if (badge) {
      badge.title = t('power.title', { n: fmtPowerFull(p) });
      badge.dataset.power = String(p);
    }
    return p;
  }
  function showPowerDelta(oldV, newV) {
    const el = $('power-delta');
    if (!el) return;
    const d = newV - oldV;
    if (!d) return;
    el.textContent = d > 0 ? `+${fmtPowerFull(d)} ↑` : `${fmtPowerFull(d)} ↓`;
    el.classList.toggle('down', d < 0);
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    clearTimeout(showPowerDelta._t);
    showPowerDelta._t = setTimeout(() => el.classList.remove('pop'), 1600);
  }
  // 장비·강화·뽑기 등으로 전투력이 바뀐 직후 호출 — 배지 갱신 + 델타 팝
  function refreshPower(prev) {
    const p = renderPowerBadge();
    if (prev !== undefined && prev !== null) showPowerDelta(prev, p);
    return p;
  }
  // 전투력 계산 근거를 한 줄로 (툴팁·QA용)
  function powerBreakdown(save) {
    const hero = getHero(save.selectedHero);
    const hl = Math.max(1, save.heroLevels[hero.id] || 1);
    const up = save.upgrades || {};
    const atkLv = up.atk || 0;
    const otherLv = UPGRADES.filter((it) => it.k !== 'atk').reduce((a, it) => a + (up[it.k] || 0), 0);
    const wepN = Math.min(14, Math.max(1, (save.discoveredWeapons || []).length));
    const runeN = (save.arcanaUnlocked || []).length;
    const best = Math.max(save.bestTime || 0, save.endlessBest || 0);
    const tr = tierFor(best);
    const tierStep = tr ? TIERS.indexOf(tr) + 1 : 0;
    return {
      power: powerOf(save), hero: hero.id, heroAtk: hero.atkMult, heroLv: hl,
      atkLv, otherLv, weapons: wepN, evolutions: save.totalEvolutions || 0, runes: runeN,
      tierStep, secrets: (save.secretsUnlocked || []).length, vip: !!save.vipActive, boost: !!save.noAdsBoost,
    };
  }

  // ================= v31: 🎯 90초 가이드 퀘스트 (좌상단 1줄) =================
  const GUIDE_STEPS = [
    { id: 'play', key: 'guide.play', route: () => beginBattle(false), done: (s) => (s.totalRuns || 0) >= 1, reward: { coins: 100 } },
    { id: 'upgrade', key: 'guide.upgrade', route: () => openDrawer('upgrade'), done: (s) => UPGRADES.reduce((a, it) => a + (s.upgrades[it.k] || 0), 0) >= 1, reward: { coins: 150 } },
    { id: 'gacha', key: 'guide.gacha', route: () => openDrawer('gacha'), done: (s) => (s.totalPulls || 0) >= 1, reward: { gems: 50 } },
    { id: 'equip', key: 'guide.equip', route: () => openDrawer('heroes'), done: (s) => !!s.autoEquipUsed, reward: { coins: 200 } },
    { id: 'goal', key: 'guide.goal', route: () => openDrawer('stages'), done: (s) => (s.stageClears || 0) >= 1, reward: { gems: 100, coins: 300 } },
  ];
  function guideStepIdx(save) {
    if (save.guideSkipped) return -1;
    const idx = Math.max(0, Math.min(GUIDE_STEPS.length, Number(save.guideStep) || 0));
    return idx >= GUIDE_STEPS.length ? -1 : idx;
  }
  function guideRewardText(r) {
    const parts = [];
    if (r.gems) parts.push(t('guide.rewardGems', { n: r.gems }));
    if (r.coins) parts.push(t('guide.rewardCoins', { n: r.coins }));
    return parts.join(' ');
  }
  function guidePop(rewardTxt) {
    const old = document.querySelector('.guide-pop');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'guide-pop';
    el.innerHTML = `<b>🎯 ${t('guide.tag')} ✓</b><span>${rewardTxt}</span>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }
  // 달성한 목표를 자동 완료 처리하고 보상을 '팡' 지급한다
  function advanceGuide(save) {
    if (save.guideSkipped) return false;
    let step = Math.max(0, Number(save.guideStep) || 0);
    let advanced = false;
    while (step < GUIDE_STEPS.length && GUIDE_STEPS[step].done(save)) {
      const cur = GUIDE_STEPS[step];
      if (cur.reward.gems) save.gems += cur.reward.gems;
      if (cur.reward.coins) save.coins += cur.reward.coins;
      step++;
      advanced = true;
      const rtxt = guideRewardText(cur.reward);
      setTimeout(() => {
        showToast(t('guide.done', { reward: rtxt }));
        SFX.playFever();
        guidePop(rtxt);
      }, 260);
    }
    if (step !== save.guideStep) { save.guideStep = step; persist(); }
    return advanced;
  }
  function renderGuide(save) {
    const pill = $('guide-pill');
    if (!pill) return;
    const idx = guideStepIdx(save);
    if (idx < 0) { pill.classList.add('hidden'); return; }
    pill.classList.remove('hidden');
    const step = GUIDE_STEPS[idx];
    const txt = $('guide-text');
    if (txt) txt.textContent = t(step.key);
    pill.dataset.step = step.id;
    const sk = $('guide-skip');
    if (sk) sk.title = t('guide.skip');
  }

  // 한 번에 받을 수 있는 패스 보상 (상점 패스 탭 · 로비 레드닷 공용)
  const PASS_TIERS = [
    { req: 15, gems: 100, coins: 0 },
    { req: 35, gems: 0, coins: 300 },
    { req: 60, gems: 250, coins: 0 },
  ];
  function claimablePassCount(save) {
    return PASS_TIERS.filter((tier, idx) => save.bestPaint >= tier.req && !save.passClaims.includes(idx)).length;
  }
  function canAffordAnyUpgrade(save) {
    return UPGRADES.some((it) => {
      const lv = save.upgrades[it.k] || 0;
      return lv < it.max && save.coins >= it.base + lv * it.step;
    });
  }
  // v31: 로비 도크 레드닷 — 강화·뽑기·수령 가능할 때만
  function updateLobbyDots(save) {
    const selH = getHero(save.selectedHero);
    const selLv = save.heroLevels[selH.id] || 1;
    const canHero = save.coins >= selLv * 100;
    const canUpg = canAffordAnyUpgrade(save);
    const canShop = (!save.starterClaimed) || (!save.noAdsBoost) || claimablePassCount(save) > 0 || !save.dailyClaimed || passClaimableFree(save) > 0;
    const canPull = save.gems >= 100;
    const dots = { 'dot-hero': canHero, 'dot-upgrade': canUpg, 'dot-shop': canShop };
    Object.keys(dots).forEach((id) => {
      const el = $(id);
      if (el) el.classList.toggle('hidden', !dots[id]);
    });
    const moreDot = $('more-dot');
    if (moreDot) moreDot.classList.toggle('hidden', !(hasClaimableQuest(save) || !save.dailyClaimed || canPull || claimablePassCount(save) > 0 || passClaimableFree(save) > 0));
  }

  function fmtTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(Math.floor(sec % 60)).padStart(2, '0');
    return `${m}:${s}`;
  }

  function getQuestStat(save, stat) {
    if (stat === 'heroCount') return save.unlocked.length;
    return save[stat] || 0;
  }

  // v19: 일일 도전 목표 문구 · 오늘 완료 여부
  function dailyGoalText(ch) {
    const g = ch.goal;
    const n = g.target;
    if (g.stat === 'time') return t('daily.goalTime', { n });
    if (g.stat === 'paint') return t('daily.goalPaint', { n });
    if (g.stat === 'bosses') return t('daily.goalBosses', { n });
    return t('daily.goalKills', { n });
  }
  function isDailyDone(save) {
    return save.dailyDoneDate === dateKey();
  }

  function hasClaimableQuest(save) {
    return QUESTS.some((q) => !save.questClaims.includes(q.id) && getQuestStat(save, q.stat) >= q.target);
  }

  function checkStageAutoUnlock(save) {
    if (save.bestPaint >= 15 && !save.unlockedStages.includes('beach')) save.unlockedStages.push('beach');
    if ((save.totalBossKills || 0) >= 2 && !save.unlockedStages.includes('candy')) save.unlockedStages.push('candy');
    if ((save.candyBestTime || 0) >= 90 && !save.unlockedStages.includes('cosmos')) save.unlockedStages.push('cosmos');
    if ((save.totalBossKills || 0) >= 4 && !save.unlockedStages.includes('snow')) save.unlockedStages.push('snow');
    if (save.bestPaint >= 30 && !save.unlockedStages.includes('castle')) save.unlockedStages.push('castle');
  }

  // ---------- v24: 아르카나 해금 ----------
  const arcanaPool = (save) => ARCANA.filter((a) => isArcanaUnlocked(a, save));

  function arcanaCondText(a, save) {
    const u = a.unlock || { type: 'start' };
    const p = arcanaProgress(a, save);
    if (u.type === 'start') return t('rune.cStart');
    if (u.type === 'kills') return t('rune.cKills', { n: u.target, cur: p.cur });
    if (u.type === 'stageClear') return t('rune.cStage', { n: u.target, cur: p.cur });
    if (u.type === 'boss') return t('rune.cBoss', { n: u.target, cur: p.cur });
    if (u.type === 'combo') return t('rune.cCombo', { n: u.target, cur: p.cur });
    if (u.type === 'endless') return t('rune.cEndless', { cur: p.cur });
    if (u.type === 'runs') return t('rune.cRuns', { n: u.target, cur: p.cur });
    if (u.type === 'time') return t('rune.cTime', { n: u.target, cur: p.cur });
    if (u.type === 'evolve') return t('rune.cEvolve', { n: u.target, cur: p.cur });
    return '';
  }

  // v28: 로비 '다음 해금 목표' 칩 문구
  function runeGoalText(a) {
    const u = a.unlock || {};
    const name = L(a);
    if (u.type === 'boss') return t('rune.goal.boss', { n: u.target, name });
    if (u.type === 'time') return t('rune.goal.time', { n: u.target, name });
    if (u.type === 'runs') return t('rune.goal.runs', { n: u.target, name });
    if (u.type === 'evolve') return t('rune.goal.evolve', { n: u.target, name });
    if (u.type === 'combo') return t('rune.goal.combo', { n: u.target, name });
    if (u.type === 'kills') return t('rune.goal.kills', { n: u.target, name });
    if (u.type === 'stageClear') return t('rune.goal.stageClear', { n: u.target, name });
    if (u.type === 'endless') return t('rune.goal.endless', { name });
    return name;
  }
  function renderLobbyGoals(save) {
    const box = $('lobby-goals');
    if (!box) return;
    const locked = ARCANA.filter((a) => !isArcanaUnlocked(a, save));
    if (!locked.length) {
      box.innerHTML = `<span class="goal-chip done">${t('lobby.allUnlocked')}</span>`;
      return;
    }
    const scored = locked.map((a) => {
      const p = arcanaProgress(a, save);
      return { a, ratio: p.target > 0 ? p.cur / p.target : 0 };
    }).sort((x, y) => y.ratio - x.ratio).slice(0, 2);
    box.innerHTML = scored.map(({ a }) =>
      `<span class="goal-chip ${a.kind === 'dark' ? 'dark' : ''}">${runeGoalText(a)}</span>`).join('');
  }

  // 잠긴 아르카나 미리보기 (물음표 자물쇠 칩)
  function arcanaLockedRow(save) {
    const locked = ARCANA.filter((a) => !isArcanaUnlocked(a, save));
    if (!locked.length) return '';
    return locked.map(() => '<span class="alr-chip">🔒</span>').join('')
      + `<span class="alr-text">${t('rune.lockedHint')}</span>`;
  }

  let checkingArcana = false;
  // 조건을 달성한 아르카나를 찾아 영구 해금한다 (토스트 + 징글)
  function checkArcanaUnlocks() {
    if (checkingArcana) return [];
    checkingArcana = true;
    const save = getSave();
    if (!Array.isArray(save.arcanaUnlocked)) save.arcanaUnlocked = ARCANA_STARTERS.slice();
    const out = [];
    ARCANA.forEach((a) => {
      if (save.arcanaUnlocked.includes(a.id)) return;
      if (!isArcanaUnlocked(a, save)) return;
      save.arcanaUnlocked.push(a.id);
      out.push(a);
    });
    checkingArcana = false;
    if (out.length) {
      persist();
      out.forEach((a, i) => {
        setTimeout(() => {
          showToast(t(a.kind === 'dark' ? 'rune.darkUnlockToast' : 'rune.unlockToast', { name: L(a) }));
          SFX.playUnlock();
        }, i * 800);
      });
      if (activeScene && activeScene.player && activeScene.player.active) {
        activeScene.showFloatText(activeScene.player.x, activeScene.player.y - 96, t('rune.unlockToast', { name: L(out[0]) }), '#c084fc', 18);
        activeScene.cameras.main.flash(240, 200, 160, 255);
      }
    }
    return out;
  }

  function renderLobby() {
    const save = getSave();
    ensureSeasonRollover(save); // v32: 주간 시즌 · 시즌 패스 · 빠른 색칠 일일 한도 리셋
    advanceGuide(save); // v31: 달성한 가이드 목표를 먼저 보상 처리(보유 재화 표시 전)
    checkStageAutoUnlock(save);
    $('val-coins').textContent = save.coins.toLocaleString();
    $('val-gems').textContent = save.gems.toLocaleString();
    $('val-best-time').textContent = fmtTime(save.bestTime);
    $('val-best-paint').textContent = `${save.bestPaint}%`;

    const badge = $('prof-vip-badge');
    if (badge) {
      badge.textContent = save.vipActive ? 'VIP 👑' : 'LV.1';
    }
    const qDot = $('quest-dot');
    if (qDot) {
      qDot.classList.toggle('hidden', !hasClaimableQuest(save));
    }
    // v23: 생존 시간 티어 배지 (브론즈~마스터)
    const tierPill = $('tier-pill');
    if (tierPill) {
      const best = Math.max(save.bestTime || 0, save.endlessBest || 0);
      const tr = tierFor(best);
      const nx = nextTier(best);
      tierPill.style.setProperty('--tc', tr ? tr.color : '#94a3b8');
      tierPill.className = `tier-pill${tr ? ' on' : ''}`;
      tierPill.innerHTML = tr
        ? `${tr.icon} <b>${L(tr)}</b><small>${nx ? t('tier.toNext', { n: nx.min - best }) : t('tier.max')}</small>`
        : `<span class="dim">${t('tier.next', { name: L(TIERS[0]), n: Math.max(1, TIERS[0].min - best) })}</span>`;
      tierPill.title = t('tier.best', { t: fmtTime(best) });
    }
    const endlessChip = $('endless-chip');
    if (endlessChip) {
      endlessChip.classList.toggle('hidden', !save.endlessUnlocked);
      endlessChip.classList.toggle('on', !!save.endlessMode);
      endlessChip.textContent = save.endlessMode ? t('endless.chipOn') : t('endless.chipOff');
    }

    const st = getStage(save.selectedStage);
    const stLbl = $('stage-label');
    const stMult = $('stage-mult');
    if (stLbl) stLbl.textContent = `${st.icon} Stage ${st.num} · ${L(st)}${save.endlessMode && save.endlessUnlocked ? ' · ∞' : ''}`;
    if (stMult) {
      stMult.textContent = save.hyperMode
        ? `${t('stage.reward', { x: (Math.round(st.rewardMult * HYPER.rewardMult * 10) / 10) })}`
        : t('stage.reward', { x: st.rewardMult });
      stMult.classList.toggle('stage-hyper', !!save.hyperMode);
    }
    const hyperBadge = $('stage-hyper-badge');
    if (hyperBadge) hyperBadge.classList.toggle('hidden', !save.hyperMode);
    const bgEl = document.querySelector('.lobby-bg-layer');
    if (bgEl && st.lobbyBg) bgEl.style.backgroundImage = `url('${st.lobbyBg}')`;

    const h = HEROES[previewIdx];
    const unlocked = save.unlocked.includes(h.id);

    const rTag = $('hero-rarity');
    rTag.textContent = h.rarity;
    rTag.className = `rarity-tag rarity-${h.rarity}`;

    $('hero-name').textContent = L(h);
    $('hero-passive').textContent = L(h, 'passive');
    drawLobbyHero(unlocked);
    const previewCv = $('hero-preview-img');
    if (previewCv) previewCv.classList.toggle('locked', !unlocked);

    // v28: 로비에 '다음 해금 목표' 칩 1~2개만 노출 + 더보기 알림 점
    renderLobbyGoals(save);
    // v31: 🎨 전투력 배지 · 🎯 1줄 가이드 · 도크 레드닷
    renderPowerBadge();
    renderGuide(save);
    updateLobbyDots(save);
    updateLobbyCostume(save); // v32: 착용 코스튬 배지/테두리

    const langBtn = $('btn-lang');
    if (langBtn) langBtn.textContent = t('lobby.lang');
    const introLang = $('btn-intro-lang');
    if (introLang) introLang.textContent = t('intro.lang');
  }

  // ---------- v22: 로비 캐릭터 쇼케이스 (모찌 아트 캔버스) ----------
  let lobbyT = 0;
  let lobbyExpr = 'happy';
  let lobbyBlinkAt = 0;
  function drawLobbyHero(unlocked) {
    const cv = $('hero-preview-img');
    if (!cv || !cv.getContext) return;
    const h = HEROES[previewIdx];
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (HeroArt) HeroArt.renderHero(ctx, h, { expr: unlocked === false ? 'happy' : lobbyExpr, t: lobbyT, glow: true });
    cv.style.filter = unlocked === false
      ? 'grayscale(0.9) brightness(0.62)'
      : 'drop-shadow(0 10px 14px rgba(30,27,75,0.24))';
  }

  setInterval(() => {
    if (!HeroArt) return;
    if ($('lobby-ui').classList.contains('hidden')) return;
    lobbyT += 0.12;
    const now = performance.now();
    if (now > lobbyBlinkAt) {
      lobbyExpr = 'joy';
      if (now > lobbyBlinkAt + 260) { lobbyExpr = 'happy'; lobbyBlinkAt = now + 2600 + Math.random() * 2600; }
    }
    const save = getSave();
    drawLobbyHero(save.unlocked.includes(HEROES[previewIdx].id));
  }, 120);

  // ---------- 인트로 & 로비 버튼 ----------
  $('intro-screen').addEventListener('pointerdown', () => {
    SFX.playTrack('main');
  }, { once: true });

  $('btn-intro-start').onclick = () => {
    SFX.playLevelUp();
    SFX.playTrack('main');
    $('intro-screen').classList.add('hidden');
    $('lobby-ui').classList.remove('hidden');
    renderLobby(); // v31: 첫 로비 진입 시 전투력 배지·가이드 목표 처리
  };

  // v28: 로비 1층은 [영웅][강화][상점][BATTLE START] 4개만 — 나머지는 '더보기' 드로어로
  const btnMore = $('btn-open-more');
  if (btnMore) {
    btnMore.onclick = () => {
      SFX.playPop();
      openDrawer('more');
    };
  }

  // v31: 🎯 가이드 목표 배지 클릭 → 해당 화면으로 직행 / ✕ → 건너뛰기
  const guidePillEl = $('guide-pill');
  if (guidePillEl) {
    guidePillEl.onclick = (e) => {
      if (e && e.target && e.target.id === 'guide-skip') return;
      const save = getSave();
      const idx = guideStepIdx(save);
      if (idx < 0) return;
      SFX.playPop();
      GUIDE_STEPS[idx].route();
    };
    guidePillEl.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); guidePillEl.onclick(e); }
    };
    const guideSkipEl = $('guide-skip');
    if (guideSkipEl) {
      guideSkipEl.onclick = (e) => {
        e.stopPropagation();
        const save = getSave();
        save.guideSkipped = true;
        save.guideStep = GUIDE_STEPS.length;
        persist();
        SFX.playPop();
        renderLobby();
      };
    }
  }

  // hero drawer에서 쓰는 영웅 강화 수량 계산 (v31: +1 / +10 / 최대)
  const heroUpgCost = (lv, n) => {
    let c = 0;
    for (let i = 0; i < n; i++) c += (lv + i) * 100;
    return c;
  };
  const heroUpgAffordable = (lv, coins) => {
    let n = 0, c = 0;
    while (c + (lv + n) * 100 <= coins) { c += (lv + n) * 100; n++; }
    return n;
  };
  function pickQty(qty, room, affordable) {
    if (qty === 'max') return Math.min(room, affordable);
    const want = qty === '10' ? 10 : 1;
    return Math.min(want, room, affordable);
  }
  // v31: 영웅 강화 — 수량(qty)만큼 한 번에 (코인 부족 시 가능한 만큼만)
  function upgradeSelectedHero(n) {
    const save = getSave();
    const h = HEROES[previewIdx];
    const lv = save.heroLevels[h.id] || 1;
    const count = Math.max(0, n || 1);
    const cost = heroUpgCost(lv, count);
    if (count < 1 || save.coins < cost) {
      alert(t('hero.needCoins', { n: lv * 100 }));
      return 0;
    }
    const prev = powerOf(save);
    save.coins -= cost;
    save.heroLevels[h.id] = lv + count;
    persist();
    SFX.playLevelUp();
    refreshPower(prev);
    renderLobby();
    return count;
  }

  // 언어 전환 (브라우저 언어 자동 감지 + 로비 버튼)
  const onLangToggle = () => {
    I18N.toggle();
    applyStaticText();
  };
  const btnLang = $('btn-lang');
  if (btnLang) btnLang.onclick = onLangToggle;
  const btnIntroLang = $('btn-intro-lang');
  if (btnIntroLang) btnIntroLang.onclick = onLangToggle;

  window.addEventListener('langchange', () => {
    applyStaticText();
    applyAdSlotLabels();
    renderLobby();
    if (activeScene && activeScene.scene && activeScene.scene.isActive()) activeScene.updateHUD();
    if (!$('drawer-modal').classList.contains('hidden') && currentDrawerTab) {
      openDrawer(currentDrawerTab);
    }
  });

  // ---------- 드로어 (뽑기 / 상점 / 성장 / 패스) ----------
  function openDrawer(tab) {
    const save = getSave();
    clearSeasonTimer();
    if (tab === 'vip' || tab === 'pass' || tab === 'passbundle') { shopTab = 'passbundle'; tab = 'shop'; }
    if (tab === 'gems') { shopTab = 'gems'; tab = 'shop'; }
    const modal = $('drawer-modal');
    const title = $('drawer-title');
    const body = $('drawer-body');
    currentDrawerTab = tab;
    modal.classList.remove('hidden');
    // v18 UI 다이어트: 진입점만 통합 (상점 ← 광고제거·VIP·패스 / 기록 ← 퀘스트·도감·비밀)
    if (tab === 'quest' || tab === 'codex' || tab === 'secret') { recordTab = tab; tab = 'records'; }
    // v32: 랭킹 · 코스튬 · 시즌 패스 드로어
    if (tab === 'ranking') {
      title.textContent = t('drawer.rankingTitle');
      renderRanking(save, body);
      return;
    }
    if (tab === 'costumes') {
      title.textContent = t('drawer.costumesTitle');
      renderCostumes(save, body);
      return;
    }
    if (tab === 'seasonpass') {
      title.textContent = t('drawer.passTitle');
      renderSeasonPass(save, body);
      return;
    }
    if (tab === 'records') {
      title.textContent = t('drawer.recordsTitle');
      renderRecords(save, body);
      return;
    }
    if (tab === 'shop') {
      title.textContent = t('drawer.shopTitle');
      renderShop(save, body);
      return;
    }
    if (tab === 'more') {
      title.textContent = t('drawer.moreTitle');
      renderMore(save, body);
      return;
    }
    if (tab === 'menu') {
      title.textContent = t('drawer.menuTitle');
      renderMenu(body);
      return;
    }


    if (tab === 'gacha') {
      title.textContent = t('drawer.gachaTitle');
      renderGacha(save, body);
    } else if (tab === 'heroes') {
      title.textContent = t('drawer.heroesTitle', { n: save.unlocked.length, total: HEROES.length });
      renderHeroes(save, body);
    } else if (tab === 'stages') {
      title.textContent = t('drawer.stagesTitle');
      const hyperOn = !!save.hyperMode;
      const endlessOn = !!save.endlessMode && !!save.endlessUnlocked;
      const endlessRow = save.endlessUnlocked
        ? `<div class="hyper-row endless-row">
            <div>
              <div style="font-size:15px;">${t('endless.title')}</div>
              <small>${t('endless.desc')}</small>
            </div>
            <button class="hyper-switch ${endlessOn ? 'on' : ''}" id="btn-endless-toggle">${endlessOn ? t('endless.on') : t('endless.off')}</button>
          </div>`
        : `<div class="hyper-row locked-row">
            <div>
              <div style="font-size:15px;">🔒 ${t('endless.title')}</div>
              <small>${t('endless.locked')}</small>
            </div>
          </div>`;
      body.innerHTML = `
        <div class="hyper-row">
          <div>
            <div style="font-size:15px;">${t('stages.hyperTitle')}</div>
            <small>${t('stages.hyperDesc')}</small>
          </div>
          <button class="hyper-switch ${hyperOn ? 'on' : ''}" id="btn-hyper-toggle">${hyperOn ? t('stages.hyperOn') : t('stages.hyperOff')}</button>
        </div>
      ` + endlessRow + STAGES.map((st) => {
        const unlocked = save.unlockedStages.includes(st.id);
        const selected = save.selectedStage === st.id;
        const cleared = (save.clearedStages || []).includes(st.id);
        const qc = quickClearInfo(save);
        const qcEmpty = qc.left <= 0 && qc.tickets <= 0;
        const state = unlocked ? t('stages.unlocked') : L(st, 'unlockText');
        return `
          <div class="pick-card ${selected ? 'on' : ''} ${unlocked ? '' : 'locked'}">
            <div class="shop-row">
              <div>
                <h4 class="pick-title">${st.icon} Stage ${st.num} · ${L(st)}<span class="st-dur">⏱ ${t('stage.durBadge', { m: Math.round((st.clearTime || 120) / 60) })}</span>${cleared ? `<span class="st-cleared">${t('qc.clearedTag')}</span>` : ''}</h4>
                <p class="pick-desc">${L(st, 'desc')}</p>
                <p class="pick-gimmick">${t('stage.gimmickTag', { name: L(st, 'gimmickName') })}</p>
                <p class="pick-desc dim">${L(st, 'gimmickDesc')}</p>
                <p class="pick-meta">${t('stages.enemy', { e: st.enemyMult, r: st.rewardMult, state })} · ${t('stage.clearInfo', { t: fmtTime(st.clearTime || 120) })}</p>
              </div>
              <div class="st-actions">
                ${unlocked
                  ? `<button class="btn-cartoon ${selected ? 'btn-mint' : 'btn-blue'} st-pick" data-id="${st.id}">${selected ? t('stages.selected') : t('stages.pick')}</button>`
                  : `<button class="btn-cartoon btn-yellow st-unlock" data-id="${st.id}" data-cost="${st.skipGems}">${t('stages.skip', { g: st.skipGems })}</button>`
                }
                ${unlocked && cleared ? `<button class="st-qc${qcEmpty ? ' empty' : ''}" data-id="${st.id}" type="button">${t('qc.btn')}<small>${qc.left > 0 ? t('qc.left', { n: qc.left }) : `⚡${qc.tickets}`}</small></button>` : ''}
              </div>
            </div>
          </div>
        `;
      }).join('');
      $('btn-hyper-toggle').onclick = () => {
        save.hyperMode = !save.hyperMode;
        persist();
        SFX.playPop();
        renderLobby();
        openDrawer('stages');
      };
      const endToggle = $('btn-endless-toggle');
      if (endToggle) {
        endToggle.onclick = () => {
          save.endlessMode = !save.endlessMode;
          persist();
          SFX.playFever();
          renderLobby();
          openDrawer('stages');
        };
      }
      body.querySelectorAll('.st-pick').forEach((b) => {
        b.onclick = () => {
          save.selectedStage = b.dataset.id;
          persist(); SFX.playPop(); renderLobby(); openDrawer('stages');
        };
      });
      body.querySelectorAll('.st-unlock').forEach((b) => {
        b.onclick = () => {
          const cost = Number(b.dataset.cost);
          if (save.gems < cost) return alert(t('stages.needGems', { g: cost }));
          save.gems -= cost;
          save.unlockedStages.push(b.dataset.id);
          save.selectedStage = b.dataset.id;
          persist(); SFX.playFever(); renderLobby(); openDrawer('stages');
        };
      });
      // v32: ⚡ 빠른 색칠 — 이미 클리어한 스테이지를 1탭으로
      body.querySelectorAll('.st-qc').forEach((b) => {
        b.onclick = () => { SFX.playPop(); doQuickClear(b.dataset.id); };
      });
    } else if (tab === 'upgrade') {
      title.textContent = t('drawer.upgradeTitle');
      renderUpgrade(save, body);
    }
  }

  // ================= v31: 뽑기 UX · 원탭 정비 · 강화 수량 =================
  // ---------- 뽑기 (천장 게이지 · 1회/10회/최대 · 연출 스킵 기본 ON) ----------
  const RARITY_RANK = { COMMON: 0, RARE: 1, EPIC: 2, LEGENDARY: 3 };
  // 1회 100 · 10회 묶음마다 10% 할인(900) · 최대는 보유 보석 한도(최대 100회)
  const gachaCostFor = (n) => Math.floor(n / 10) * 900 + (n % 10) * 100;
  const gachaMaxCount = (save) => Math.max(0, Math.min(100, Math.floor((save.gems || 0) / 100)));
  function groupGachaResults(results) {
    const map = new Map();
    results.forEach((r) => {
      const e = map.get(r.hero.id) || { hero: r.hero, count: 0, isNew: false };
      e.count++;
      if (r.isNew) e.isNew = true;
      map.set(r.hero.id, e);
    });
    return [...map.values()].sort((a, b) => RARITY_RANK[b.hero.rarity] - RARITY_RANK[a.hero.rarity] || b.count - a.count);
  }
  function gachaResultCards(items, big) {
    return items.map((e) => {
      const burst = e.isNew || e.hero.rarity === 'LEGENDARY' || e.hero.rarity === 'EPIC';
      return `<div class="gacha-res-item r-${e.hero.rarity}${burst ? ' burst' : ''}${big ? ' big' : ''}">
        <i class="gr-ring"></i>
        <img src="${e.hero.img}" alt="" />
        ${e.isNew ? `<b class="gr-new">${t('gacha.newBadge')}</b>` : ''}
        ${e.count > 1 ? `<b class="gr-count">${t('gacha.dupX', { n: e.count })}</b>` : ''}
        <span class="gr-name">${L(e.hero)}</span>
      </div>`;
    }).join('');
  }
  function renderGachaResult() {
    if (!gachaLast) return '';
    const items = groupGachaResults(gachaLast.results);
    const { newCount, dupCount, coinGain, powerDelta, pullCount } = gachaLast;
    const s1 = powerDelta > 0
      ? t('gacha.summary', { n: newCount, d: fmtPowerFull(powerDelta) })
      : t('gacha.summaryNoDelta', { n: newCount });
    const s2 = dupCount > 0 ? `<span class="gr-coins">${t('gacha.summaryCoins', { n: dupCount, c: coinGain })}</span>` : '';
    return `<div class="gacha-result" id="gacha-result-box">
      <div class="gacha-result-head"><b>🎁 ${t('gacha.resultTitle')} <em>×${pullCount}</em></b></div>
      <div class="gacha-summary"><span class="gr-newsum">${s1}</span>${s2}</div>
      <div class="gacha-res-grid">${gachaResultCards(items)}</div>
    </div>`;
  }
  function renderGacha(save, body) {
    const p = Math.max(0, Math.min(29, Number(save.pity) || 0));
    const left = 30 - p;
    const skip = save.gachaSkip !== false;
    const mc = gachaMaxCount(save);
    const cMax = mc > 0 ? gachaCostFor(mc) : 0;
    const gems = save.gems || 0;
    body.innerHTML = `
      <div class="gacha-head">
        <img src="assets/chars/hero_aurora.png" alt="" />
        <div class="gh-text">
          <b>${t('gacha.heroLine')}</b>
          <small>${t('gacha.dup')}</small>
        </div>
      </div>
      <div class="pity-box" id="pity-box">
        <div class="pity-head"><span>🏆 ${t('gacha.pityTitle')}</span><b id="pity-count">${t('gacha.pityGauge', { p })}</b></div>
        <div class="pity-bar"><i id="pity-fill" style="width:${Math.round((p / 30) * 100)}%"></i></div>
        <div class="pity-sub" id="pity-sub">${left <= 1 ? t('gacha.pityReady') : t('gacha.pityLeft', { left })}</div>
      </div>
      <div class="gacha-controls">
        <button class="skip-toggle ${skip ? 'on' : ''}" id="gacha-skip-toggle" type="button">
          <i class="st-dot"></i><span>${skip ? t('gacha.skipOn') : t('gacha.skipOff')}</span>
        </button>
        <span class="gem-now">💎 <b id="gacha-gem-now">${gems.toLocaleString()}</b></span>
      </div>
      <div class="gacha-btns">
        <button class="gacha-pull g1" id="gacha-1" type="button" ${gems < 100 ? 'disabled' : ''}>
          <b>${t('gacha.one')}</b><small>${t('gacha.perPull', { cost: 100 })}</small>
        </button>
        <button class="gacha-pull g10" id="gacha-ten" type="button" ${gems < 900 ? 'disabled' : ''}>
          <b>${t('gacha.ten')}</b><small>${t('gacha.perPull', { cost: 900 })}</small>
        </button>
        <button class="gacha-pull gmax" id="gacha-max" type="button" ${mc < 1 ? 'disabled' : ''}>
          <b>${t('gacha.maxBtn')}</b><small>${mc > 0 ? `${t('gacha.maxN', { n: mc })} · ${t('gacha.perPull', { cost: cMax })}` : t('gacha.perPull', { cost: 100 })}</small>
        </button>
      </div>
      ${gems < 100 ? `<p class="gacha-warn">${t('gacha.needShort', { cost: 100 })}</p>` : ''}
      ${renderGachaResult()}
      <p class="gacha-rate">${t('gacha.rateShort')}</p>
      ${renderGachaAdSlot(save)}
    `;
    const st = $('gacha-skip-toggle');
    if (st) st.onclick = () => {
      save.gachaSkip = !(save.gachaSkip !== false);
      persist();
      SFX.playPop();
      renderGacha(save, body);
    };
    const b1 = $('gacha-1');
    if (b1) b1.onclick = () => runGacha(1, 100, body);
    const b10 = $('gacha-ten');
    if (b10) b10.onclick = () => runGacha(10, 900, body);
    const bm = $('gacha-max');
    if (bm) bm.onclick = () => {
      const n = gachaMaxCount(save);
      if (n < 1) return alert(t('gacha.need', { cost: 100 }));
      runGacha(n, gachaCostFor(n), body);
    };
    // v32: 보상형 광고 슬롯 ③ — 무료 뽑기 1회/일 (Safe Mode 에서는 미리보기)
    const gAd = $('btn-gacha-ad');
    if (gAd) gAd.onclick = () => handleFreeAdGacha(body);
  }

  // ---------- 영웅 드로어 (추천 장착 · 일괄 합성 · +1/+10/최대 강화) ----------
  function mergePlanFor(save, includeHigh) {
    const plan = [];
    HEROES.forEach((h) => {
      if (!(save.unlocked || []).includes(h.id)) return;
      const high = h.rarity === 'EPIC' || h.rarity === 'LEGENDARY';
      if (high && !includeHigh) return;
      const d = Number((save.dupes || {})[h.id]) || 0;
      const gain = Math.floor(d / 2);
      if (gain < 1) return;
      const lv = save.heroLevels[h.id] || 1;
      plan.push({ hero: h, dupes: d, gain, from: lv, to: lv + gain });
    });
    return plan;
  }
  function qtySegHtml(id, cur, small) {
    return `<div class="qty-seg${small ? ' sm' : ''}" id="${id}">
      ${[['1', '+1'], ['10', '+10'], ['max', t('gacha.maxBtn')]].map(([q, lab]) =>
        `<button class="qty-btn ${cur === q ? 'on' : ''}" data-q="${q}" type="button">${lab}</button>`).join('')}
    </div>`;
  }
  function renderHeroes(save, body) {
    const selH = HEROES.find((h) => h.id === save.selectedHero) || HEROES[0];
    const selLv = save.heroLevels[selH.id] || 1;
    const afford = heroUpgAffordable(selLv, save.coins);
    const want = pickQty(heroQty, 99, afford);
    const showN = want > 0 ? want : (heroQty === 'max' ? 1 : (heroQty === '10' ? 10 : 1));
    const hCost = heroUpgCost(selLv, showN);
    const actBar = `<div class="hero-act-bar">
        <button class="btn-cartoon btn-mint act-auto" id="btn-auto-equip" type="button">${t('hero.autoEquip')}</button>
        <button class="btn-cartoon btn-yellow act-merge" id="btn-batch-merge" type="button">${t('hero.merge')}</button>
      </div>`;
    const upgRow = `<div class="hero-upg-row v31">
        <div class="hur-top">
          <span class="hur-name">🦸 ${L(selH)} <b>Lv.${selLv}</b></span>
          ${qtySegHtml('hero-qty', heroQty, true)}
        </div>
        <button class="btn-cartoon btn-yellow hur-buy${want > 0 ? '' : ' short'}" id="btn-hero-upg" type="button">
          ${t('hero.mergeGain', { a: selLv, b: selLv + showN })} · 🪙 ${hCost.toLocaleString()}
        </button>
      </div>`;
    body.innerHTML = actBar + upgRow + `<div class="hero-grid">` +
      HEROES.map((h, idx) => {
        const unlocked = save.unlocked.includes(h.id);
        const selected = save.selectedHero === h.id;
        const lv = save.heroLevels[h.id] || 1;
        const dup = Number((save.dupes || {})[h.id]) || 0;
        return `
          <div class="card-box hero-card${selected ? ' sel' : ''}">
            ${dup > 0 ? `<div class="hero-dupe">${t('gacha.dupX', { n: dup })}</div>` : ''}
            <div class="rarity-tag rarity-${h.rarity}" style="display:inline-block;margin-bottom:4px;">${h.rarity}</div>
            <canvas class="hero-card-cv${unlocked ? '' : ' locked'}" width="256" height="256" data-idx="${idx}"></canvas>
            <div style="font-size:13px;font-weight:700;margin:4px 0 2px;">${L(h)}</div>
            <div style="font-size:11px;color:#64748b;margin-bottom:2px;">${WEAPONS[h.startWeapon].icon} ${L(WEAPONS[h.startWeapon])}</div>
            <div class="hero-perk-line">${t(`perk.${h.id}`)}</div>
            ${unlocked
              ? `<button class="btn-cartoon ${selected ? 'btn-mint' : 'btn-blue'} hero-pick-btn" data-idx="${idx}" type="button" style="width:100%;padding:6px 8px;font-size:12px;">${selected ? t('hero.selected', { lv }) : t('hero.pick', { lv })}</button>`
              : `<button class="btn-cartoon btn-yellow hero-gacha-btn" type="button" style="width:100%;padding:6px 8px;font-size:12px;">${t('hero.gacha')}</button>`
            }
          </div>
        `;
      }).join('') + `</div>`;
    body.querySelectorAll('.hero-card-cv').forEach((cv) => {
      const h = HEROES[Number(cv.dataset.idx)];
      if (HeroArt && cv.getContext) HeroArt.renderHero(cv.getContext('2d'), h, { expr: 'happy', t: Number(cv.dataset.idx) * 0.7 });
    });
    const hq = $('hero-qty');
    if (hq) hq.querySelectorAll('.qty-btn').forEach((b) => {
      b.onclick = () => { heroQty = b.dataset.q; SFX.playPop(); renderHeroes(save, body); };
    });
    const heroUpgBtn = $('btn-hero-upg');
    if (heroUpgBtn) heroUpgBtn.onclick = () => {
      const lv = save.heroLevels[selH.id] || 1;
      const affordNow = heroUpgAffordable(lv, save.coins);
      const n = pickQty(heroQty, 99, affordNow);
      if (n < 1) { upgradeSelectedHero(0); return; }
      upgradeSelectedHero(n);
      renderHeroes(save, body);
    };
    const autoBtn = $('btn-auto-equip');
    if (autoBtn) autoBtn.onclick = () => {
      const prev = powerOf(save);
      const best = bestHeroFor(save);
      const changed = best.id !== save.selectedHero;
      save.autoEquipUsed = true;
      save.selectedHero = best.id;
      previewIdx = HEROES.findIndex((h) => h.id === best.id);
      persist();
      if (changed) SFX.playLevelUp(); else SFX.playPop();
      showToast(t(changed ? 'hero.autoEquipDone' : 'hero.autoEquipAlready'));
      refreshPower(prev);
      renderLobby();
      renderHeroes(save, body);
    };
    const mergeBtn = $('btn-batch-merge');
    if (mergeBtn) mergeBtn.onclick = () => { SFX.playPop(); renderMergePreview(save, body); };
    body.querySelectorAll('.hero-pick-btn').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.idx);
        const prev = powerOf(save);
        previewIdx = idx;
        save.selectedHero = HEROES[idx].id;
        persist();
        SFX.playBoing();
        refreshPower(prev);
        renderLobby();
        $('drawer-modal').classList.add('hidden');
      };
    });
    body.querySelectorAll('.hero-gacha-btn').forEach((b) => {
      b.onclick = () => openDrawer('gacha');
    });
  }
  function renderMergePreview(save, body) {
    const plan = mergePlanFor(save, mergeIncludeHigh);
    const highLocked = HEROES.reduce((a, h) => {
      if (h.rarity !== 'EPIC' && h.rarity !== 'LEGENDARY') return a;
      if (!(save.unlocked || []).includes(h.id)) return a;
      const d = Number((save.dupes || {})[h.id]) || 0;
      return a + Math.floor(d / 2);
    }, 0);
    const totalGain = plan.reduce((a, p) => a + p.gain, 0);
    const lockNote = mergeIncludeHigh
      ? t('hero.mergeHigh')
      : `${t('hero.mergeHighLocked')}${highLocked > 0 ? ` · +${highLocked} Lv` : ''}`;
    body.innerHTML = `
      <div class="merge-box" id="merge-box">
        <h3 class="merge-title">${t('hero.mergeTitle')}</h3>
        <p class="merge-desc">${t('hero.mergeDesc')}</p>
        ${plan.length ? `<div class="merge-list">${plan.map((p) => `<div class="merge-row">
            <span class="mr-ico">${p.hero.rarity === 'LEGENDARY' ? '👑' : p.hero.rarity === 'EPIC' ? '💜' : p.hero.rarity === 'RARE' ? '💙' : '🤍'}</span>
            <div class="mr-info"><b>${L(p.hero)}</b><small>${t('hero.mergeDupes', { n: p.dupes })} · ${t('hero.mergeGain', { a: p.from, b: p.to })}</small></div>
            <b class="mr-gain">+${p.gain} Lv</b>
          </div>`).join('')}</div>` : `<div class="merge-none">${t('hero.mergeNone')}</div>`}
        <button class="merge-high-toggle ${mergeIncludeHigh ? 'on' : ''}" id="merge-high-toggle" type="button">
          <i class="st-dot"></i><span>${t('hero.mergeHigh')}</span>
        </button>
        <small class="merge-lock-note">${lockNote}</small>
        <div class="merge-actions">
          <button class="btn-cartoon btn-pink" id="btn-merge-confirm" type="button" ${totalGain < 1 ? 'disabled' : ''}>${totalGain > 0 ? t('hero.mergeConfirm', { lv: totalGain }) : t('hero.mergeNone')}</button>
          <button class="btn-ghost" id="btn-merge-cancel" type="button">${t('hero.mergeCancel')}</button>
        </div>
      </div>`;
    $('merge-high-toggle').onclick = () => { mergeIncludeHigh = !mergeIncludeHigh; SFX.playPop(); renderMergePreview(save, body); };
    $('btn-merge-cancel').onclick = () => { SFX.playPop(); renderHeroes(save, body); };
    const cf = $('btn-merge-confirm');
    if (cf) cf.onclick = () => {
      const planNow = mergePlanFor(save, mergeIncludeHigh);
      const gainNow = planNow.reduce((a, p) => a + p.gain, 0);
      if (gainNow < 1) return;
      const prev = powerOf(save);
      planNow.forEach((p) => {
        save.heroLevels[p.hero.id] = p.to;
        save.dupes[p.hero.id] = Math.max(0, (save.dupes[p.hero.id] || 0) - p.gain * 2);
      });
      persist();
      SFX.playEvolve();
      showToast(t('hero.mergeDone', { lv: gainNow }));
      refreshPower(prev);
      renderLobby();
      renderHeroes(save, body);
    };
  }

  // ---------- 연구소 강화 (+1 / +10 / 최대) ----------
  const upgCost = (it, lv, n) => {
    let c = 0;
    for (let i = 0; i < n; i++) c += it.base + (lv + i) * it.step;
    return c;
  };
  const upgAffordable = (it, lv, coins) => {
    let n = 0, c = 0;
    while (lv + n < it.max) {
      const sc = it.base + (lv + n) * it.step;
      if (c + sc > coins) break;
      c += sc;
      n++;
    }
    return n;
  };
  function renderUpgrade(save, body) {
    const items = UPGRADES;
    const totalLv = items.reduce((acc, it) => acc + (save.upgrades[it.k] || 0), 0);
    body.innerHTML = `
      <div class="shop-row" style="margin-bottom:10px;padding:0 2px;">
        <div style="font-size:12.5px;color:#8b97a8;">${t('upgrade.total', { n: totalLv })}</div>
        <button class="btn-ghost" id="btn-reset-upg" type="button" style="padding:6px 12px;font-size:11.5px;">${t('upgrade.reset')}</button>
      </div>
      <div class="qty-row">
        <span class="qty-label">${t('upg.qtyLabel')}</span>
        ${qtySegHtml('upg-qty', upgQty, false)}
      </div>
      ${items.map((it) => {
        const lv = save.upgrades[it.k] || 0;
        const isMax = lv >= it.max;
        const room = it.max - lv;
        const afford = upgAffordable(it, lv, save.coins);
        const want = isMax ? 0 : pickQty(upgQty, room, afford);
        const showN = want > 0 ? want : (upgQty === 'max' ? room : (upgQty === '10' ? Math.min(10, room) : 1));
        const cost = isMax ? 0 : upgCost(it, lv, showN);
        return `
          <div class="pick-card">
            <div class="shop-row">
              <div>
                <h4 class="pick-title">${it.icon} ${L(it)} <span style="color:#a5b4fc;font-weight:400;">${t('upgrade.lv', { lv, max: it.max })}</span></h4>
                <p class="pick-desc">${L(it, 'desc')}</p>
              </div>
              <button class="btn-cartoon ${isMax ? 'btn-mint' : 'btn-yellow'} upg-btn${isMax || want > 0 ? '' : ' short'}" data-k="${it.k}" type="button" ${isMax ? 'disabled' : ''}>
                ${isMax ? t('upgrade.max') : `<span class="ub-gain">+${showN} Lv</span><span class="ub-cost">🪙 ${cost.toLocaleString()}</span>`}
              </button>
            </div>
          </div>
        `;
      }).join('')}
    `;
    $('btn-reset-upg').onclick = () => {
      let refund = 0;
      items.forEach((it) => {
        const lv = save.upgrades[it.k] || 0;
        for (let i = 0; i < lv; i++) refund += it.base + i * it.step;
      });
      if (refund === 0) return alert(t('upgrade.resetNone'));
      if (!confirm(t('upgrade.resetAsk', { n: refund }))) return;
      const prev = powerOf(save);
      items.forEach((it) => { save.upgrades[it.k] = 0; });
      save.coins += refund;
      persist();
      SFX.playGem();
      refreshPower(prev);
      renderLobby();
      renderUpgrade(save, body);
    };
    const uq = $('upg-qty');
    if (uq) uq.querySelectorAll('.qty-btn').forEach((b) => {
      b.onclick = () => { upgQty = b.dataset.q; SFX.playPop(); renderUpgrade(save, body); };
    });
    body.querySelectorAll('.upg-btn').forEach((b) => {
      b.onclick = () => {
        const it = items.find((x) => x.k === b.dataset.k);
        if (!it) return;
        const lv = save.upgrades[it.k] || 0;
        const room = it.max - lv;
        const afford = upgAffordable(it, lv, save.coins);
        const n = pickQty(upgQty, room, afford);
        if (n < 1) return alert(t('upgrade.needCoins'));
        const cost = upgCost(it, lv, n);
        const prev = powerOf(save);
        save.coins -= cost;
        save.upgrades[it.k] = lv + n;
        persist();
        SFX.playLevelUp();
        refreshPower(prev);
        renderLobby();
        renderUpgrade(save, body);
      };
    });
  }
  // ---------- v18: 통합 드로어 (상점 · 기록 · 메뉴) ----------
  function segBar(items, active) {
    return `<div class="seg-bar">${items.map((it) =>
      `<button class="seg-btn ${it.id === active ? 'on' : ''}" data-seg="${it.id}">${it.label}</button>`).join('')}</div>`;
  }
  function bindSeg(body, onPick) {
    body.querySelectorAll('.seg-btn').forEach((b) => {
      b.onclick = () => { SFX.playPop(); onPick(b.dataset.seg); };
    });
  }

  // v19: 결제 어댑터 경유 (BILLING_LIVE=false 이면 기존처럼 무료 체험으로 즉시 성공)
  async function tryPurchase(sku) {
    const res = Billing ? await Billing.purchase(sku) : { ok: true, simulated: true };
    if (!res || !res.ok) {
      SFX.playHit();
      showToast(t('shop.purchaseFail'));
      return false;
    }
    return true;
  }

  function renderShop(save, body) {
    const seg = segBar([
      { id: 'passbundle', label: t('shop.tabPassBundle') },
      { id: 'gems', label: t('shop.tabGems') },
    ], shopTab);

    if (shopTab === 'passbundle') {
      const tiers = [
        { req: 15, label: I18N.isEn ? 'Paint 15% in total' : '누적 색칠 15%', reward: '💎 100', gems: 100, coins: 0 },
        { req: 35, label: I18N.isEn ? 'Paint 35% in total' : '누적 색칠 35%', reward: '🪙 300', gems: 0, coins: 300 },
        { req: 60, label: I18N.isEn ? 'Paint 60% in total' : '누적 색칠 60%', reward: '💎 250', gems: 250, coins: 0 },
      ];
      const cosmetics = [
        { icon: '👗', name: t('cosmetic.skin'), desc: t('cosmetic.skinDesc') },
        { icon: '✨', name: t('cosmetic.fx'), desc: t('cosmetic.fxDesc') },
        { icon: '🏞️', name: t('cosmetic.theme'), desc: t('cosmetic.themeDesc') },
        { icon: '📌', name: t('cosmetic.preset'), desc: t('cosmetic.presetDesc') },
      ];
      const claimables = tiers.map((tier, idx) => ({ tier, idx })).filter(({ tier, idx }) => save.bestPaint >= tier.req && !save.passClaims.includes(idx));
      body.innerHTML = seg + `
        <div class="shop-notice"><b>${t('shop.notice')}</b><span>${t('shop.noticeSub')}</span></div>
        <div class="claim-all-row">
          <h4 class="pick-title" style="margin:8px 2px 4px;">${t('shop.passTitle')}</h4>
          ${claimables.length ? `<button class="btn-cartoon btn-mint claim-all-btn" id="btn-pass-claim-all" type="button">${t('pass.claimAll', { n: claimables.length })}</button>` : ''}
        </div>
        <p class="modal-sub">${t('pass.sub', { p: save.bestPaint })}</p>
        ${tiers.map((tier, idx) => {
          const ok = save.bestPaint >= tier.req;
          const claimed = save.passClaims.includes(idx);
          return `<div class="pick-card ${claimed ? 'locked' : ''}">
            <div class="shop-row">
              <div><h4 class="pick-title">${tier.label}</h4><p class="pick-desc">${t('pass.reward', { reward: tier.reward })}</p></div>
              <button class="btn-cartoon ${ok && !claimed ? 'btn-mint' : ''} pass-claim" data-idx="${idx}" ${!ok || claimed ? 'disabled' : ''}>${claimed ? t('pass.claimed') : ok ? t('pass.claim') : t('pass.locked')}</button>
            </div>
          </div>`;
        }).join('')}
        <h4 class="pick-title" style="margin:16px 2px 8px;">${t('shop.bundleTitle')}</h4>
        <div class="card-box">
          <div class="shop-row">
            <div>
              <h4 class="pick-title">${t('shop.noAdsTitle')}</h4>
              <p class="pick-desc">${t('shop.noAdsDesc')}</p>
            </div>
            <button class="btn-cartoon ${save.noAdsBoost ? 'btn-mint' : 'btn-pink'}" id="buy-noads-boost" ${save.noAdsBoost ? 'disabled' : ''}>${save.noAdsBoost ? t('shop.noAdsApplied') : t('shop.trialFree')}</button>
          </div>
        </div>
        <div class="card-box">
          <div class="shop-row">
            <div>
              <h4 class="pick-title">${t('shop.starterTitle')}</h4>
              <p class="pick-desc">${t('shop.starterDesc')}</p>
            </div>
            <button class="btn-cartoon btn-blue" id="buy-starter" ${save.starterClaimed ? 'disabled' : ''}>${save.starterClaimed ? t('shop.starterDone') : t('shop.trialFree')}</button>
          </div>
        </div>
        <h4 class="pick-title" style="margin:16px 2px 8px;">${t('shop.cosmeticTitle')}</h4>
        <div class="cosmetic-grid">
          ${cosmetics.map((c) => `<div class="cosmetic-slot">
            <span class="cs-ico">${c.icon}</span>
            <b>${c.name}</b>
            <small>${c.desc}</small>
            <em>${t('shop.cosmeticSoon')}</em>
          </div>`).join('')}
        </div>`;
      body.querySelectorAll('.pass-claim').forEach((b) => {
        b.onclick = () => {
          const tier = tiers[Number(b.dataset.idx)];
          save.gems += tier.gems;
          save.coins += tier.coins;
          save.passClaims.push(Number(b.dataset.idx));
          persist();
          SFX.playFever();
          renderLobby();
          renderShop(save, body);
        };
      });
      const passAll = $('btn-pass-claim-all');
      if (passAll) passAll.onclick = () => {
        const pending = tiers.map((tier, idx) => ({ tier, idx })).filter(({ tier, idx }) => save.bestPaint >= tier.req && !save.passClaims.includes(idx));
        if (!pending.length) return;
        pending.forEach(({ tier, idx }) => {
          save.gems += tier.gems;
          save.coins += tier.coins;
          save.passClaims.push(idx);
        });
        persist();
        SFX.playFever();
        showToast(t('pass.claimAllDone', { n: pending.length }));
        renderLobby();
        renderShop(save, body);
      };
      if (!save.noAdsBoost) {
        $('buy-noads-boost').onclick = async () => {
          if (!(await tryPurchase('no_ads_boost'))) return;
          save.noAdsBoost = true;
          save.gems += 300;
          save.shopCount = (save.shopCount || 0) + 1;
          persist();
          SFX.playEvolve();
          renderLobby();
          renderShop(save, body);
          showToast(t('shop.trialApplied'));
        };
      }
      if (!save.starterClaimed) {
        $('buy-starter').onclick = async () => {
          if (!(await tryPurchase('starter_bundle'))) return;
          save.gems += 500;
          save.coins += 1000;
          save.starterClaimed = true;
          save.shopCount = (save.shopCount || 0) + 1;
          persist();
          SFX.playFever();
          renderLobby();
          renderShop(save, body);
          showToast(t('shop.trialApplied'));
        };
      }
    } else {
      const firstTag = save.firstChargeUsed ? '' : ` <span style="color:#ff2a78;">${t('shop.firstDouble')}</span>`;
      const gemMult = save.firstChargeUsed ? 1 : 2;
      const usedPacks = save.trialPacks || [];
      const gemBtn = (sku, base, price, cls) => {
        const used = usedPacks.includes(sku);
        return `<button class="btn-cartoon ${used ? 'btn-mint' : cls} shop-gem-btn" data-sku="${sku}" data-gems="${base * gemMult}" ${used ? 'disabled' : ''} style="padding:12px 4px;font-size:13px;">${used ? `✓<br><small style="font-size:9.5px;opacity:.75;">${t('shop.trialUsed')}</small>` : `💎 ${base * gemMult}<br><small style="font-size:9.5px;opacity:.75;">${price}</small>`}</button>`;
      };
      body.innerHTML = seg + `
        <div class="shop-notice"><b>${t('shop.notice')}</b><span>${t('shop.noticeSub')}</span></div>
        <div class="card-box">
          <h4 class="pick-title" style="margin-bottom:12px;">${t('shop.gemTitle', { tag: firstTag })}</h4>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
            ${gemBtn('gems_300', 300, '₩1,500', 'btn-blue')}
            ${gemBtn('gems_1000', 1000, '₩4,900', 'btn-pink')}
            ${gemBtn('gems_3000', 3000, '₩11,900', 'btn-yellow')}
          </div>
        </div>
        <div class="card-box">
          <div class="shop-row">
            <div>
              <h4 class="pick-title">${t('shop.vaultTitle')}</h4>
              <p class="pick-desc">${t('shop.vaultDesc')}</p>
            </div>
            <button class="btn-cartoon btn-yellow" id="buy-coins">${t('shop.vaultBtn')}</button>
          </div>
        </div>`;
      body.querySelectorAll('.shop-gem-btn').forEach((btn) => {
        btn.onclick = async () => {
          const sku = btn.dataset.sku || 'gems_300';
          if ((save.trialPacks || []).includes(sku)) return;
          if (!(await tryPurchase(sku))) return;
          save.gems += Number(btn.dataset.gems);
          save.trialPacks = save.trialPacks || [];
          save.trialPacks.push(sku);
          save.firstChargeUsed = true;
          save.shopCount = (save.shopCount || 0) + 1;
          persist();
          SFX.playFever();
          renderLobby();
          renderShop(save, body);
          showToast(t('shop.trialApplied'));
        };
      });
      $('buy-coins').onclick = () => {
        if (save.gems < 50) return alert(t('shop.needGems'));
        save.gems -= 50;
        save.coins += 600;
        persist();
        SFX.playGem();
        renderLobby();
        renderShop(save, body);
      };
    }

    bindSeg(body, (id) => { shopTab = id; renderShop(save, body); });
  }

  // v28: 더보기 드로어 — 로비 1층에서 뺀 기록·출석·뽑기·스테이지·메뉴를 한곳에
  function renderMore(save, body) {
    const dailyDone = !!save.dailyClaimed;
    const dot = (on) => (on ? `<i class="mr-badge">${t('more.readyDot')}</i>` : '');
    const cb = costumeBonus(save);
    const passReady = passClaimableFree(save);
    body.innerHTML = `
      <div class="menu-list">
        <button class="menu-row" id="more-records"><span>📜 ${t('more.records')}</span><b>${t('more.recordsHint')}${dot(hasClaimableQuest(save))}</b></button>
        <button class="menu-row" id="more-daily"><span>🎁 ${t('more.daily')}</span><b>${dailyDone ? t('more.dailyDone') : t('more.dailyReady')}${dot(!dailyDone)}</b></button>
        <button class="menu-row" id="more-gacha"><span>🎟️ ${t('more.gacha')}</span><b>${t('more.gachaHint')}</b></button>
        <button class="menu-row" id="more-ranking"><span>🏆 ${t('more.ranking')}</span><b>${t('more.rankingHint')}</b></button>
        <button class="menu-row" id="more-costumes"><span>👗 ${t('more.costumes')}</span><b>${t('more.costumesHint', { n: cb.total, owned: cb.ownedCount, total: COSTUMES.length })}</b></button>
        <button class="menu-row" id="more-seasonpass"><span>🎫 ${t('more.seasonpass')}</span><b>${t('more.seasonpassHint', { lv: passLevelOf(save), n: passReady })}${dot(passReady > 0)}</b></button>
        <button class="menu-row" id="more-stages"><span>🗺️ ${t('more.stages')}</span><b>${t('more.stagesHint')}</b></button>
        <button class="menu-row" id="more-menu"><span>⚙️ ${t('more.menu')}</span><b>${t('more.menuHint')}</b></button>
      </div>`;
    $('more-records').onclick = () => { SFX.playPop(); openDrawer('records'); };
    $('more-daily').onclick = () => {
      if (!save.dailyClaimed) {
        save.coins += 150;
        save.gems += 30;
        save.dailyClaimed = true;
        persist();
        SFX.playFever();
        showToast(t('alert.dailyOk'));
      }
      recordTab = 'daily';
      renderLobby();
      openDrawer('records');
    };
    $('more-gacha').onclick = () => { SFX.playPop(); openDrawer('gacha'); };
    $('more-ranking').onclick = () => { SFX.playPop(); rankTab = 'power'; openDrawer('ranking'); };
    $('more-costumes').onclick = () => { SFX.playPop(); openDrawer('costumes'); };
    $('more-seasonpass').onclick = () => { SFX.playPop(); openDrawer('seasonpass'); };
    $('more-stages').onclick = () => { SFX.playPop(); openDrawer('stages'); };
    $('more-menu').onclick = () => { SFX.playPop(); openDrawer('menu'); };
  }

  function renderRecords(save, body) {
    const seg = segBar([
      { id: 'quest', label: t('lobby.quest') },
      { id: 'daily', label: t('daily.tab') },
      { id: 'arcana', label: t('lobby.arcana') },
      { id: 'codex', label: t('lobby.codex') },
      { id: 'secret', label: t('lobby.secret') },
    ], recordTab);

    if (recordTab === 'arcana') {
      const rowFor = (a) => {
        const ok = isArcanaUnlocked(a, save);
        const u = a.unlock || {};
        const p = arcanaProgress(a, save);
        const pct = p.target > 0 ? Math.min(100, Math.round((p.cur / p.target) * 100)) : 0;
        const canBuy = !ok && u.coins && save.coins >= u.coins;
        const dark = a.kind === 'dark';
        return `<div class="arcana-row ${ok ? 'on' : 'off'}${dark ? ' dark' : ''}">
          <div class="ar-ico">${ok ? a.icon : (dark ? '🖤' : '🔒')}</div>
          <div class="ar-info">
            <h4>${ok ? L(a) : '???'}${dark ? ` <span class="ar-kind-tag">${t('rune.darkTag')}</span>` : ''}</h4>
            <p>${ok ? L(a, 'desc') : arcanaCondText(a, save)}</p>
            ${ok ? '' : `<div class="ar-bar"><i style="width:${pct}%"></i></div><small>${p.cur} / ${p.target}</small>`}
          </div>
          ${ok ? '<span class="ar-tag">✓</span>' : `<button class="btn-cartoon btn-yellow ar-buy" data-id="${a.id}" ${canBuy ? '' : 'disabled'}>🪙 ${u.coins}</button>`}
        </div>`;
      };
      const pal = ARCANA.filter((a) => a.kind !== 'dark');
      const dark = ARCANA.filter((a) => a.kind === 'dark');
      const palOn = pal.filter((a) => isArcanaUnlocked(a, save)).length;
      const darkOn = dark.filter((a) => isArcanaUnlocked(a, save)).length;
      body.innerHTML = seg
        + `<div class="codex-h">${t('rune.h', { n: palOn, total: pal.length })}</div>` + pal.map(rowFor).join('')
        + `<div class="codex-h">${t('rune.darkH', { n: darkOn, total: dark.length })}</div>` + dark.map(rowFor).join('');
      body.querySelectorAll('.ar-buy').forEach((b) => {
        b.onclick = () => {
          const a = ARCANA.find((x) => x.id === b.dataset.id);
          if (!a || !a.unlock || !a.unlock.coins) return;
          if (save.coins < a.unlock.coins || isArcanaUnlocked(a, save)) return;
          save.coins -= a.unlock.coins;
          if (!Array.isArray(save.arcanaUnlocked)) save.arcanaUnlocked = [];
          save.arcanaUnlocked.push(a.id);
          persist();
          SFX.playUnlock();
          showToast(t(a.kind === 'dark' ? 'rune.darkUnlockToast' : 'rune.unlockToast', { name: L(a) }));
          renderLobby();
          renderRecords(save, body);
        };
      });
      bindSeg(body, (id) => { recordTab = id; renderRecords(save, body); });
      return;
    }

    if (recordTab === 'quest') {
      const claimables = QUESTS.filter((q) => !save.questClaims.includes(q.id) && getQuestStat(save, q.stat) >= q.target);
      body.innerHTML = seg + (claimables.length
        ? `<button class="btn-cartoon btn-mint claim-all-btn" id="btn-quest-claim-all" type="button">${t('quest.claimAll', { n: claimables.length })}</button>`
        : '') + QUESTS.map((q) => {
        const cur = Math.min(q.target, getQuestStat(save, q.stat));
        const ok = cur >= q.target;
        const claimed = save.questClaims.includes(q.id);
        const reward = `${q.rewardGems ? `💎${q.rewardGems} ` : ''}${q.rewardCoins ? `🪙${q.rewardCoins}` : ''}`;
        return `<div class="pick-card ${claimed ? 'locked' : ''}">
          <div class="shop-row">
            <div>
              <h4 class="pick-title">${q.icon} ${L(q, 'title')}</h4>
              <p class="pick-desc">${cur} / ${q.target} · ${reward}</p>
            </div>
            <button class="btn-cartoon ${ok && !claimed ? 'btn-mint' : ''} q-claim" data-id="${q.id}" ${!ok || claimed ? 'disabled' : ''}>${claimed ? t('quest.done') : ok ? t('quest.claim') : t('quest.going')}</button>
          </div>
        </div>`;
      }).join('');
      const qAll = $('btn-quest-claim-all');
      if (qAll) qAll.onclick = () => {
        const pending = QUESTS.filter((q) => !save.questClaims.includes(q.id) && getQuestStat(save, q.stat) >= q.target);
        if (!pending.length) return;
        pending.forEach((q) => {
          save.gems += q.rewardGems;
          save.coins += q.rewardCoins;
          save.questClaims.push(q.id);
        });
        persist();
        SFX.playFever();
        showToast(t('quest.claimAllDone', { n: pending.length }));
        renderLobby();
        renderRecords(save, body);
      };
      body.querySelectorAll('.q-claim').forEach((b) => {
        b.onclick = () => {
          const q = QUESTS.find((x) => x.id === b.dataset.id);
          if (!q || save.questClaims.includes(q.id)) return;
          save.gems += q.rewardGems;
          save.coins += q.rewardCoins;
          save.questClaims.push(q.id);
          persist();
          SFX.playFever();
          renderLobby();
          renderRecords(save, body);
        };
      });
    } else if (recordTab === 'daily') {
      const ch = getDailyChallenge();
      const done = isDailyDone(save);
      body.innerHTML = seg + `
        <div class="daily-hero ${done ? 'done' : ''}">
          <div class="daily-ico">${ch.icon}</div>
          <div class="daily-info">
            <div class="daily-kicker">${t('daily.kicker', { date: dateKey() })}</div>
            <h3>${L(ch)}</h3>
            <p>${L(ch, 'desc')}</p>
          </div>
        </div>
        <div class="pick-card">
          <div class="shop-row">
            <div>
              <h4 class="pick-title">${t('daily.goal', { goal: dailyGoalText(ch) })}</h4>
              <p class="pick-desc">${t('daily.reward', { g: ch.reward.gems, c: ch.reward.coins })}</p>
            </div>
            <button class="btn-cartoon ${done ? 'btn-mint' : 'btn-pink'}" id="btn-daily-start" ${done ? 'disabled' : ''}>${done ? t('daily.done') : t('daily.start')}</button>
          </div>
        </div>
        <p class="daily-note">${t('daily.note')}</p>`;
      const dailyBtn = $('btn-daily-start');
      if (dailyBtn && !done) {
        dailyBtn.onclick = () => {
          runDaily = true;
          SFX.playEvolve();
          $('drawer-modal').classList.add('hidden');
          beginBattle(true);
        };
      }
    } else if (recordTab === 'codex') {
      const heroHtml = HEROES.map((h, idx) => {
        const ok = save.unlocked.includes(h.id);
        return `<div class="codex-hero">
          <canvas class="codex-cv${ok ? '' : ' locked'}" data-idx="${idx}" width="256" height="256"></canvas>
          <div>${ok ? L(h).split(' ')[0] : '???'}</div>
        </div>`;
      }).join('');
      const line = (icon, name, right) => `<div class="codex-line"><b>${icon} ${name}</b><span>${right}</span></div>`;
      const wepHtml = Object.values(WEAPONS).map((w) => {
        const ok = (save.discoveredWeapons || []).includes(w.id);
        return line(w.icon, ok ? L(w) : '???', ok ? L(w, 'evoName') : t('codex.evoNotFound'));
      }).join('');
      const arcHtml = ARCANA.map((a) => {
        const ok = (save.discoveredArcanas || []).includes(a.id);
        return line(ok ? a.icon : '🎴', ok ? L(a) : '???', ok ? '' : t('codex.meetMob'));
      }).join('');
      const mobHtml = MOBS.map((m) => {
        const ok = (save.discoveredMobs || []).includes(m.id);
        return `<div class="codex-line"><b><canvas class="codex-mob-cv${ok ? '' : ' locked'}" data-mob="${m.id}" width="64" height="64"></canvas> ${ok ? L(m) : t('codex.unknownMob')}</b><span>${ok ? '' : t('codex.meetMob')}</span></div>`;
      }).join('');
      body.innerHTML = seg + `
        <div class="codex-h">${t('codex.heroes', { n: save.unlocked.length, total: HEROES.length })}</div>
        <div class="codex-heroes">${heroHtml}</div>
        <div class="codex-h">${t('codex.weapons')}</div>
        ${wepHtml}
        <div class="codex-h">${t('rune.codexH')}</div>
        ${arcHtml}
        <div class="codex-h">${t('codex.mobs')}</div>
        ${mobHtml}
      `;
      if (HeroArt) {
        body.querySelectorAll('.codex-cv').forEach((cv) => {
          HeroArt.renderHero(cv.getContext('2d'), HEROES[Number(cv.dataset.idx)], { expr: 'happy', t: 0 });
        });
        body.querySelectorAll('.codex-mob-cv').forEach((cv) => {
          HeroArt.renderMob(cv.getContext('2d'), cv.dataset.mob, { t: 0 });
        });
      }
    } else {
      const listHtml = SECRETS.map((s) => {
        const ok = (save.secretsUnlocked || []).includes(s.id);
        return `<div class="codex-line">
          <b>${ok ? '🔓' : '🔒'} ${L(s, 'title')}</b>
          <span>${ok ? t('secret.unlocked') : L(s, 'hint')}</span>
        </div>`;
      }).join('');
      body.innerHTML = seg + `
        <div class="card-box">
          <div class="shop-row" style="gap:6px;">
            <input id="secret-code-input" placeholder="${t('secret.codePlaceholder')}" style="flex:1;min-width:0;padding:11px 12px;border:1.5px solid #e2e8f0;border-radius:12px;font-family:inherit;font-size:13px;background:#f8fafc;" />
            <button class="btn-cartoon btn-pink" id="btn-secret-submit">${t('secret.enter')}</button>
          </div>
        </div>
        ${listHtml}`;
      $('btn-secret-submit').onclick = () => {
        const code = ($('secret-code-input').value || '').trim().toUpperCase();
        if (code === 'PICKLE' && !save.secretsUnlocked.includes('sec_code_pickle')) {
          save.secretsUnlocked.push('sec_code_pickle');
          save.gems += 300; save.coins += 1000;
          persist(); SFX.playFever(); renderLobby(); renderRecords(save, body);
          alert(t('secret.okP'));
        } else if (code === 'COLOR100' && !save.secretsUnlocked.includes('sec_code_100m')) {
          save.secretsUnlocked.push('sec_code_100m');
          save.gems += 500;
          persist(); SFX.playFever(); renderLobby(); renderRecords(save, body);
          alert(t('secret.okC'));
        } else {
          alert(t('secret.wrong'));
        }
      };
    }

    bindSeg(body, (id) => { recordTab = id; renderRecords(save, body); });
  }

  function renderMenu(body) {
    const muted = SFX.isMuted();
    const mVol = Math.round((SFX.getMusicVol ? SFX.getMusicVol() : 0.82) * 100);
    const sVol = Math.round((SFX.getSfxVol ? SFX.getSfxVol() : 0.92) * 100);
    body.innerHTML = `
      <div class="menu-list">
        <button class="menu-row" id="menu-lang"><span>🌐 ${t('menu.lang')}</span><b>${I18N.isEn ? 'English' : '한국어'}</b></button>
        <button class="menu-row" id="menu-sound"><span>${muted ? '🔇' : '🔊'} ${t('menu.sound')}</span><b>${muted ? t('menu.soundOff') : t('menu.soundOn')}</b></button>
        <div class="menu-vol">
          <label class="menu-vol-row" for="menu-music-vol"><span>🎵 ${t('menu.music')}</span><input type="range" id="menu-music-vol" min="0" max="100" step="5" value="${mVol}" /><b id="menu-music-val">${mVol}%</b></label>
          <label class="menu-vol-row" for="menu-sfx-vol"><span>🔉 ${t('menu.sfx')}</span><input type="range" id="menu-sfx-vol" min="0" max="100" step="5" value="${sVol}" /><b id="menu-sfx-val">${sVol}%</b></label>
        </div>
        <button class="menu-row" id="menu-help"><span>📖 ${t('menu.help')}</span><b>${t('menu.helpOpen')}</b></button>
        <button class="menu-row" id="menu-backup"><span>💾 ${t('menu.backup')}</span><b>${t('menu.backupHint')}</b></button>
      </div>
      <div class="menu-help hidden" id="menu-help-body">${t('menu.helpBody')}</div>
      <div class="menu-backup hidden" id="menu-backup-body">
        <p class="backup-desc">${t('backup.desc')}</p>
        <textarea id="save-code" class="save-code" spellcheck="false" autocomplete="off" placeholder="${t('backup.placeholder')}"></textarea>
        <div class="backup-actions">
          <button class="btn-cartoon btn-blue" id="btn-export-save">${t('backup.export')}</button>
          <button class="btn-cartoon btn-yellow" id="btn-import-save">${t('backup.import')}</button>
        </div>
        <p class="backup-hint">${t('backup.selectHint')}</p>
      </div>
      <div class="menu-foot">${t('menu.version')}</div>`;
    $('menu-lang').onclick = () => {
      I18N.toggle();
      applyStaticText();
      renderMenu(body);
    };
    $('menu-sound').onclick = () => {
      SFX.toggleMute();
      renderMenu(body);
    };
    const mvEl = $('menu-music-vol');
    if (mvEl) mvEl.oninput = () => {
      const v = SFX.setMusicVol((Number(mvEl.value) || 0) / 100);
      const lab = $('menu-music-val');
      if (lab) lab.textContent = `${Math.round(v * 100)}%`;
    };
    const svEl = $('menu-sfx-vol');
    if (svEl) {
      svEl.oninput = () => {
        const v = SFX.setSfxVol((Number(svEl.value) || 0) / 100);
        const lab = $('menu-sfx-val');
        if (lab) lab.textContent = `${Math.round(v * 100)}%`;
      };
      svEl.onchange = () => { SFX.playPop(); };
    }
    $('menu-help').onclick = () => {
      $('menu-help-body').classList.toggle('hidden');
    };
    $('menu-backup').onclick = () => {
      $('menu-backup-body').classList.toggle('hidden');
    };
    $('btn-export-save').onclick = async () => {
      const code = exportCode();
      const ta = $('save-code');
      if (!code) return alert(t('backup.exportEmpty'));
      ta.value = code;
      ta.focus();
      ta.select();
      let copied = false;
      try {
        await navigator.clipboard.writeText(code);
        copied = true;
      } catch (e) {
        copied = false;
      }
      if (!copied) {
        try { copied = document.execCommand('copy'); } catch (e) { copied = false; }
      }
      SFX.playGem();
      showToast(t(copied ? 'backup.copied' : 'backup.selectHint'));
    };
    $('btn-import-save').onclick = () => {
      const code = ($('save-code').value || '').trim();
      if (!code) return alert(t('backup.importFail'));
      if (!confirm(t('backup.importAsk'))) return;
      if (!importCode(code)) return alert(t('backup.importFail'));
      previewIdx = Math.max(0, HEROES.findIndex((h) => h.id === getSave().selectedHero));
      $('drawer-modal').classList.add('hidden');
      SFX.playFever();
      showToast(t('backup.importOk'));
      renderLobby();
    };
  }

  // 일시정지: 보유/빈 슬롯 전체 + 진화표 + v28 장비 상세 수치
  function renderPauseEquip(sc) {
    const arcSlots = [];
    for (let i = 0; i < 3; i++) {
      const a = sc.arcanas[i] ? getArcana(sc.arcanas[i]) : null;
      arcSlots.push(a
        ? `<div class="slot arcana" title="${L(a)}">${a.icon}</div>`
        : `<div class="slot empty"></div>`);
    }
    const wEntries = Object.entries(sc.weapons);
    const wSlots = [];
    for (let i = 0; i < 6; i++) {
      const e = wEntries[i];
      if (!e) { wSlots.push(`<div class="slot empty"></div>`); continue; }
      const [k, lv] = e;
      const isEvo = !!sc.evolved[k];
      wSlots.push(`<div class="slot ${isEvo ? 'evolved' : ''}" title="${isEvo ? L(WEAPONS[k], 'evoName') : L(WEAPONS[k])}">${WEAPONS[k].icon}<small>${isEvo ? '★' : lv}</small></div>`);
    }
    const pEntries = Object.entries(sc.passives);
    const pSlots = [];
    for (let i = 0; i < 6; i++) {
      const e = pEntries[i];
      if (!e) { pSlots.push(`<div class="slot empty"></div>`); continue; }
      const [k, lv] = e;
      pSlots.push(`<div class="slot" title="${L(PASSIVES[k])}">${PASSIVES[k].icon}<small>${lv}</small></div>`);
    }
    const evo = wEntries.map(([wId, lv]) => {
      const w = WEAPONS[wId];
      const p = PASSIVES[w.pair];
      const hasP = (sc.passives[w.pair] || 0) > 0;
      const isEvo = !!sc.evolved[wId];
      const mark = isEvo ? '🌟' : hasP ? '✅' : `${p.icon}`;
      return `<div>${w.icon} <b>${isEvo ? L(w, 'evoName') : L(w)}</b> Lv.${lv} · ${mark}</div>`;
    }).join('');
    // v28: 레벨업 카드에서 뺀 자세한 수치를 여기서 보여준다
    const wDetail = wEntries.map(([wId, lv]) => {
      const w = WEAPONS[wId];
      const st = WEAPON_STATS[wId];
      if (!w || !st) return '';
      const dmg = Math.round(st.dmg(Math.max(1, lv)) * (sc.atkMult || 1));
      const extra = [];
      if (st.range) extra.push(`${t('lvui.range')} ${st.range(lv)}`);
      if (st.count) extra.push(`${t('lvui.count')} ${st.count(lv)}`);
      if (st.hits) extra.push(`${t('lvui.hits')} ${st.hits(lv)}`);
      return `<div>${w.icon} <b>${L(w)}</b> Lv.${lv} · ${t('lvui.dmg')} ${dmg}${extra.length ? ' · ' + extra.join(' · ') : ''}</div>`;
    }).join('');
    const pDetail = pEntries.map(([pId, lv]) => {
      const p = PASSIVES[pId];
      const st = PASSIVE_STATS[pId];
      if (!p || !st) return '';
      const v = st.pct * lv;
      return `<div>${p.icon} <b>${L(p)}</b> Lv.${lv} · ${t(st.label)} ${v > 0 ? '+' : ''}${v}${st.unit}</div>`;
    }).join('');
    const runeDetail = (sc.arcanas || []).map((id) => {
      const a = getArcana(id);
      return a ? `<div>${a.icon} <b>${L(a)}</b> — ${L(a, 'desc')}</div>` : '';
    }).join('');
    $('pause-equip').innerHTML = `
      <div class="pause-sec"><h3>🎴 ${t('pause.runes')}</h3><div class="pause-arcanas">${arcSlots.join('')}</div>${runeDetail ? `<div class="pause-evo pause-runes">${runeDetail}</div>` : ''}</div>
      <div class="pause-sec"><h3>⚔️ ${t('pause.weapons')}</h3><div class="slot-grid">${wSlots.join('')}</div></div>
      <div class="pause-sec"><h3>🎒 ${t('pause.passives')}</h3><div class="slot-grid">${pSlots.join('')}</div></div>
      <div class="pause-sec"><h3>${t('pause.guide')}</h3><div class="pause-evo">${evo || t('pause.empty')}</div></div>
      <div class="pause-sec"><h3>${t('pause.stats')}</h3><div class="pause-evo">${wDetail || t('pause.empty')}${pDetail}</div></div>
    `;
  }

  // v31: 뽑기 실행 — 연출 스킵(기본 ON)이면 결과를 드로어 안에 즉시 요약, OFF면 카드 연출 오버레이
  function runGacha(count, cost, body) {
    const save = getSave();
    if (save.gems < cost) {
      alert(t('gacha.need', { cost }));
      return;
    }
    const prevPower = powerOf(save);
    save.gems -= cost;
    const legendPool = HEROES.filter((h) => h.rarity === 'LEGENDARY');
    const epicPool = HEROES.filter((h) => h.rarity === 'EPIC');
    const rarePool = HEROES.filter((h) => h.rarity === 'RARE');
    const results = [];
    let coinGain = 0;
    for (let i = 0; i < count; i++) {
      save.pity += 1;
      let picked = null;
      if (save.pity >= 30) {
        picked = legendPool[Math.floor(Math.random() * legendPool.length)];
        save.pity = 0;
      } else {
        const r = Math.random();
        if (r < 0.09) { picked = legendPool[Math.floor(Math.random() * legendPool.length)]; save.pity = 0; }
        else if (r < 0.30) picked = epicPool[Math.floor(Math.random() * epicPool.length)];
        else if (r < 0.68) picked = rarePool[Math.floor(Math.random() * rarePool.length)];
        else picked = HEROES[0];
      }
      const isNew = !save.unlocked.includes(picked.id);
      if (isNew) {
        save.unlocked.push(picked.id);
        save.selectedHero = picked.id;
        previewIdx = HEROES.findIndex((x) => x.id === picked.id);
      } else {
        save.coins += 100;
        coinGain += 100;
        if (!save.dupes || typeof save.dupes !== 'object') save.dupes = {};
        save.dupes[picked.id] = (save.dupes[picked.id] || 0) + 1;
      }
      results.push({ hero: picked, isNew });
    }
    save.totalPulls = (save.totalPulls || 0) + count;
    persist();
    const newPower = powerOf(save);
    const newCount = results.filter((r) => r.isNew).length;
    gachaLast = {
      results, newCount, dupCount: count - newCount, coinGain,
      powerDelta: newPower - prevPower, pullCount: count, at: Date.now(),
    };
    SFX.playFever();
    renderLobby();
    refreshPower(prevPower);
    const skip = save.gachaSkip !== false;
    const targetBody = body || $('drawer-body');
    if (skip) {
      // 즉시 요약 — 드로어 안에서 바로 천장 게이지·결과 갱신 (연타 가능)
      renderGacha(save, targetBody);
      return;
    }
    // 연출 OFF: 카드 그리드 오버레이 (집계 카드 + NEW/등급 버스트 링)
    if (targetBody) renderGacha(save, targetBody);
    const items = groupGachaResults(results);
    const fx = $('gacha-fx');
    const stage = $('gacha-stage');
    fx.classList.remove('hidden');
    stage.innerHTML = `
      <h2 style="font-size:24px;margin:0;">${t('gacha.opened')}</h2>
      <div class="gacha-grid big-grid" style="grid-template-columns:repeat(${Math.min(3, Math.max(1, items.length))}, 1fr)">${gachaResultCards(items, true)}</div>
      <button class="btn-cartoon btn-yellow" id="close-gacha-fx" type="button" style="width:100%;">${t('gacha.confirm')}</button>
    `;
    $('close-gacha-fx').onclick = () => {
      fx.classList.add('hidden');
      if (!$('drawer-modal').classList.contains('hidden') && currentDrawerTab === 'gacha') openDrawer('gacha');
    };
  }

  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => {
      SFX.playPop();
      openDrawer(b.dataset.tab);
    };
  });
  $('btn-close-drawer').onclick = () => {
    clearSeasonTimer();
    $('drawer-modal').classList.add('hidden');
    if (goBackToGameover) {
      goBackToGameover = false;
      $('gameover-modal').classList.remove('hidden');
    }
  };

  // ======================================================================
  // v32.0 — 랭킹 3탭 · 코스튬 보유효과 · ⚡빠른 색칠 · 2배속 · 시즌 패스 · 보상형 광고 슬롯
  // ======================================================================

  // ---------- 시즌 공통 (주간 리셋 · 시즌 패스 · 빠른 색칠 일일 한도) ----------
  function ensureSeasonRollover(save) {
    const wk = weekKeyOf();
    if (!save.seasonWeek || typeof save.seasonWeek !== 'object') save.seasonWeek = { key: wk, points: 0, claimed: false };
    if (save.seasonWeek.key !== wk) save.seasonWeek = { key: wk, points: 0, claimed: false };
    const ps = passSeasonInfo();
    if (!save.pass || typeof save.pass !== 'object') save.pass = { key: ps.key, xp: 0, claimedFree: [], claimedPrem: [] };
    if (save.pass.key !== ps.key) save.pass = { key: ps.key, xp: 0, claimedFree: [], claimedPrem: [] };
    if (!Array.isArray(save.pass.claimedFree)) save.pass.claimedFree = [];
    if (!Array.isArray(save.pass.claimedPrem)) save.pass.claimedPrem = [];
    if (save.quickClearDate !== dateKey()) { save.quickClearDate = dateKey(); save.quickClearUsed = 0; }
    return save;
  }
  // 스테이지 클리어·완주·빠른 색칠로 주간 시즌 점수 + 시즌 패스 XP 적립
  function awardSeason(save, pts, passXp) {
    ensureSeasonRollover(save);
    save.seasonWeek.points = Math.max(0, (save.seasonWeek.points || 0) + Math.max(0, Math.round(pts || 0)));
    save.pass.xp = Math.max(0, Math.min(PASS_MAX_LEVEL * PASS_XP_PER_LEVEL, (save.pass.xp || 0) + Math.max(0, Math.round(passXp || 0))));
  }
  const passLevelOf = (save) => {
    const xp = (save.pass && save.pass.xp) || 0;
    return Math.max(0, Math.min(PASS_MAX_LEVEL, Math.floor(xp / PASS_XP_PER_LEVEL)));
  };
  const passXpInLevel = (save) => Math.max(0, Math.min(PASS_XP_PER_LEVEL, ((save.pass && save.pass.xp) || 0) % PASS_XP_PER_LEVEL));
  function passClaimableFree(save) {
    const lv = passLevelOf(save);
    const claimed = (save.pass && save.pass.claimedFree) || [];
    let n = 0;
    for (let l = 1; l <= lv; l++) if (!claimed.includes(l)) n++;
    return n;
  }
  function quickClearInfo(save) {
    if (save.quickClearDate !== dateKey()) { save.quickClearDate = dateKey(); save.quickClearUsed = 0; }
    const used = Math.max(0, Math.min(3, Number(save.quickClearUsed) || 0));
    return { used, left: 3 - used, max: 3, tickets: Math.max(0, Number(save.quickTickets) || 0) };
  }
  function fmtCountdown(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const hms = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return d > 0 ? (I18N.isEn ? `${d}d ${hms}` : `${d}일 ${hms}`) : hms;
  }
  function clearSeasonTimer() {
    if (seasonTimer) { clearInterval(seasonTimer); seasonTimer = null; }
  }

  // ---------- 코스튬 (보유 효과 · 외형 착용) ----------
  function costumeBonusText(c) {
    const b = (c && c.bonus) || {};
    const parts = [];
    if (b.atk) parts.push(t('cost.atk', { n: b.atk }));
    if (b.area) parts.push(t('cost.area', { n: b.area }));
    if (b.gold) parts.push(t('cost.gold', { n: b.gold }));
    return parts.join(' · ');
  }
  function updateLobbyCostume(save) {
    const badge = $('hero-costume-badge');
    const wrap = document.querySelector('.hero-preview-wrap');
    const c = COSTUMES.find((x) => x.id === save.costumeEquipped) || COSTUMES[0];
    if (badge) {
      badge.classList.remove('hidden');
      badge.innerHTML = `${c.icon} ${L(c)}`;
      badge.title = `${t('cost.type.' + c.type)} · ${costumeBonusText(c)}`;
    }
    if (wrap) wrap.classList.toggle('has-frame', c.type === 'frame');
  }
  function renderCostumes(save, body) {
    if (!Array.isArray(save.costumesOwned)) save.costumesOwned = ['c001'];
    if (!save.costumesOwned.includes('c001')) save.costumesOwned.unshift('c001');
    const cb = costumeBonus(save);
    const cards = COSTUMES.map((c) => {
      const isOwned = save.costumesOwned.includes(c.id);
      const equipped = save.costumeEquipped === c.id;
      let btn;
      if (equipped) btn = `<button class="cost-btn on" type="button" disabled>${t('cost.equipped')}</button>`;
      else if (isOwned) btn = `<button class="cost-btn equip" data-id="${c.id}" type="button">${t('cost.equip')}</button>`;
      else btn = `<button class="cost-btn buy" data-id="${c.id}" type="button">${t('cost.buy', { cost: c.cost.toLocaleString() })}</button>`;
      return `<div class="cost-card ${isOwned ? 'owned' : 'locked'} ${equipped ? 'equipped' : ''}">
        <span class="cost-no">${c.no}</span>
        <span class="cost-rar r-${c.rarity}">${c.rarity}</span>
        <span class="cost-emoji">${c.icon}</span>
        <span class="cost-name">${L(c)}</span>
        <span class="cost-type">${t('cost.type.' + c.type)}</span>
        <span class="cost-bonus">${costumeBonusText(c)}</span>
        ${btn}
      </div>`;
    }).join('');
    const w = cb.cap > 0 ? Math.min(100, Math.round((cb.total / cb.cap) * 100)) : 0;
    body.innerHTML = `
      <div class="cost-summary">
        <div class="cs-top"><span class="cs-title">${t('cost.bonusTitle')}</span><span class="cs-val">${t('cost.bonusVal', { n: cb.total, cap: cb.cap })}</span></div>
        <div class="cost-bar"><i style="width:${w}%"></i></div>
        <div class="cost-chips">
          <span class="cost-chip">${t('cost.atk', { n: cb.atk })}</span>
          <span class="cost-chip">${t('cost.area', { n: cb.area })}</span>
          <span class="cost-chip">${t('cost.gold', { n: cb.gold })}</span>
          ${cb.total >= cb.cap ? `<span class="cost-chip max">${t('cost.maxBonus')}</span>` : ''}
        </div>
        <p class="cost-note">${t('cost.bonusNote')}</p>
      </div>
      <div class="cost-ownedline"><span>${t('cost.catalog')}</span><span>${t('cost.ownedCount', { n: cb.ownedCount, total: COSTUMES.length })}</span></div>
      <div class="cost-grid">${cards}</div>
    `;
    body.querySelectorAll('.cost-btn.equip').forEach((b) => {
      b.onclick = () => {
        const c = COSTUMES.find((x) => x.id === b.dataset.id);
        if (!c || !save.costumesOwned.includes(c.id)) return;
        save.costumeEquipped = c.id;
        persist(); SFX.playPop();
        showToast(t('cost.equippedToast', { name: L(c) }));
        updateLobbyCostume(save);
        renderCostumes(save, body);
      };
    });
    body.querySelectorAll('.cost-btn.buy').forEach((b) => {
      b.onclick = () => {
        const c = COSTUMES.find((x) => x.id === b.dataset.id);
        if (!c || save.costumesOwned.includes(c.id)) return;
        if (save.gems < c.cost) { SFX.playHit(); alert(t('cost.needGems', { cost: c.cost.toLocaleString() })); return; }
        const prev = powerOf(save);
        save.gems -= c.cost;
        save.costumesOwned.push(c.id);
        persist();
        SFX.playUnlock();
        const nowBonus = costumeBonus(save);
        showToast(t('cost.bought', { name: L(c), n: nowBonus.total }));
        refreshPower(prev);
        renderLobby();
        renderCostumes(save, body);
      };
    });
  }

  // ---------- 랭킹 (오프라인 라이벌 보드 · 로컬 시즌 50인) ----------
  function playerStageInfo(save) {
    return {
      cleared: (save.clearedStages || []).length,
      bestTime: Math.floor(save.bestTime || 0),
      paint: Math.max(0, Math.round(save.bestPaint || 0)),
    };
  }
  const playerStageScore = (save) => {
    const ps = playerStageInfo(save);
    return ps.cleared * 100000 + ps.bestTime * 10 + ps.paint;
  };
  const playerWeekPoints = (save) => Math.max(0, Math.round((save.seasonWeek && save.seasonWeek.points) || 0));
  function rankValueOf(tab, save) {
    if (tab === 'stage') return playerStageScore(save);
    if (tab === 'week') return playerWeekPoints(save);
    return powerOf(save);
  }
  function rivalValueOf(tab, r, wk) {
    if (tab === 'stage') return r.stageScore;
    if (tab === 'week') return rivalWeekPoints(r, wk);
    return r.power;
  }
  function tierOfRank(rank, total) {
    if (rank <= Math.max(1, Math.ceil(total * 0.01))) return 't1';
    if (rank <= Math.max(1, Math.ceil(total * 0.10))) return 't10';
    return 'join';
  }
  function buildRanking(tab, save) {
    ensureSeasonRollover(save);
    const wk = weekKeyOf();
    const myVal = rankValueOf(tab, save);
    const entries = RIVALS.map((r, i) => ({ kind: 'rival', id: r.id, rival: r, val: rivalValueOf(tab, r, wk), tie: i }));
    entries.push({ kind: 'me', id: 'me', val: myVal, tie: 999 });
    entries.sort((a, b) => b.val - a.val || a.tie - b.tie);
    entries.forEach((e, i) => { e.rank = i + 1; });
    const myRank = entries.find((e) => e.kind === 'me').rank;
    return { tab, entries, myRank, total: entries.length, myVal, wk };
  }
  function weekPanelHtml(save, data, myTier) {
    const next = nextWeekReset();
    const msLeft = Math.max(0, next.getTime() - Date.now());
    const claimed = !!(save.seasonWeek && save.seasonWeek.claimed);
    const tiers = [
      { id: 't1', name: t('rank.tier1'), desc: t('rank.tier1D') },
      { id: 't10', name: t('rank.tier10'), desc: t('rank.tier10D') },
      { id: 'join', name: t('rank.tierJoin'), desc: t('rank.tierJoinD') },
    ];
    return `
      <div class="wk-count"><span>⏳ ${t('rank.resetIn')}</span><b id="wk-countdown" data-deadline="${next.getTime()}">${fmtCountdown(msLeft)}</b></div>
      <div class="wk-tiers">${tiers.map((x) => `<div class="wk-tier ${x.id === myTier ? 'mine' : ''}"><b>${x.name}</b><span>${x.desc}</span>${x.id === myTier ? `<em>${t('rank.myTier')}</em>` : ''}</div>`).join('')}</div>
      <div class="wk-claim-row">
        <button class="btn-cartoon ${claimed ? '' : 'btn-pink'}" id="btn-week-claim" type="button" ${claimed ? 'disabled' : ''}>${claimed ? t('rank.claimed') : t('rank.claim')}</button>
        <p class="wk-note">${t('rank.previewNote')}</p>
      </div>`;
  }
  function claimWeeklyReward(rank, total) {
    const save = getSave();
    ensureSeasonRollover(save);
    if (save.seasonWeek.claimed) { showToast(t('rank.claimed')); return; }
    const prev = powerOf(save);
    let rewardTxt = '';
    const tier = tierOfRank(rank, total);
    if (tier === 't1') {
      if (!save.costumesOwned.includes('c005')) { save.costumesOwned.push('c005'); rewardTxt = t('rank.tier1D'); }
      else { save.gems += 150; rewardTxt = '💎 150'; }
    } else if (tier === 't10') {
      save.gems += 100; rewardTxt = '💎 100';
    } else {
      save.coins += 300; save.gems += 30; rewardTxt = '🪙 300 + 💎 30';
    }
    save.seasonWeek.claimed = true;
    persist();
    SFX.playFever();
    showToast(t('rank.claimToast', { r: rewardTxt }));
    refreshPower(prev);
    renderLobby();
    if (currentDrawerTab === 'ranking') renderRanking(save, $('drawer-body'));
  }
  function renderRanking(save, body) {
    clearSeasonTimer();
    ensureSeasonRollover(save);
    const tab = rankTab;
    const data = buildRanking(tab, save);
    const seen = save.rankSeen || (save.rankSeen = { power: 0, stage: 0, week: 0 });
    const prevSeen = Number(seen[tab]) || 0;
    const delta = prevSeen > 0 ? prevSeen - data.myRank : 0; // 양수 = 지난 방문보다 순위 상승
    if (prevSeen !== data.myRank) { seen[tab] = data.myRank; persist(); }
    const seg = segBar([
      { id: 'power', label: t('rank.tabPower') },
      { id: 'stage', label: t('rank.tabStage') },
      { id: 'week', label: t('rank.tabWeek') },
    ], tab);
    const myHero = getHero(save.selectedHero);
    const myCos = COSTUMES.find((c) => c.id === save.costumeEquipped) || COSTUMES[0];
    const myTier = tierOfRank(data.myRank, data.total);
    const ps = playerStageInfo(save);
    const myValLabel = tab === 'power' ? `🎨 ${fmtPower(data.myVal)}` : tab === 'stage' ? `${ps.cleared}/6` : `⭐ ${data.myVal.toLocaleString()}`;
    const mySub = tab === 'power'
      ? `${L(myHero)} · ${myCos.icon} ${L(myCos)}`
      : tab === 'stage'
        ? (ps.cleared > 0 ? t('rank.stageLine', { n: ps.cleared, t: fmtTime(ps.bestTime), p: ps.paint }) : t('rank.stageNone'))
        : `${t('rank.pctTop', { p: Math.max(1, Math.ceil((data.myRank / data.total) * 100)) })} · ${t('rank.weekPts', { n: data.myVal.toLocaleString() })}`;
    const subForRival = (r) => {
      if (tab === 'power') return `${L(r, 'title')} · ${L(getHero(r.heroId))}`;
      if (tab === 'stage') return `${L(r, 'title')} · ${t('rank.stageLine', { n: r.cleared, t: fmtTime(r.bestTime), p: r.paint })}`;
      return `${L(r, 'title')} · ⭐ ${rivalWeekPoints(r, data.wk).toLocaleString()}`;
    };
    const valForRival = (r) => {
      if (tab === 'power') return `🎨 ${fmtPower(r.power)}`;
      if (tab === 'stage') return `${r.cleared}/6`;
      return `⭐ ${rivalWeekPoints(r, data.wk).toLocaleString()}`;
    };
    const rowFor = (e) => {
      const isMe = e.kind === 'me';
      const rank = e.rank;
      const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;
      const cls = `rank-row ${isMe ? 'me' : 'rival'}${rank <= 3 ? ' top' + rank : ''}`;
      if (isMe) {
        return `<div class="${cls}">
          <span class="rank-pos">${medal}</span>
          <img class="rank-ava" src="${myHero.img}" alt="" />
          <div class="rank-info"><div class="rank-name">${L(myHero)} <i>${t('rank.me')}</i></div><div class="rank-sub">${mySub}</div></div>
          <div class="rank-val">${myValLabel}</div>
        </div>`;
      }
      const r = e.rival;
      const h = getHero(r.heroId);
      return `<button class="${cls}" data-rid="${r.id}" type="button">
        <span class="rank-pos">${medal}</span>
        <img class="rank-ava" src="${h.img}" alt="" />
        <div class="rank-info"><div class="rank-name">${L(r)}</div><div class="rank-sub">${subForRival(r)}</div></div>
        <div class="rank-val">${valForRival(r)}</div>
      </button>`;
    };
    body.innerHTML = seg + `
      <div class="rank-notice"><b>🏆 ${t('rank.offline')}</b><small>${t('rank.offlineSub')}</small></div>
      <div class="rank-mycard">
        <div class="rmc-pos">${t('rank.rankN', { n: data.myRank })}<small>${t('rank.ofTotal', { total: data.total })}</small></div>
        <div class="rmc-mid">
          <div class="rmc-name">${L(myHero)} <i>${t('rank.me')}</i></div>
          <div class="rmc-sub">${mySub}</div>
        </div>
        <div class="rmc-val">${myValLabel}<br/><span class="rmc-delta ${delta > 0 ? 'up' : ''}">${delta > 0 ? t('rank.up', { n: delta }) : t('rank.same')}</span></div>
      </div>
      ${tab === 'week' ? weekPanelHtml(save, data, myTier) : ''}
      <div class="rank-list">${data.entries.map(rowFor).join('')}</div>
      <p class="rank-more">👆 ${t('rank.inspectHint')}</p>
    `;
    body.querySelectorAll('.rank-row.rival').forEach((b) => {
      b.onclick = () => { SFX.playPop(); openRivalModal(b.dataset.rid); };
    });
    if (tab === 'week') {
      const cd = $('wk-countdown');
      if (cd) {
        const deadline = Number(cd.dataset.deadline);
        seasonTimer = setInterval(() => {
          const el = document.getElementById('wk-countdown');
          if (!el) { clearSeasonTimer(); return; }
          el.textContent = fmtCountdown(Math.max(0, deadline - Date.now()));
        }, 1000);
      }
      const claimBtn = $('btn-week-claim');
      if (claimBtn) claimBtn.onclick = () => claimWeeklyReward(data.myRank, data.total);
    }
    bindSeg(body, (id) => { rankTab = id; renderRanking(save, body); });
  }
  function openRivalModal(rid) {
    const r = RIVALS.find((x) => x.id === rid);
    if (!r) return;
    const wk = weekKeyOf();
    const hero = getHero(r.heroId);
    const cos = COSTUMES.find((c) => c.id === r.costumeId) || COSTUMES[0];
    const weekPts = rivalWeekPoints(r, wk);
    $('rival-title').textContent = t('rank.inspect.title');
    $('rival-body').innerHTML = `
      <div class="rival-hero">
        <img class="rival-ava" src="${hero.img}" alt="" />
        <div class="rival-meta">
          <h3 class="rival-name">${L(r)}</h3>
          <span class="rival-title-pill">${L(r, 'title')}</span><br/>
          <span class="rival-offline">${t('rank.inspect.offlineTag')}</span>
          <div class="rival-heropow">🎨 ${t('rank.powerLabel')} ${fmtPower(r.power)} <small>(${fmtPowerFull(r.power)})</small></div>
        </div>
      </div>
      <div class="rival-sec">
        <h3>${t('rank.inspect.title2')}</h3>
        <div class="rival-row"><span>${t('rank.inspect.hero')}</span><b>${L(hero)}</b></div>
        <div class="rival-row"><span>${t('rank.inspect.costume')}</span><b>${cos.icon} ${L(cos)} (${t('cost.type.' + cos.type)})</b></div>
      </div>
      <div class="rival-sec">
        <h3>${t('rank.inspect.record')}</h3>
        <div class="rival-row"><span>${t('rank.inspect.cleared')}</span><b>${t('rank.stagesN', { n: r.cleared })}</b></div>
        <div class="rival-row"><span>${t('rank.inspect.bestStage')}</span><b>Stage ${r.cleared} · ${L(getStage(STAGES[r.stageIdx].id))}</b></div>
        <div class="rival-row"><span>${t('rank.inspect.bestTime')}</span><b>${fmtTime(r.bestTime)}</b></div>
        <div class="rival-row"><span>${t('rank.inspect.paint')}</span><b>${r.paint}%</b></div>
      </div>
      <div class="rival-sec">
        <h3>${t('rank.inspect.week')}</h3>
        <div class="rival-row"><span>${t('rank.tabWeek')}</span><b>⭐ ${weekPts.toLocaleString()}</b></div>
      </div>`;
    $('rival-modal').classList.remove('hidden');
  }

  // ---------- 시즌 패스 (2트랙 · 30레벨 · Safe Mode 프리미엄 잠금) ----------
  function passRewardLabel(r) {
    if (!r) return '';
    const parts = [];
    if (r.coins) parts.push(`🪙 ${r.coins}`);
    if (r.gems) parts.push(`💎 ${r.gems}`);
    if (r.ticket) parts.push(`⚡ ${r.ticket}`);
    if (r.costume) { const c = COSTUMES.find((x) => x.id === r.costume); if (c) parts.push(`${c.icon} ${L(c)}`); }
    return parts.join(' ');
  }
  function grantPassReward(save, r) {
    if (!r) return;
    if (r.coins) save.coins += r.coins;
    if (r.gems) save.gems += r.gems;
    if (r.ticket) save.quickTickets = Math.max(0, (Number(save.quickTickets) || 0) + r.ticket);
    if (r.costume && !save.costumesOwned.includes(r.costume)) save.costumesOwned.push(r.costume);
  }
  function renderSeasonPass(save, body) {
    clearSeasonTimer();
    ensureSeasonRollover(save);
    const info = passSeasonInfo();
    const lv = passLevelOf(save);
    const inLv = passXpInLevel(save);
    // Safe Mode 에서는 프리미엄 트랙 잠금 (승인 후 SAFE_MODE=false + 구매 연동)
    const premUnlocked = !SAFE_MODE && !!save.seasonPassPremium;
    const rows = PASS_REWARDS.map((row) => {
      const reached = lv >= row.level;
      const fclaimed = save.pass.claimedFree.includes(row.level);
      const pclaimed = save.pass.claimedPrem.includes(row.level);
      const freeCell = fclaimed
        ? `<div class="sp-cell done"><span class="sp-reward">${passRewardLabel(row.free)}</span><span class="sp-btn chk">✓</span></div>`
        : `<div class="sp-cell ${reached ? '' : 'lockedCell'}"><span class="sp-reward">${passRewardLabel(row.free)}</span>${reached ? `<button class="sp-btn sp-free" data-lv="${row.level}" type="button">${t('sp.claim')}</button>` : '<span class="sp-btn lock">🔒</span>'}</div>`;
      let premCell;
      if (!premUnlocked) {
        premCell = `<div class="sp-cell prem lockedCell"><span class="sp-reward">${passRewardLabel(row.premium)}</span><span class="sp-btn lock">🔒</span></div>`;
      } else if (pclaimed) {
        premCell = `<div class="sp-cell prem done"><span class="sp-reward">${passRewardLabel(row.premium)}</span><span class="sp-btn chk">✓</span></div>`;
      } else {
        premCell = `<div class="sp-cell prem ${reached ? '' : 'lockedCell'}"><span class="sp-reward">${passRewardLabel(row.premium)}</span>${reached ? `<button class="sp-btn sp-prem" data-lv="${row.level}" type="button">${t('sp.claim')}</button>` : '<span class="sp-btn lock">🔒</span>'}</div>`;
      }
      return `<div class="sp-row ${reached ? 'reached' : 'locked'}">
        <div class="sp-lvl">Lv.${row.level}<small>${reached ? '✓' : ''}</small></div>
        ${freeCell}
        ${premCell}
      </div>`;
    }).join('');
    const claimable = passClaimableFree(save);
    body.innerHTML = `
      <div class="sp-head">
        <div class="sph-top"><span class="sph-season">🎫 ${t('sp.seasonN', { n: info.number })}</span><span class="sph-lv">${t('sp.level', { lv, max: PASS_MAX_LEVEL })}</span></div>
        <div class="sp-bar"><i style="width:${Math.min(100, Math.round((inLv / PASS_XP_PER_LEVEL) * 100))}%"></i></div>
        <div class="sph-xp"><span>${t('sp.xp', { cur: inLv, next: PASS_XP_PER_LEVEL })}</span><span>⏳ ${t('sp.endIn')} <b id="sp-countdown" data-deadline="${info.end.getTime()}">${fmtCountdown(Math.max(0, info.end.getTime() - Date.now()))}</b></span></div>
      </div>
      <div class="sp-premium">
        <b>👑 ${t('sp.premium')} · ${t('sp.premiumPrice')}</b>
        <small>${t('sp.safeNote')}</small>
        <button class="sp-lockbtn" type="button" disabled>${SAFE_MODE ? t('sp.premiumLocked') : (premUnlocked ? '✓' : t('sp.premiumPrice'))}</button>
      </div>
      ${claimable > 0 ? `<button class="btn-cartoon btn-mint claim-all-btn" id="sp-claim-all" type="button" style="width:100%;margin-bottom:8px;">${t('sp.claimAll', { n: claimable })}</button>` : ''}
      <div class="sp-tracks"><span>Lv</span><span>🆓 ${t('sp.free')}</span><span class="t-prem">👑 ${t('sp.premium')}</span></div>
      <div class="sp-rows">${rows}</div>
      <div class="sp-noads">
        <div><b>${t('sp.noAdsTitle')}</b><small>${t('sp.noAdsDesc')}</small></div>
        <span class="sp-noads-tag">${SAFE_MODE ? t('sp.safeOnly') : '₩3,900'}</span>
      </div>`;
    const claimLevel = (lvl) => {
      if (save.pass.claimedFree.includes(lvl)) return false;
      if (passLevelOf(save) < lvl) return false;
      const row = PASS_REWARDS[lvl - 1];
      const prev = powerOf(save);
      const costumeBefore = save.costumesOwned.length;
      grantPassReward(save, row.free);
      save.pass.claimedFree.push(lvl);
      persist();
      SFX.playGem();
      showToast(t('sp.claimToast', { lv: lvl }));
      refreshPower(prev);
      renderLobby();
      return true;
    };
    body.querySelectorAll('.sp-free').forEach((b) => {
      b.onclick = () => { if (claimLevel(Number(b.dataset.lv))) renderSeasonPass(save, body); };
    });
    const allBtn = $('sp-claim-all');
    if (allBtn) allBtn.onclick = () => {
      const lvNow = passLevelOf(save);
      let n = 0;
      for (let l = 1; l <= lvNow; l++) {
        if (save.pass.claimedFree.includes(l)) continue;
        grantPassReward(save, PASS_REWARDS[l - 1].free);
        save.pass.claimedFree.push(l);
        n++;
      }
      if (n > 0) {
        persist();
        SFX.playFever();
        showToast(t('sp.claimAllDone', { n }));
        renderLobby();
        renderSeasonPass(save, body);
      }
    };
    const cd = $('sp-countdown');
    if (cd) {
      const deadline = Number(cd.dataset.deadline);
      seasonTimer = setInterval(() => {
        const el = document.getElementById('sp-countdown');
        if (!el) { clearSeasonTimer(); return; }
        el.textContent = fmtCountdown(Math.max(0, deadline - Date.now()));
      }, 1000);
    }
  }

  // ---------- 보상형 광고 슬롯 (Safe Mode 에서는 명확한 미리보기 상태) ----------
  async function requestRewarded(kind) {
    if (!ADS_ENABLED) {
      SFX.playPop();
      showToast(t('ads.safeMode'));
      return false;
    }
    const res = Billing ? await Billing.showRewardedAd() : { rewarded: false };
    if (!res || !res.rewarded) {
      showToast(t('ads.failed'));
      return false;
    }
    return true;
  }
  function applyAdSlotLabels() {
    const rev = $('btn-revive-ad');
    if (rev) rev.innerHTML = `${t('ads.revive')}${ADS_ENABLED ? '' : ` <i class="ad-soon">${t('ads.soon')}</i>`}`;
  }
  function renderGachaAdSlot(save) {
    const used = save.freeAdGachaDate === dateKey();
    const btnLabel = used ? '✓' : (ADS_ENABLED ? t('sp.claim') : t('ads.soon'));
    return `<div class="gacha-ad-slot">
      <div>
        <b>${t('ads.gacha')}${ADS_ENABLED ? '' : ` <i class="ad-soon">${t('ads.soon')}</i>`}</b>
        <small>${used ? t('ads.gachaUsed') : t('ads.slotTitle')}</small>
      </div>
      <button class="btn-cartoon btn-blue" id="btn-gacha-ad" type="button" ${used ? 'disabled' : ''}>${btnLabel}</button>
    </div>`;
  }
  async function handleFreeAdGacha(body) {
    const save = getSave();
    if (save.freeAdGachaDate === dateKey()) { showToast(t('ads.gachaUsed')); return; }
    if (!(await requestRewarded('gacha'))) return;
    save.freeAdGachaDate = dateKey();
    persist();
    runGacha(1, 0, body);
  }

  // ---------- ⚡ 빠른 색칠 (1탭 즉시 클리어 · 보상 70%) ----------
  function doQuickClear(stageId) {
    const save = getSave();
    ensureSeasonRollover(save);
    const st = getStage(stageId);
    if (!save.unlockedStages.includes(st.id)) return false;
    if (!(save.clearedStages || []).includes(st.id)) { showToast(t('rank.stageNone')); return false; }
    const qc = quickClearInfo(save);
    if (qc.left <= 0 && qc.tickets <= 0) {
      SFX.playHit();
      showToast(t('qc.needTicket'));
      return false;
    }
    if (qc.left > 0) save.quickClearUsed = qc.used + 1;
    else save.quickTickets = Math.max(0, qc.tickets - 1);
    const prevPower = powerOf(save);
    const hyperMul = save.hyperMode ? HYPER.rewardMult : 1;
    const boostMul = save.noAdsBoost ? 2.0 : 1.0;
    const coins = Math.round((280 + (st.clearTime || 180) * 2) * st.rewardMult * hyperMul * boostMul * 0.7);
    const gems = Math.max(1, Math.round(12 * st.rewardMult * 0.7));
    const seasonPts = 15 + st.num * 3;
    const passXp = 30;
    save.coins += coins;
    save.gems += gems;
    save.stageClears = (save.stageClears || 0) + 1;
    save.totalRuns = (save.totalRuns || 0) + 1;
    if (!save.clearedStages.includes(st.id)) save.clearedStages.push(st.id);
    if (!save.stageBest || typeof save.stageBest !== 'object') save.stageBest = {};
    if (!save.stageBest[st.id]) save.stageBest[st.id] = (st.clearTime || 180);
    awardSeason(save, seasonPts, passXp);
    checkStageAutoUnlock(save);
    checkArcanaUnlocks();
    advanceGuide(save);
    persist();
    const newPower = powerOf(save);
    SFX.playEvolve();
    refreshPower(prevPower);
    renderLobby();
    const qc2 = quickClearInfo(save);
    const d = newPower - prevPower;
    $('qc-title').textContent = t('qc.title');
    $('qc-sub').textContent = t('qc.sub', { stage: `Stage ${st.num} · ${L(st)}` });
    $('qc-rows').innerHTML = `
      <div class="qc-row"><span>🪙 ${t('qc.gold')}</span><b>+${coins.toLocaleString()}</b></div>
      <div class="qc-row"><span>💎 ${t('qc.gems')}</span><b>+${gems.toLocaleString()}</b></div>
      <div class="qc-row"><span>⭐ ${t('qc.xp')}</span><b>+${passXp}</b></div>
      <div class="qc-row power"><span>🎨 ${t('qc.power')}</span><b class="${d > 0 ? 'up' : ''}">${d > 0 ? `+${fmtPowerFull(d)} ▲` : t('qc.noPower')}</b></div>`;
    $('qc-remain').textContent = t('qc.remaining', { n: qc2.left, k: qc2.tickets });
    $('quickclear-modal').classList.remove('hidden');
    return true;
  }

  // ---------- v32 신규 모달 · 버튼 연결 ----------
  $('btn-rival-close').onclick = () => $('rival-modal').classList.add('hidden');
  $('btn-qc-close').onclick = () => {
    $('quickclear-modal').classList.add('hidden');
    if (!$('drawer-modal').classList.contains('hidden') && currentDrawerTab === 'stages') openDrawer('stages');
  };
  $('btn-go-quickclear').onclick = () => {
    const save = getSave();
    const stageId = save.selectedStage;
    fadeTransition(() => {
      goBackToGameover = false;
      $('gameover-modal').classList.add('hidden');
      $('hud-ui').classList.add('hidden');
      $('lobby-ui').classList.remove('hidden');
      SFX.setBoss(false);
      SFX.setFever(false);
      SFX.playTrack('main');
      if (game) { game.scene.stop('BattleScene'); game.scene.start('BootScene'); }
      activeScene = null;
      renderLobby();
      doQuickClear(stageId);
    });
  };
  $('btn-revive-ad').onclick = async () => {
    if (!activeScene) return;
    if (activeScene.adRevived) { showToast(t('ads.reviveUsed')); return; }
    if (!(await requestRewarded('revive'))) return;
    activeScene.adRevived = true;
    goBackToGameover = false;
    $('gameover-modal').classList.add('hidden');
    SFX.startBGM();
    activeScene.reviveWithRainbow();
  };
  const speedBtnEl = $('btn-speed');
  if (speedBtnEl) speedBtnEl.onclick = () => {
    const s = getSave();
    s.battleSpeed = s.battleSpeed === 2 ? 1 : 2;
    persist();
    SFX.playPop();
    if (activeScene) { activeScene.speedMult = s.battleSpeed; activeScene.applySpeed(); }
    showToast(t(s.battleSpeed === 2 ? 'hud.speedToastOn' : 'hud.speedToastOff'));
  };
  const powerBadgeEl = $('power-badge');
  if (powerBadgeEl) {
    powerBadgeEl.setAttribute('role', 'button');
    powerBadgeEl.setAttribute('tabindex', '0');
    powerBadgeEl.onclick = () => { SFX.playPop(); rankTab = 'power'; openDrawer('ranking'); };
    powerBadgeEl.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); powerBadgeEl.onclick(); } };
  }
  applyAdSlotLabels();

  // ---------- Phaser 3 프리로드 씬 + 전투 씬 ----------
  class BootScene extends Phaser.Scene {
    constructor() {
      super('BootScene');
    }
    preload() {
      this.load.image('tile_meadow', 'assets/tile_meadow.png?v=11');
      this.load.image('tile_beach', 'assets/tile_beach.png?v=11');
      this.load.image('tile_candy', 'assets/tile_candy.png?v=11');
      this.load.image('tile_cosmos', 'assets/tile_cosmos.png?v=11');
      this.load.image('tile_snow', 'assets/tile_snow.png?v=11');
      this.load.image('tile_castle', 'assets/tile_castle.png?v=11');
    }
  }

  class BattleScene extends Phaser.Scene {
    constructor() {
      super('BattleScene');
    }

    create() {
      activeScene = this;
      this.physics.world.resume();
      // v32: 전투 배속(1x/2x) · 슬로모 배율 · 광고 부활 여부
      this.speedMult = getSave().battleSpeed === 2 ? 2 : 1;
      this.slowMoScale = 1;
      this.adRevived = false;
      // v19: 씬이 재시작되면 이전 판의 풀링 오브젝트가 파괴되어 있으므로 새로 만든다
      this._floatPool = null;
      this._equipSig = null;
      this.makeProceduralTextures();

      this.save = getSave();
      this.stage = getStage(this.save.selectedStage);
      this.powerAtStart = powerOf(this.save); // v31: 결과 화면 전투력 델타 기준
      this.hero = getHero(this.save.selectedHero);
      // v22: 모찌 캐릭터·적 몬스터·필드 아이템을 canvas 아트로 생성
      this.makeAvatarTextures();
      this.makeMobTextures();
      this.makePickupTextures();
      this.makeBreakableTextures();
      this.perk = HERO_PERKS[this.hero.id] || {};
      this.heroLv = this.save.heroLevels[this.hero.id] || 1;
      const vipAtk = this.save.vipActive ? 1.15 : 1.0;
      const secAtk = (this.save.secretsUnlocked || []).includes('sec_boss3') ? 1.15 : 1.0;
      const secSpd = (this.save.secretsUnlocked || []).includes('sec_nohit') ? 1.1 : 1.0;
      const boostSpd = this.save.noAdsBoost ? 1.15 : 1.0;
      const boostGreed = this.save.noAdsBoost ? 2.0 : 1.0;
      this.paintBonusMult = (this.save.secretsUnlocked || []).includes('sec_paint40') ? 1.2 : 1.0;
      // v32: 코스튬 보유 효과 (보유한 만큼 · 상한 +15%)
      const cb = costumeBonus(this.save);
      this.atkMult = this.hero.atkMult * (1 + (this.heroLv - 1) * 0.12) * (1 + (this.save.upgrades.atk || 0) * 0.1) * vipAtk * secAtk * (1 + cb.atk / 100);
      this.spdMult = this.hero.spdMult * (1 + (this.save.upgrades.spd || 0) * 0.06) * secSpd * boostSpd;
      this.magnetRadius = 115 * (1 + (this.save.upgrades.magnet || 0) * 0.2) * (this.perk.magnet || 1);
      this.greedMult = (1 + (this.save.upgrades.greed || 0) * 0.15) * this.stage.rewardMult * (this.save.vipActive ? 2.0 : 1.0) * boostGreed * (1 + cb.gold / 100);
      this.noHitTime = 0;
      // v23: 콤보 · 히트스톱 · 젬 연쇄
      this.combo = 0;
      this.comboTimer = 0;
      this.comboMax = 0;
      this.hitstopUntil = 0;
      this.enemySlowUntil = 0;
      this.gemChain = 0;
      this.gemChainAt = 0;
      this.pendingLevelUps = 0;
      this.stageCleared = false;
      this.feverActive = false;
      const cEl = $('hud-combo');
      if (cEl) { cEl.classList.add('hidden'); cEl.className = 'combo-badge hidden'; }
      const ffEl = $('fever-frame');
      if (ffEl) ffEl.classList.remove('on');

      // v17: 하이퍼 모드 · 아르카나 · 크리티컬
      // v19: 일일 도전 규칙 (스테이지·무기 제한 대신 체력·스폰·보스 시각 변형)
      const dailyRun = runDaily;
      runDaily = false;
      this.daily = dailyRun ? getDailyChallenge() : null;
      this.dailyMods = (this.daily && this.daily.mods) || {};
      this.dailyGranted = false;
      this.hyper = !!this.save.hyperMode;
      this.hyperReward = this.hyper ? HYPER.rewardMult : 1;
      this.xpPerGem = 3 * (this.hyper ? HYPER.xpMult : 1);
      if (this.hyper) this.greedMult *= HYPER.rewardMult;
      this.arcanas = [];
      this.bossKillsThisRun = 0;
      this.secondArcanaOffered = false;
      this.limitBreak = 0;
      this.critChance = 0.12 + (this.perk.crit || 0);
      this.critMult = 1.85;
      this.feverGainMult = 1;
      this.feverDuration = 8.0 + (this.perk.feverDur || 0);
      this.nextEliteAt = 22;
      this.eliteCount = 0;
      this.bossPending = false;
      this.bossWarnPos = null;
      this.lastHurt = 0;
      // v25: 회피 대시 (짧은 무적) · 초반 템포 · 필드 오브젝트
      this.dashReadyAt = 0;
      this.dashUntil = 0;
      this.dashInvulnUntil = 0;
      this.dashVx = 0;
      this.dashVy = 0;
      this.dashGhostAt = 0;
      this.dashCount = 0;
      this.firstLevelAt = 0;
      this.siege1Done = false;
      this.breakKills = 0;
      this.jackpotCount = 0;
      this.lastJackpotTier = 0;
      // v28: 루프 스플래시(최근 궤적 버퍼) · 물감통(6초 폭발 물감) 상태
      this.loopTrail = [];
      this.loopCdUntil = 0;
      this.loopCount = 0;
      this.loopGfx = this.add.graphics().setDepth(4.6);
      this.canUntil = 0;
      this.canDur = 0;
      this.canZones = [];
      this.canZonesDone = 0;
      this.canCheckAt = 0;
      this.canStampAt = 0;
      this.canFxT = 0;

      // 고화질 심리스 스테이지 지형 타일 + 2.5D 월드 오브젝트 + 환경 파티클 + 실시간 페인트 RenderTexture
      this.physics.world.setBounds(0, 0, WORLD, WORLD);
      const tileKey = `tile_${this.stage.id}`;
      const bgTile = this.add.tileSprite(WORLD / 2, WORLD / 2, WORLD, WORLD, tileKey);
      bgTile.setTileScale(1.0, 1.0);
      // 맵 외곽 경계 프레임
      const border = this.add.graphics().setDepth(2);
      border.lineStyle(12, 0x1e1b4b, 0.5);
      border.strokeRect(6, 6, WORLD - 12, WORLD - 12);
      // v24: 누적 RenderTexture 대신 시간이 지나면 사라지는 물감 방울 풀
      this.paintBlobs = [];
      this.paintPool = [];
      this.fxInit();
      // v29: 색감 구역+월드 장식+울타리를 캔버스 텍스처 1장으로 구워 Graphics 재삼각분할 제거
      this.spawnStageFloor();
      this.spawnAmbientParticles();
      this.initStageGimmick();
      this.paintedCells = new Uint8Array(GRID_N * GRID_N);
      this.paintedCount = 0;

      // 그룹
      this.enemies = this.physics.add.group();
      this.gems = this.physics.add.group();
      this.chests = this.physics.add.group();
      this.projectiles = this.physics.add.group();
      this.eBullets = this.physics.add.group();
      this.pickups = this.physics.add.group();
      // v25: 부숴먹는 필드 오브젝트 (물감 항아리·선물 상자)
      this.breakables = this.physics.add.group();
      this.rollers = [];

      // 플레이어 (물리 바디는 보이지 않게 두고, 모찌 아트를 별도 스프라이트로 그린다)
      this.playerShadow = this.add.ellipse(WORLD / 2, WORLD / 2 + 24, 46, 16, 0x1e1b4b, 0.22).setDepth(9);
      this.feverAura = this.add.circle(WORLD / 2, WORLD / 2, 54, 0xffd400, 0.28).setDepth(8).setVisible(false);
      this.player = this.physics.add.sprite(WORLD / 2, WORLD / 2, `hero_${this.hero.id}`).setDepth(10).setVisible(false);
      this.player.setDisplaySize(78, 78);
      this.player.body.setCircle(22, this.player.width / 2 - 22, this.player.height / 2 - 22);
      this.player.setCollideWorldBounds(true);
      this.avatar = this.add.sprite(WORLD / 2, WORLD / 2, `hero_${this.hero.id}`).setDepth(10);
      this.avatar.setDisplaySize(78, 78);
      this.avatarBaseScale = 78 / HeroArt.SIZE;
      this.expr = 'happy';
      this.exprUntil = 0;
      this.hopT = 0;
      this.trailT = 0;
      this.faceLeft = false;
      this.fieldBoostUntil = 0;

      // 체력바
      this.hpBg = this.add.rectangle(WORLD / 2, WORLD / 2 + 40, 54, 8, 0x1e1b4b).setDepth(12);
      this.hpFill = this.add.rectangle(WORLD / 2, WORLD / 2 + 40, 50, 5, 0x10d998).setDepth(13);
      this.setupCostumeVisual(); // v32: 착용 코스튬 외형

      this.cameras.main.setBounds(0, 0, WORLD, WORLD);
      this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
      this.createBossPointer();

      // 상태
      this.hp = 100 + (this.save.upgrades.hp || 0) * 15;
      this.maxHp = this.hp;
      if (this.dailyMods.hp) {
        this.maxHp = Math.max(30, Math.round(this.maxHp * this.dailyMods.hp));
        this.hp = this.maxHp;
      }
      this.feverMult = 1 + (this.save.upgrades.fever || 0) * 0.12;
      this.defMult = Math.max(0.65, 1 - (this.save.upgrades.def || 0) * 0.05);
      this.freeRevives = this.save.upgrades.revive || 0;
      this.baseCdMult = Math.max(0.65, 1 - (this.save.upgrades.cd || 0) * 0.04) * (this.perk.cd || 1);
      this.baseAreaMult = 1 + (this.save.upgrades.area || 0) * 0.08 + (this.perk.area || 0);
      this.baseAreaMult *= (1 + cb.area / 100); // v32: 코스튬 색칠 범위 보유 효과
      // v23: 무한 모드 (스테이지 클리어 후 해금)
      this.endless = !!this.save.endlessMode && !!this.save.endlessUnlocked && !this.daily;
      this.lv = 1;
      this.xp = 0;
      this.nextXp = 24;
      this.kills = 0;
      this.runGems = 0;
      this.elapsed = 0;
      this.fever = 0;
      this.feverTimer = 0;
      this.paused = false;
      this.boss = null;
      // v30: 스테이지 길이(3~5분)에 맞춘 페이싱 — 보스 일정·단발 이벤트·상자·엘리트 주기·XP 보너스 구간을 비율로 맞춘다
      const clearTimeSec = this.stage.clearTime || 120;
      this.clearTimeSec = clearTimeSec;
      this.bossSchedule = this.dailyMods.bossAt
        ? [this.dailyMods.bossAt, Math.max(this.dailyMods.bossAt + 35, clearTimeSec - 50)]
        : [Math.round(clearTimeSec * 0.44), clearTimeSec - 50];
      this.bossIdx = 0;
      this.nextBossAt = this.bossSchedule[0];
      this.chestInterval = Math.max(30, Math.round(clearTimeSec / 6));
      this.nextChestAt = this.chestInterval;
      this.siegeAt = Math.round((clearTimeSec * 32) / 180);      // 180→32 · 240→43 · 300→53
      this.raidAt = Math.round(clearTimeSec / 3);               // 180→60 · 240→80 · 300→100
      this.chestRushAt = Math.round(clearTimeSec / 2);          // 180→90 · 240→120 · 300→150
      this.eliteInterval = Math.max(18, clearTimeSec / 9.5);
      this.xpBonusUntil = clearTimeSec * 0.65;                  // 초반 추가 보석 구간(비율)
      this.slowMoUntil = 0;
      this.camKickUntil = 0;
      this.applySpeed(); // v32: 1x/2x 배속·슬로모를 한 곳에서 관리 (기본 timeScale 1 포함)

      // 무기·패시브·진화 보유 현황 (뱀서식 6+6 슬롯)
      this.baseAtkMult = this.atkMult;
      this.baseSpdMult = this.spdMult;
      this.baseMagnet = this.magnetRadius;
      this.cdMult = this.baseCdMult || 1.0;
      this.areaMult = this.baseAreaMult || 1.0;
      this.weapons = {};
      this.passives = {};
      this.evolved = {};
      this.addWeapon(this.hero.startWeapon);

      // 무기 쿨타임 타이머
      this.wTimers = { hammer: 0, bubble: 0, duck: 0, popcorn: 0, lemon: 0, balloon: 0, note: 0, prism: 0, fan: 0, snowball: 0, meteor: 0, thunder: 0 };

      // 입력 (키보드 + 터치 가상 조이스틱)
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keys = this.input.keyboard.addKeys('W,A,S,D');
      this.joy = { active: false, sx: 0, sy: 0, dx: 0, dy: 0 };
      this.joyBase = this.add.circle(0, 0, 44, 0x1e1b4b, 0.18).setScrollFactor(0).setDepth(50).setVisible(false);
      this.joyKnob = this.add.circle(0, 0, 20, 0xff4d8d, 0.75).setScrollFactor(0).setDepth(51).setVisible(false);

      this.input.on('pointerdown', (p) => {
        if (this.paused) return;
        this.joy = { active: true, sx: p.x, sy: p.y, dx: 0, dy: 0 };
        this.joyBase.setPosition(p.x, p.y).setVisible(true);
        this.joyKnob.setPosition(p.x, p.y).setVisible(true);
      });
      this.input.on('pointermove', (p) => {
        if (!this.joy.active) return;
        const ang = Math.atan2(p.y - this.joy.sy, p.x - this.joy.sx);
        const dist = Math.min(44, Phaser.Math.Distance.Between(this.joy.sx, this.joy.sy, p.x, p.y));
        this.joy.dx = Math.cos(ang) * (dist / 44);
        this.joy.dy = Math.sin(ang) * (dist / 44);
        this.joyKnob.setPosition(this.joy.sx + Math.cos(ang) * dist, this.joy.sy + Math.sin(ang) * dist);
      });
      this.input.on('pointerup', () => {
        this.joy.active = false;
        this.joy.dx = 0;
        this.joy.dy = 0;
        this.joyBase.setVisible(false);
        this.joyKnob.setVisible(false);
      });
      // v25: 대시 키 (Space / Shift)
      this.input.keyboard.on('keydown-SPACE', () => this.tryDash());
      this.input.keyboard.on('keydown-SHIFT', () => this.tryDash());

      // 충돌 처리
      this.physics.add.overlap(this.projectiles, this.enemies, this.onProjHit, null, this);
      this.physics.add.overlap(this.player, this.enemies, this.onPlayerHit, null, this);
      this.physics.add.overlap(this.player, this.eBullets, this.onEnemyBulletHit, null, this);
      this.physics.add.overlap(this.player, this.gems, this.onCollectGem, null, this);
      this.physics.add.overlap(this.player, this.chests, this.onCollectChest, null, this);
      this.physics.add.overlap(this.player, this.pickups, this.onPickField, null, this);
      // v25: 발사체·대시로 필드 오브젝트를 부순다
      this.physics.add.overlap(this.projectiles, this.breakables, this.onProjHitBreakable, null, this);

      // v22: 미니맵 + 필드 오브젝트 스폰
      this.initMinimap();
      this.spawnInitialPickups();
      this.nextPickupAt = this.elapsed + 6;
      // v25: 시작 직후 템포 + 부술 수 있는 오브젝트
      this.spawnInitialBreakables();
      this.nextBreakableAt = this.elapsed + 6;
      this.earlyRush();

      // 스폰 루프 (하이퍼 모드·일일 도전은 더 빠르게)
      const baseSpawnDelay = this.hyper ? HYPER.spawnDelay : 800;
      this.spawnDelay = Math.round(baseSpawnDelay / (this.dailyMods.spawn || 1));
      this.time.addEvent({ delay: this.spawnDelay, loop: true, callback: () => !this.paused && this.spawnWave() });
      this.time.addEvent({ delay: 160, loop: true, callback: () => !this.paused && this.trailPaint() });

      // 시작 시 중앙 깔끔한 스플래시 한 방
      this.stampSplash(this.player.x, this.player.y, 85, this.hero.color);
      // 판 시작 전 고른 룬 적용
      runArcanas.forEach((id) => this.applyArcana(id));
      // v28: 고리 닫기 힌트는 처음 한 번만 짧게
      if (this.save && !this.save.loopHintShown) {
        this.save.loopHintShown = true;
        persist();
        setTimeout(() => showToast(t('loop.hint')), 1300);
      }
      this.updateHUD();
      this.showStageIntro();
      SFX.playTrack(this.stage.id);
    }

    // v32: 1x / 2x 전투 배속 — 물리·씬 타이머·트윈을 함께 스케일, 슬로모 배율은 그 위에 곱한다
    applySpeed() {
      const s = this.speedMult || 1;
      if (this.physics && this.physics.world) {
        const slow = this.slowMoUntil ? (this.slowMoScale || 1) : 1;
        this.physics.world.timeScale = slow / s;
      }
      if (this.time) this.time.timeScale = s;
      if (this.tweens) this.tweens.timeScale = s;
      this.updateSpeedBtn();
    }
    updateSpeedBtn() {
      const b = $('btn-speed');
      if (!b) return;
      const on = (this.speedMult || 1) >= 2;
      if (b.dataset.on !== String(on)) {
        b.dataset.on = String(on);
        b.textContent = on ? '2×' : '1×';
        b.classList.toggle('on', on);
      }
    }
    // v32: 착용 코스튬 외형 — 테두리(후광 링) / 그 외(아바타 위 아이콘)
    setupCostumeVisual() {
      const c = COSTUMES.find((x) => x.id === this.save.costumeEquipped);
      if (!c || c.id === 'c001') return;
      if (c.type === 'frame') {
        this.costumeHalo = this.add.image(this.player.x, this.player.y, 'ring_tex').setDepth(9.5).setTint(0xffd400).setAlpha(0.85).setScale(1.15);
      } else {
        this.costumeTag = this.add.text(this.player.x, this.player.y - 52, c.icon, { fontFamily: 'Jua', fontSize: '24px' }).setOrigin(0.5).setDepth(14);
      }
    }

    makeProceduralTextures() {
      if (!this.textures.exists('grid_bg')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xf8fdf4, 1);
        g.fillRect(0, 0, 90, 90);
        g.fillStyle(0xeef9e8, 0.7);
        g.fillRect(0, 0, 45, 45);
        g.fillRect(45, 45, 45, 45);
        g.lineStyle(1.5, 0xdcf0d4, 0.8);
        g.strokeRect(0, 0, 90, 90);
        g.fillStyle(0xffd400, 0.35);
        g.fillCircle(22, 22, 3);
        g.fillStyle(0xff4d8d, 0.3);
        g.fillCircle(68, 66, 2.5);
        g.generateTexture('grid_bg', 90, 90);
        g.destroy();
      }
      if (!this.textures.exists('splat_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xffffff, 0.82);
        g.fillCircle(64, 64, 42);
        g.fillCircle(34, 48, 18);
        g.fillCircle(94, 52, 16);
        g.fillCircle(56, 26, 14);
        g.fillCircle(76, 98, 17);
        g.generateTexture('splat_tex', 128, 128);
        g.destroy();
      }
      if (!this.textures.exists('bubble_tex')) {
        const g = this.make.graphics({ add: false });
        g.lineStyle(4, 0xffffff, 0.95);
        g.fillStyle(0x7dd3fc, 0.55);
        g.fillCircle(20, 20, 17);
        g.strokeCircle(20, 20, 17);
        g.fillStyle(0xffffff, 0.9);
        g.fillCircle(14, 13, 4);
        g.generateTexture('bubble_tex', 40, 40);
        g.destroy();
      }
      if (!this.textures.exists('duck_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xffd400, 1);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.fillCircle(20, 22, 14);
        g.strokeCircle(20, 22, 14);
        g.fillStyle(0xff7a00, 1);
        g.fillTriangle(30, 18, 39, 22, 30, 26);
        g.fillStyle(0x1e1b4b, 1);
        g.fillCircle(25, 17, 2.5);
        g.generateTexture('duck_tex', 42, 42);
        g.destroy();
      }
      if (!this.textures.exists('popcorn_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xfffbeb, 1);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.fillCircle(16, 16, 11);
        g.strokeCircle(16, 16, 11);
        g.fillStyle(0xffd400, 0.9);
        g.fillCircle(14, 14, 5);
        g.generateTexture('popcorn_tex', 32, 32);
        g.destroy();
      }
      if (!this.textures.exists('gem_xp')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0x38bdf8, 1);
        g.lineStyle(2.5, 0x1e1b4b, 1);
        g.fillCircle(12, 12, 8);
        g.strokeCircle(12, 12, 8);
        g.generateTexture('gem_xp', 24, 24);
        g.destroy();
      }
      if (!this.textures.exists('gem_dia')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xff4d8d, 1);
        g.lineStyle(2.5, 0x1e1b4b, 1);
        g.fillTriangle(14, 3, 25, 14, 14, 25);
        g.fillTriangle(14, 3, 3, 14, 14, 25);
        g.generateTexture('gem_dia', 28, 28);
        g.destroy();
      }
      if (!this.textures.exists('chest_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xfacc15, 1);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.fillRoundedRect(4, 10, 36, 26, 6);
        g.strokeRoundedRect(4, 10, 36, 26, 6);
        g.fillStyle(0xf97316, 1);
        g.fillRect(4, 18, 36, 6);
        g.fillStyle(0xff4d8d, 1);
        g.fillCircle(22, 21, 5);
        g.generateTexture('chest_tex', 44, 42);
        g.destroy();
      }
      if (!this.textures.exists('lemon_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xfef08a, 1);
        g.lineStyle(2.5, 0x1e1b4b, 1);
        g.fillCircle(12, 12, 9);
        g.strokeCircle(12, 12, 9);
        g.generateTexture('lemon_tex', 24, 24);
        g.destroy();
      }
      if (!this.textures.exists('balloon_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xfb7185, 1);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.fillCircle(18, 16, 14);
        g.strokeCircle(18, 16, 14);
        g.fillStyle(0xffffff, 0.7);
        g.fillCircle(13, 11, 4);
        g.generateTexture('balloon_tex', 36, 36);
        g.destroy();
      }
      if (!this.textures.exists('note_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xc084fc, 1);
        g.lineStyle(2.5, 0x1e1b4b, 1);
        g.fillCircle(14, 16, 8);
        g.strokeCircle(14, 16, 8);
        g.fillRect(19, 4, 4, 12);
        g.generateTexture('note_tex', 28, 28);
        g.destroy();
      }
      if (!this.textures.exists('dot_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xffffff, 0.18);
        g.fillCircle(16, 16, 15);
        g.fillStyle(0xffffff, 0.45);
        g.fillCircle(16, 16, 10);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(16, 16, 6);
        g.generateTexture('dot_tex', 32, 32);
        g.destroy();
      }
      if (!this.textures.exists('ink_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0x7c2d12, 1);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.fillCircle(14, 14, 10);
        g.strokeCircle(14, 14, 10);
        g.fillStyle(0xffffff, 0.55);
        g.fillCircle(10, 9, 3);
        g.generateTexture('ink_tex', 28, 28);
        g.destroy();
      }
      // v29: 충격파 링·피격 플래시용 발광 텍스처 (도형 Arc + tween 대신 풀링 이미지로 그린다)
      if (!this.textures.exists('ring_tex')) {
        const cv = document.createElement('canvas');
        cv.width = 128; cv.height = 128;
        const c = cv.getContext('2d');
        const gr = c.createRadialGradient(64, 64, 34, 64, 64, 62);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(0.45, 'rgba(255,255,255,0.18)');
        gr.addColorStop(0.72, 'rgba(255,255,255,0.95)');
        gr.addColorStop(0.87, 'rgba(255,255,255,0.30)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr;
        c.fillRect(0, 0, 128, 128);
        this.textures.addCanvas('ring_tex', cv);
      }
      if (!this.textures.exists('flash_tex')) {
        const cv = document.createElement('canvas');
        cv.width = 128; cv.height = 128;
        const c = cv.getContext('2d');
        const gr = c.createRadialGradient(64, 64, 2, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.5, 'rgba(255,255,255,0.82)');
        gr.addColorStop(0.8, 'rgba(255,255,255,0.28)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr;
        c.fillRect(0, 0, 128, 128);
        this.textures.addCanvas('flash_tex', cv);
      }
    }

    // ---------- v22: canvas 아트 텍스처 ----------
    makeAvatarTextures() {
      const exprs = ['happy', 'determined', 'hurt', 'joy'];
      const hero = this.hero;
      exprs.forEach((ex) => {
        const key = ex === 'happy' ? `hero_${hero.id}` : `hero_${hero.id}_${ex}`;
        if (this.textures.exists(key)) return;
        const cv = HeroArt.toCanvas(HeroArt.SIZE, (ctx) => HeroArt.renderHero(ctx, hero, { expr: ex, t: 0 }));
        this.textures.addCanvas(key, cv);
      });
    }

    makeMobTextures() {
      ['mob_ink', 'mob_dust', 'mob_octo', 'mob_boss'].forEach((kind) => {
        if (this.textures.exists(kind)) return;
        const cv = HeroArt.toCanvas(HeroArt.SIZE, (ctx) => HeroArt.renderMob(ctx, kind, { t: 0 }));
        this.textures.addCanvas(kind, cv);
      });
    }

    makePickupTextures() {
      ['rainbow', 'magnet', 'bomb', 'heal'].forEach((kind) => {
        const key = `pick_${kind}`;
        if (this.textures.exists(key)) return;
        const cv = HeroArt.toCanvas(HeroArt.SIZE, (ctx) => HeroArt.renderPickup(ctx, kind));
        this.textures.addCanvas(key, cv);
      });
      // v28: 물감통(Paint Can) — 주울 수 있는 아이콘
      if (!this.textures.exists('pick_can')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xffd400, 1);
        g.fillRoundedRect(12, 20, 40, 36, 8);
        g.lineStyle(3.5, 0x1e1b4b, 1);
        g.strokeRoundedRect(12, 20, 40, 36, 8);
        g.fillStyle(0x38bdf8, 1);
        g.fillEllipse(32, 20, 40, 14);
        g.strokeEllipse(32, 20, 40, 14);
        g.lineStyle(3.5, 0x1e1b4b, 1);
        g.beginPath();
        g.arc(32, 18, 14, Math.PI, Math.PI * 2);
        g.strokePath();
        [0xff4d8d, 0x00d5ff, 0xa855f7].forEach((c, i) => {
          g.fillStyle(c, 1);
          g.fillRoundedRect(18 + i * 10, 32, 7, 20 - i * 3, 3);
        });
        g.fillStyle(0xffffff, 0.85);
        g.fillCircle(22, 27, 4);
        g.generateTexture('pick_can', 64, 64);
        g.destroy();
      }
    }

    // 스테이지 색감 구역: 넓은 맵에 색이 다른 물감 구역을 깔아 방향 감각을 준다
    // v22: 여러 개 타원을 매 프레임 겹쳐 그리던 것을 반해상도 텍스처 한 장으로 구워 드로우콜·오버드로 절약
    // v29: 스테이지 바닥 레이어(색감 구역 → 월드 장식 → 외곽 울타리)를 반해상도 캔버스 텍스처 1장으로 굽는다.
    //      (v28까지는 Graphics 2장을 매 프레임 다시 삼각분할 + 반투명 오버레이가 겹겹이 그려졌다)
    spawnStageFloor() {
      const id = this.stage.id;
      const key = `floor_${id}`;
      if (!this.textures.exists(key)) {
        const half = WORLD / 2;
        const cv = document.createElement('canvas');
        cv.width = half;
        cv.height = half;
        const c = cv.getContext('2d');
        c.scale(0.5, 0.5); // 이후 모든 좌표는 월드 좌표(3000) 그대로
        this.drawPaintZones(c);
        const shim = makeCanvasGfx(c);
        this.drawWorldLandmarks(shim, id);
        this.drawFences(shim);
        this.textures.addCanvas(key, cv);
      }
      this.zoneImg = this.add.image(0, 0, key).setOrigin(0, 0).setScale(2).setDepth(0.4);
    }

    // 스테이지 색감 구역: 넓은 맵에 색이 다른 물감 구역을 깔아 방향 감각을 준다
    drawPaintZones(c) {
      const cols = {
        meadow: [0xc7f9a8, 0xfff3a8, 0xd9c7ff, 0xffd6e8],
        beach: [0xbae6fd, 0xfef3c7, 0xa7f3d0, 0xffe4b5],
        candy: [0xffd1e8, 0xc7e9ff, 0xfff0b3, 0xe5d4ff],
        cosmos: [0xd8c4ff, 0xb8d4ff, 0xffc9f0, 0xc4fff0],
        snow: [0xe0f2fe, 0xffffff, 0xcfe8ff, 0xe8f7ff],
        castle: [0xfff2b8, 0xf0d4ff, 0xffe0c7, 0xd6f5ff],
      }[this.stage.id] || [0xffffff];
      for (let i = 0; i < 26; i++) {
        const x = 220 + Math.random() * (WORLD - 440);
        const y = 220 + Math.random() * (WORLD - 440);
        const rx = 220 + Math.random() * 260;
        const ry = 200 + Math.random() * 240;
        const col = cols[i % cols.length];
        const g = c.createRadialGradient(x, y, rx * 0.15, x, y, Math.max(rx, ry));
        const hex = `#${col.toString(16).padStart(6, '0')}`;
        g.addColorStop(0, hex + '66');
        g.addColorStop(0.7, hex + '40');
        g.addColorStop(1, hex + '00');
        c.fillStyle = g;
        c.save();
        c.translate(x, y);
        c.scale(1, ry / Math.max(rx, ry));
        c.beginPath();
        c.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    // 외곽 울타리(물감 묻은 기동) — 맵 경계를 눈으로 확인 (v29: 바닥 텍스처에 굽는다)
    drawFences(g) {
      const step = 300;
      const post = (x, y, w, h, dotY, dotR) => {
        g.fillStyle(0xf5e6c8, 1);
        g.fillRect(x - w / 2, y - h / 2, w, h);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.strokeRect(x - w / 2, y - h / 2, w, h);
        g.fillStyle(PALETTE[Math.floor(Math.random() * PALETTE.length)], 0.95);
        g.fillCircle(x, y + dotY, dotR);
      };
      for (let x = 60; x <= WORLD - 60; x += step) {
        [60, WORLD - 60].forEach((y) => post(x, y, 14, 30, -16, 7));
      }
      for (let y = 60; y <= WORLD - 60; y += step) {
        [60, WORLD - 60].forEach((x) => post(x, y, 30, 14, -12, 6));
      }
    }

    // ---------- v22: 미니맵 ----------
    initMinimap() {
      this.mmCanvas = document.getElementById('minimap-canvas');
      this.mmCtx = this.mmCanvas ? this.mmCanvas.getContext('2d') : null;
      this.mmNextAt = 0;
      this.mmSize = 200;
      this.mmBg = this.mmCtx ? this.mmCtx.createLinearGradient(0, 0, 200, 200) : null;
      if (this.mmBg) {
        this.mmBg.addColorStop(0, 'rgba(30,24,70,0.82)');
        this.mmBg.addColorStop(1, 'rgba(14,12,38,0.82)');
      }
    }

    drawMinimap() {
      const c = this.mmCtx;
      if (!c) return;
      const S = this.mmSize;
      const k = S / WORLD;
      c.clearRect(0, 0, S, S);
      c.fillStyle = this.mmBg || 'rgba(20,16,46,0.8)';
      c.fillRect(0, 0, S, S);

      // 색칠한 셀
      const cs = Math.ceil((WORLD / GRID_N) * k) + 1;
      c.fillStyle = 'rgba(255,255,255,0.20)';
      for (let cy = 0; cy < GRID_N; cy++) {
        for (let cx = 0; cx < GRID_N; cx++) {
          if (this.paintedCells[cy * GRID_N + cx]) c.fillRect(cx * cs, cy * cs, cs, cs);
        }
      }

      // 필드 아이템
      this.pickups.getChildren().forEach((p) => {
        if (!p.active) return;
        c.fillStyle = p.mmColor || '#ffd400';
        c.beginPath();
        c.arc(p.x * k, p.y * k, 3.2, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.85)';
        c.lineWidth = 1;
        c.stroke();
      });
      // 보물상자
      c.fillStyle = '#fbbf24';
      this.chests.getChildren().forEach((ch) => {
        if (ch.active) c.fillRect(ch.x * k - 3, ch.y * k - 3, 6, 6);
      });
      // v25: 부술 수 있는 필드 오브젝트
      if (this.breakables) {
        this.breakables.getChildren().forEach((o) => {
          if (!o.active) return;
          c.fillStyle = o.mmColor || '#ff8fb8';
          c.fillRect(o.x * k - 2.5, o.y * k - 2.5, 5, 5);
        });
      }
      // v23: 스테이지 기믹 오브젝트 위치 (젤리·빙판·게이트·룬)
      if (this.gm) {
        const dots = [
          ...this.gm.pads.map((o) => [o.x, o.y, '#ff6b9d']),
          ...this.gm.ice.map((o) => [o.x, o.y, '#7dd3fc']),
          ...this.gm.portals.map((o) => [o.x, o.y, '#a855f7']),
          ...this.gm.runes.map((o) => [o.x, o.y, '#fde047']),
        ];
        dots.forEach(([dx, dy, col]) => {
          c.fillStyle = col;
          c.beginPath();
          c.arc(dx * k, dy * k, 2.6, 0, Math.PI * 2);
          c.fill();
        });
      }
      // 보스
      if (this.boss && this.boss.active) {
        const bx = this.boss.x * k;
        const by = this.boss.y * k;
        c.fillStyle = '#ff2a78';
        c.beginPath();
        c.arc(bx, by, 6, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1.6;
        c.stroke();
        c.fillStyle = '#ffd400';
        c.fillRect(bx - 4, by - 11, 8, 4);
      }
      // 플레이어 (시야 사각형 + 화살표)
      const px = this.player.x * k;
      const py = this.player.y * k;
      const cam = this.cameras.main;
      c.strokeStyle = 'rgba(255,255,255,0.5)';
      c.lineWidth = 1;
      c.strokeRect((cam.worldView.x) * k, (cam.worldView.y) * k, cam.worldView.width * k, cam.worldView.height * k);
      c.save();
      c.translate(px, py);
      c.rotate(this.moveAngle || 0);
      c.fillStyle = '#ffffff';
      c.strokeStyle = '#1e1b4b';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(7, 0);
      c.lineTo(-5, -5);
      c.lineTo(-2, 0);
      c.lineTo(-5, 5);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }

    // ---------- v22: 필드 오브젝트 ----------
    spawnInitialPickups() {
      for (let i = 0; i < 14; i++) {
        this.spawnPickup(i < 4 ? FIELD_ITEMS[i % FIELD_ITEMS.length].kind : undefined, true);
      }
      // v28: 초반에 한 번은 꼭 물감통을 보게 한다
      this.spawnPickup('can', true);
    }

    spawnPickup(forceKind, spread) {
      const total = FIELD_ITEMS.reduce((a, b) => a + b.weight, 0);
      let kind = forceKind;
      if (!kind) {
        let r = Math.random() * total;
        for (const it of FIELD_ITEMS) {
          r -= it.weight;
          if (r <= 0) { kind = it.kind; break; }
        }
        kind = kind || 'heal';
      }
      const ang = Math.random() * Math.PI * 2;
      const dist = spread ? 300 + Math.random() * (WORLD * 0.42) : 420 + Math.random() * 700;
      const x = Phaser.Math.Clamp(this.player.x + Math.cos(ang) * dist, 120, WORLD - 120);
      const y = Phaser.Math.Clamp(this.player.y + Math.sin(ang) * dist, 120, WORLD - 120);
      const p = this.pickups.create(x, y, `pick_${kind}`).setDepth(6);
      p.kind = kind;
      p.setDisplaySize(58, 58);
      p.body.setCircle(24, p.width / 2 - 24, p.height / 2 - 24);
      p.mmColor = kind === 'rainbow' ? '#ff4d8d' : kind === 'magnet' ? '#38bdf8' : kind === 'bomb' ? '#ef4444' : kind === 'can' ? '#ffd400' : '#ff85a8';
      this.tweens.add({ targets: p, y: y - 8, yoyo: true, repeat: -1, duration: 800 + Math.random() * 400, ease: 'Sine.easeInOut' });
      const ring = this.add.circle(x, y + 8, 34, 0xffffff, 0.18).setDepth(5);
      p.ring = ring;
      this.tweens.add({ targets: ring, scale: 1.5, alpha: 0.06, repeat: -1, duration: 900, ease: 'Sine.easeOut' });
      return p;
    }

    onPickField(player, p) {
      if (!p.active || this.paused) return;
      const kind = p.kind;
      const ix = p.x;
      const iy = p.y;
      if (p.ring) p.ring.destroy();
      p.destroy();
      if (kind === 'rainbow') {
        this.fieldBoostUntil = this.elapsed + 8;
        SFX.playBoost();
        this.showFloatText(this.player.x, this.player.y - 72, t('field.rainbow'), '#ff2a78', 18);
        this.cameras.main.flash(200, 255, 220, 120);
        this.paintAt(this.player.x, this.player.y, 220);
      } else if (kind === 'magnet') {
        SFX.playPickup();
        this.showFloatText(this.player.x, this.player.y - 72, t('field.magnet'), '#0284c7', 18);
        this.gems.getChildren().slice().forEach((g) => {
          if (!g.active) return;
          this.tweens.add({ targets: g, x: this.player.x, y: this.player.y, duration: 220 + Math.random() * 160, onComplete: () => g.active && this.onCollectGem(this.player, g) });
        });
      } else if (kind === 'bomb') {
        this.cameras.main.shake(240, 0.01);
        SFX.playBoom();
        this.showFloatText(this.player.x, this.player.y - 72, t('field.bomb'), '#b91c1c', 18);
        this.paintAt(ix, iy, 300);
        this.hitFlash(ix, iy, 150, 0xef4444);
        const boom = this.add.circle(ix, iy, 40, 0xffd400, 0.5).setDepth(15);
        this.tweens.add({ targets: boom, scale: 6, alpha: 0, duration: 320, onComplete: () => boom.destroy() });
        this.enemies.getChildren().slice().forEach((e) => {
          if (e.active && Phaser.Math.Distance.Between(ix, iy, e.x, e.y) < 200) {
            this.damageEnemy(e, (40 + this.elapsed * 1.6) * this.atkMult, ix, iy, 120);
          }
        });
      } else if (kind === 'can') {
        this.activateSplashCan();
      } else {
        const heal = Math.round(this.maxHp * 0.3);
        this.hp = Math.min(this.maxHp, this.hp + heal);
        this.drawHpBar();
        this.setExpr('joy', 700);
        SFX.playPickup();
        this.showFloatText(this.player.x, this.player.y - 72, t('field.heal', { n: heal }), '#db2777', 18);
      }
      this.time.delayedCall(8000 + Math.random() * 6000, () => {
        if (this.scene.isActive() && this.pickups.countActive() < 18) this.spawnPickup();
      });
    }

    // ================= v25: 부숴먹는 필드 오브젝트 =================
    // 물감 항아리 · 선물 상자를 공격(또는 대시)으로 부수면 간식/자석/폭탄/코인이 터진다
    makeBreakableTextures() {
      if (!this.textures.exists('obj_jar')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xff8fb8, 1);
        g.fillRoundedRect(14, 20, 36, 36, 10);
        g.fillStyle(0xffc2d8, 1);
        g.fillRoundedRect(17, 24, 11, 28, 5);
        g.fillStyle(0x38bdf8, 0.92);
        g.fillRoundedRect(31, 28, 9, 22, 4);
        g.fillStyle(0xffffff, 0.95);
        g.fillCircle(26, 37, 5);
        g.fillCircle(40, 37, 5);
        g.fillStyle(0x1e1b4b, 1);
        g.fillCircle(27, 38, 2.3);
        g.fillCircle(41, 38, 2.3);
        g.fillStyle(0xffd400, 1);
        g.fillRoundedRect(11, 13, 42, 10, 5);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.strokeRoundedRect(14, 20, 36, 36, 10);
        g.strokeRoundedRect(11, 13, 42, 10, 5);
        g.generateTexture('obj_jar', 64, 64);
        g.destroy();
      }
      if (!this.textures.exists('obj_gift')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xffd400, 1);
        g.fillRoundedRect(10, 24, 44, 34, 8);
        g.fillStyle(0xff4d8d, 1);
        g.fillRect(29, 24, 8, 34);
        g.fillRect(10, 38, 44, 7);
        g.fillStyle(0xff8fb8, 1);
        g.fillCircle(24, 18, 9);
        g.fillCircle(41, 18, 9);
        g.fillStyle(0xff4d8d, 1);
        g.fillCircle(32, 21, 6);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.strokeRoundedRect(10, 24, 44, 34, 8);
        g.generateTexture('obj_gift', 64, 64);
        g.destroy();
      }
    }

    spawnInitialBreakables() {
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5 + Math.random() * 0.4;
        const d = 230 + Math.random() * 210;
        this.spawnBreakable(this.player.x + Math.cos(a) * d, this.player.y + Math.sin(a) * d);
      }
    }

    spawnBreakable(x, y, kind) {
      if (!this.breakables) return null;
      const k = kind || (Math.random() < 0.5 ? 'jar' : 'gift');
      const b = this.breakables.create(
        Phaser.Math.Clamp(x, 80, WORLD - 80),
        Phaser.Math.Clamp(y, 80, WORLD - 80),
        k === 'jar' ? 'obj_jar' : 'obj_gift'
      ).setDepth(7);
      b.kind = k;
      b.setDisplaySize(56, 56);
      b.hp = 24 + this.elapsed * 1.2;
      b.maxHp = b.hp;
      b.body.setCircle(22, b.width / 2 - 22, b.height / 2 - 22);
      b.setImmovable(true);
      b.mmColor = k === 'jar' ? '#ff8fb8' : '#ffd400';
      const glow = this.add.circle(b.x, b.y + 6, 30, 0xfff3c4, 0.14).setDepth(6);
      b.glow = glow;
      this.tweens.add({ targets: b, y: b.y - 5, yoyo: true, repeat: -1, duration: 700 + Math.random() * 300, ease: 'Sine.easeInOut' });
      return b;
    }

    onProjHitBreakable(proj, obj) {
      if (!proj || !obj || !proj.active || !obj.active) return;
      const now = this.time.now;
      if (now < (obj.hitLock || 0)) return;
      obj.hitLock = now + 80;
      this.damageBreakable(obj, proj.dmg || 12, proj.x, proj.y);
    }

    damageBreakable(obj, dmg, sx, sy) {
      if (!obj || !obj.active) return;
      obj.hp -= dmg;
      obj.setTintFill(0xffffff);
      if (obj.flashTimer) obj.flashTimer.remove(false);
      obj.flashTimer = this.time.delayedCall(60, () => { if (obj.active) obj.clearTint(); });
      this.fxSpark(obj.x, obj.y, obj.kind === 'jar' ? 0xff8fb8 : 0xffd400, 3, { speed: 130, life: 0.22, r: 3.5 });
      this.tweens.add({ targets: obj, scaleX: obj.scaleX * 1.1, scaleY: obj.scaleY * 0.9, yoyo: true, duration: 60 });
      if (obj.hp <= 0) this.breakObject(obj);
    }

    // 범위 공격(망치·메테오·폭발 등)도 오브젝트를 부순다
    damageBreakablesNear(x, y, radius, dmg) {
      if (!this.breakables) return;
      this.breakables.getChildren().slice().forEach((o) => {
        if (!o.active) return;
        if (Phaser.Math.Distance.Between(x, y, o.x, o.y) <= radius) this.damageBreakable(o, dmg, x, y);
      });
    }

    breakObject(obj) {
      if (!obj || !obj.active) return;
      const x = obj.x;
      const y = obj.y;
      const kind = obj.kind;
      if (obj.glow) obj.glow.destroy();
      if (obj.flashTimer) obj.flashTimer.remove(false);
      obj.destroy();
      this.breakKills = (this.breakKills || 0) + 1;
      SFX.playBreak();
      const col = kind === 'jar' ? 0xff8fb8 : 0xffd400;
      this.fxSpark(x, y, col, 12, { speed: 250, life: 0.42, r: 5 });
      this.fxSpark(x, y, 0xffffff, 5, { speed: 150, life: 0.28, r: 4 });
      this.fxRing(x, y, 20, col, { dur: 320, width: 4, scale: 2.6 });
      this.stampSplash(x, y, 90, col);

      const r = Math.random();
      if (r < 0.30) {
        const heal = Math.round(this.maxHp * 0.28) + 6;
        this.hp = Math.min(this.maxHp, this.hp + heal);
        this.drawHpBar();
        this.showFloatText(x, y - 38, t('obj.heal', { n: heal }), '#db2777', 17);
        this.setExpr('joy', 600);
        SFX.playPickup();
      } else if (r < 0.56) {
        // 전체 보석 자석
        this.showFloatText(x, y - 38, t('obj.magnet'), '#0284c7', 17);
        this.fxRingDouble(x, y, 30, 0x38bdf8, { dur: 340, width: 5 });
        this.gems.getChildren().forEach((g) => { g.suckAt = this.time.now + 30; g.suckSpeed = 760; });
        for (let i = 0; i < 4; i++) {
          const a = (Math.PI * 2 * i) / 4 + 0.4;
          this.dropGem(x + Math.cos(a) * 26, y + Math.sin(a) * 26, 'xp');
        }
        SFX.playBoost();
      } else if (r < 0.78) {
        // 화면 물감 폭탄 (전멸기)
        this.cameras.main.flash(240, 255, 255, 255);
        this.cameras.main.shake(220, 0.009);
        this.showFloatText(x, y - 38, t('obj.bomb'), '#b91c1c', 18);
        PALETTE.forEach((c, i) => {
          this.time.delayedCall(i * 45, () => {
            if (this.scene.isActive()) this.fxRing(x, y, 60, c, { dur: 480, width: 6, scale: 4.4, depth: 15, alpha: 0.65 });
          });
        });
        const view = this.cameras.main.worldView;
        const dmg = (80 + this.elapsed * 5) * this.atkMult;
        let killed = 0;
        this.enemies.getChildren().slice().forEach((e) => {
          if (!e.active) return;
          if (e.x > view.x - 140 && e.x < view.right + 140 && e.y > view.y - 140 && e.y < view.bottom + 140) {
            killed++;
            this.damageEnemy(e, dmg, x, y, 80);
          }
        });
        if (killed) this.showFloatText(this.player.x, this.player.y - 66, t('obj.bombKill', { n: killed }), '#ff2a78', 17);
        SFX.playBoom();
      } else {
        const coins = Math.round((28 + Math.random() * 24) * (this.greedMult || 1));
        this.save.coins += coins;
        persist();
        this.showFloatText(x, y - 38, t('obj.coin', { n: coins }), '#b45309', 17);
        for (let i = 0; i < 8; i++) {
          const a = Math.random() * Math.PI * 2;
          this.fxDot(x, y, {
            r: 4, color: 0xffd400, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210 - 60,
            life: 0.5, depth: 14,
          });
        }
        SFX.playGem();
      }
    }

    // ================= v28: 중후반 난이도 곡선 =================
    stageLevel() {
      // v30: 스테이지 길이의 22%마다 웨이브 단계 +1 (3분≈40초·4분≈53초·5분≈66초 간격, 최대 8)
      const ct = this.clearTimeSec || (this.stage && this.stage.clearTime) || 120;
      const step = ct * 0.22;
      if (this.elapsed < step) return 0;
      return Math.min(8, Math.floor(this.elapsed / step));
    }
    stageHpScale() {
      const st = this.stageLevel();
      return st ? 1 + 0.11 * Math.pow(st, 1.35) : 1;
    }
    stageSpdScale() {
      const st = this.stageLevel();
      return st ? 1 + 0.032 * st : 1;
    }

    // ================= v25: 초반 템포 =================
    spawnMobAt(x, y, opts = {}) {
      const keys = ['mob_ink', 'mob_dust', 'mob_octo'];
      const key = opts.key || keys[Math.floor(Math.random() * keys.length)];
      if (!this.save.discoveredMobs.includes(key)) this.save.discoveredMobs.push(key);
      const m = this.enemies.create(Phaser.Math.Clamp(x, 30, WORLD - 30), Phaser.Math.Clamp(y, 30, WORLD - 30), key).setDepth(8);
      m.setDisplaySize(50, 50);
      m.baseScaleX = m.scaleX;
      m.baseScaleY = m.scaleY;
      m.body.setCircle(16, m.width / 2 - 16, m.height / 2 - 16);
      m.hp = (18 + this.elapsed * 0.9) * this.stageHpScale() * this.stage.enemyMult * (this.hyper ? 1.12 : 1) * (this.endless ? 1 + this.elapsed / 260 : 1) * (opts.hpMul || 1);
      m.maxHp = m.hp;
      m.spd = Math.min(210, (65 + Math.min(75, this.elapsed * 0.6)) * this.stageSpdScale()) * (0.9 + this.stage.enemyMult * 0.1) * (this.hyper ? HYPER.enemySpeed : 1) * (this.dailyMods.enemySpd || 1) * (opts.spdMul || 1);
      m.isBoss = false;
      m.frozenUntil = 0;
      return m;
    }

    // 시작 직후: 가까운 먹물 5마리 + 손 닿는 곳에 경험치 구슬 → 8~12초 안에 첫 레벨업
    earlyRush() {
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5 + Math.random() * 0.5;
        const d = 175 + Math.random() * 75;
        this.spawnMobAt(this.player.x + Math.cos(a) * d, this.player.y + Math.sin(a) * d, { spdMul: 1.12 });
      }
    }

    // 32초: 첫 포위 웨이브 + 자석 아이템 (시원한 초반 쾌감)
    miniSiege() {
      this.siege1Done = true;
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n + Math.random() * 0.12;
        const d = 285 + Math.random() * 70;
        this.spawnMobAt(this.player.x + Math.cos(a) * d, this.player.y + Math.sin(a) * d, { spdMul: 1.08 });
      }
      const mp = this.spawnPickup('magnet');
      if (mp) {
        mp.setPosition(this.player.x + 118, this.player.y - 96);
        if (mp.ring) mp.ring.setPosition(mp.x, mp.y + 8);
      }
      this.dropGemBurst(this.player.x, this.player.y, 6, false);
      this.showBanner(t('wave.siege'), t('wave.siegeSub'));
      this.cameras.main.flash(180, 255, 240, 170);
      SFX.playBossWarn();
    }

    showBanner(main, sub) {
      const el = $('hud-stage-intro');
      if (!el) return;
      el.innerHTML = `<div class="si-stage">${main}</div><div class="si-gimmick">${sub || ''}</div>`;
      el.classList.remove('hidden');
      el.classList.add('show');
      if (this._bannerT) clearTimeout(this._bannerT);
      this._bannerT = setTimeout(() => {
        el.classList.remove('show');
        setTimeout(() => el.classList.add('hidden'), 400);
      }, 2200);
    }

    // ================= v25: 회피 대시 =================
    tryDash() {
      if (this.paused) return;
      const now = this.time.now;
      if (now < (this.dashReadyAt || 0)) return;
      let dx = this._inputX || 0;
      let dy = this._inputY || 0;
      if (!dx && !dy) {
        const a = this.moveAngle || 0;
        dx = Math.cos(a);
        dy = Math.sin(a);
      }
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      this.dashReadyAt = now + DASH_CD_MS;
      this.dashUntil = now + DASH_MS;
      this.dashInvulnUntil = now + DASH_INVULN_MS;
      this.dashVx = dx * DASH_SPEED;
      this.dashVy = dy * DASH_SPEED;
      this.dashGhostAt = 0;
      this.dashCount = (this.dashCount || 0) + 1;
      SFX.playDash();
      this.cameras.main.shake(80, 0.003);
      this.fxRing(this.player.x, this.player.y, 22, 0xffffff, { dur: 240, width: 4, scale: 2.2, depth: 12 });
      this.spawnDashGhost();
      if (this.avatar && this.avatar.active) {
        this.avatar.setTint(0xfff3c4);
        this.time.delayedCall(130, () => this.avatar && this.avatar.active && this.avatar.clearTint());
      }
      dashUI(this);
    }

    spawnDashGhost() {
      if (!this.avatar || !this.avatar.active) return;
      const g = this.add.image(this.player.x, this.player.y, this.avatar.texture.key)
        .setDisplaySize(78, 78)
        .setDepth(9)
        .setFlipX(!!this.avatar.flipX)
        .setTint(0xfff3c4)
        .setAlpha(0.6);
      this.tweens.add({ targets: g, alpha: 0, scale: g.scale * 0.82, duration: 270, onComplete: () => g.destroy() });
      this.fxSpark(this.player.x, this.player.y + 8, 0xfff6c9, 3, { speed: 90, life: 0.26, r: 3.5 });
      this.stampSplash(this.player.x, this.player.y + 10, 46, this.hero.color);
    }

    // 표정 전환 (텍스처 교체 + 짧은 리액션)
    setExpr(name, holdMs) {
      if (!this.avatar || !this.avatar.active) return;
      const key = name === 'happy' ? `hero_${this.hero.id}` : `hero_${this.hero.id}_${name}`;
      if (this.textures.exists(key)) this.avatar.setTexture(key);
      this.expr = name;
      this.exprUntil = holdMs ? this.time.now + holdMs : 0;
      if (name === 'joy') {
        this.avatar.setTint(0xfff6c9);
        this.time.delayedCall(240, () => this.avatar && this.avatar.active && this.avatar.clearTint());
      }
    }

    // 모찌 바운스: 스쿼시 & 스트레치 + 통통 튀기 + 궤적 반짝이
    updateAvatar(time, delta, moving, nx, ny) {
      const av = this.avatar;
      if (!av || !av.active) return;
      const dt = delta / 1000;
      const base = this.avatarBaseScale;
      let sx = 1;
      let sy = 1;
      let bob = 0;
      if (moving) {
        this.hopT += dt;
        const hop = Math.sin(this.hopT * 15);
        bob = -Math.abs(Math.sin(this.hopT * 7.5)) * 9;
        sx = 1 - hop * 0.05;
        sy = 1 + hop * 0.08;
        this.trailT += dt;
        if (this.trailT > 0.09) {
          this.trailT = 0;
          const col = this.feverTimer > 0 ? PALETTE[Math.floor(Math.random() * PALETTE.length)] : this.hero.color;
          // v29: 도형+매번 tween 대신 풀링 스파크 (위로 살짝 떠오르며 작아진다)
          this.fxDot(this.player.x + (Math.random() - 0.5) * 22, this.player.y + 20, {
            r: 3 + Math.random() * 3, color: col, alpha: 0.75, life: 0.38, vy: -55, grow: -2.6, depth: 9,
          });
        }
      } else {
        const breathe = Math.sin(time * 0.004) * 0.02;
        sx = 1 + breathe;
        sy = 1 - breathe;
        this.hopT = 0;
      }
      if (this.feverTimer > 0) {
        const f = Math.sin(time * 0.02) * 0.05;
        sx += f;
        sy -= f;
      }
      av.setPosition(this.player.x, this.player.y + bob + 2);
      av.setScale(base * sx, base * sy);
      if (nx !== undefined) {
        if (nx < -0.12) this.faceLeft = true;
        else if (nx > 0.12) this.faceLeft = false;
        av.setFlipX(this.faceLeft);
        if (Math.abs(nx) > 0.12 || Math.abs(ny) > 0.12) this.moveAngle = Math.atan2(ny, nx);
      }
      // 표정 유지 시간이 끝나면 기본/결연 표정으로
      if (this.exprUntil && time > this.exprUntil) {
        this.exprUntil = 0;
        this.setExpr(moving ? 'determined' : 'happy');
      } else if (!this.exprUntil && (this.expr === 'happy') !== !moving) {
        this.setExpr(moving ? 'determined' : 'happy');
      }
    }

    stampSplash(x, y, size, color) {
      const s = size * this.hero.paintBonus * (this.paintBonusMult || 1) * (this.runeBoost ? 1 + (this.runeBoost - 1) * 0.6 : 1);
      this.spawnPaintBlob(x, y, s, color);

      const cx = Phaser.Math.Clamp(Math.floor(x / CELL), 0, GRID_N - 1);
      const cy = Phaser.Math.Clamp(Math.floor(y / CELL), 0, GRID_N - 1);
      const idx = cy * GRID_N + cx;
      if (!this.paintedCells[idx]) {
        this.paintedCells[idx] = 1;
        this.paintedCount++;
        if (this.feverTimer <= 0) {
          const gain = (this.hero.id === 'aurora' ? 2.4 : 1.6) * (this.feverMult || 1) * (this.feverGainMult || 1) * (this.perk.feverGain || 1);
          this.fever = Math.min(100, this.fever + gain);
          if (this.fever >= 100) this.triggerFever();
        }
      }
    }

    // v24: 물감 방울 — 풀에서 하나 꺼내 그 자리에 놓고, 수명이 다하면 alpha 0으로 사라진다
    spawnPaintBlob(x, y, size, color) {
      if (!this.paintBlobs) this.paintBlobs = [];
      if (!this.paintPool) this.paintPool = [];
      let b = this.paintPool.pop();
      if (!b) {
        if (this.paintBlobs.length >= PAINT_MAX) {
          b = this.paintBlobs.shift();
        } else {
          b = this.add.image(x, y, 'splat_tex').setDepth(4);
          b.setBlendMode(Phaser.BlendModes.NORMAL);
        }
      }
      if (!b) return;
      b.setPosition(x, y)
        .setDisplaySize(size, size)
        .setRotation(Math.random() * Math.PI * 2)
        .setTint(color)
        .setAlpha(1)
        .setVisible(true);
      b.age = 0;
      this.paintBlobs.push(b);
    }

    updatePaintLayer(dt) {
      const blobs = this.paintBlobs;
      if (!blobs || !blobs.length) return;
      const fadeStart = PAINT_LIFE - PAINT_FADE;
      for (let i = blobs.length - 1; i >= 0; i--) {
        const b = blobs[i];
        b.age += dt;
        if (b.age >= PAINT_LIFE) {
          b.setVisible(false);
          blobs.splice(i, 1);
          if (this.paintPool.length < PAINT_MAX) this.paintPool.push(b);
          continue;
        }
        if (b.age > fadeStart) {
          const k = 1 - (b.age - fadeStart) / PAINT_FADE;
          b.setAlpha(k * k);
        }
      }
    }

    // 지정 위치에 물감을 칠함 (범위 공격/폭발에서 사용)
    paintAt(x, y, size) {
      const col = this.feverTimer > 0
        ? PALETTE[Math.floor(Math.random() * PALETTE.length)]
        : this.hero.color;
      this.stampSplash(x, y, size, col);
    }

    isOnPainted(x, y) {
      const cx = Phaser.Math.Clamp(Math.floor(x / CELL), 0, GRID_N - 1);
      const cy = Phaser.Math.Clamp(Math.floor(y / CELL), 0, GRID_N - 1);
      return this.paintedCells[cy * GRID_N + cx] === 1;
    }

    triggerFever() {
      this.feverTimer = this.feverDuration || 8.0;
      this.fever = 100;
      this.feverActive = true;
      this.save.totalFevers = (this.save.totalFevers || 0) + 1;
      SFX.playFever();
      SFX.setFever(true);
      this.cameras.main.flash(240, 255, 236, 140);
      this.cameras.main.shake(240, 0.0085);
      this.hitFlash(this.player.x, this.player.y, 110, 0xffd400);
      this.showFloatText(this.player.x, this.player.y - 68, t('bt.feuer'), '#ff2a78', 22);
      const frame = $('fever-frame');
      if (frame) frame.classList.add('on');
      this.feverBurst();
    }

    // v23: 피버 발동 순간 — 화면 전체 물감 대폭발 + 주변 적 정리 + 보석 흡입
    feverBurst() {
      const p = this.player;
      for (let i = 0; i < 26; i++) {
        const a = (Math.PI * 2 * i) / 26;
        const d = 70 + Math.random() * 210;
        this.stampSplash(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 120 + Math.random() * 80, PALETTE[i % PALETTE.length]);
      }
      const ring = this.add.circle(p.x, p.y, 44, 0xffd400, 0.55).setDepth(15);
      this.tweens.add({ targets: ring, scale: 9, alpha: 0, duration: 640, onComplete: () => ring.destroy() });
      // v24: 피버 발동 — 무지개 이중 충격파가 화면을 쓸고 지나간다
      PALETTE.forEach((c, i) => {
        this.time.delayedCall(i * 55, () => {
          if (this.scene.isActive()) this.fxRing(p.x, p.y, 60, c, { dur: 620, width: 6, scale: 5.2, depth: 15, alpha: 0.7 });
        });
      });
      this.fxSpark(p.x, p.y, 0xffd400, 18, { speed: 360, life: 0.55, r: 6 });
      this.enemies.getChildren().slice().forEach((e) => {
        if (Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y) < 340) {
          this.damageEnemy(e, (22 + this.lv * 3.4) * this.atkMult, p.x, p.y, 150);
        }
      });
      this.gems.getChildren().forEach((g) => { g.suckAt = this.time.now + 50; g.suckSpeed = 620; });
    }

    // ================= v28: 루프 스플래시 (고리 닫기 폭발) =================
    updateLoopTrail(time, dt) {
      const p = this.player;
      if (!p || !this.loopGfx) return;
      const trail = this.loopTrail;
      // 오래된 궤적 포인트 제거 (최근 ~3.2초만 유지)
      while (trail.length && time - trail[0].t > LOOP_TRAIL_LIFE * 1000) trail.shift();
      const last = trail[trail.length - 1];
      if (!last) {
        trail.push({ x: p.x, y: p.y, t: time });
      } else {
        const dx = p.x - last.x;
        const dy = p.y - last.y;
        if (dx * dx + dy * dy >= LOOP_STEP * LOOP_STEP) {
          const prev = last;
          const np = { x: p.x, y: p.y, t: time };
          // 교차 검사: 새 선분(prev→np) vs 오래된 선분 — 인접 선분은 건너뜀 (경량 O(n))
          if (trail.length >= LOOP_MIN_POINTS && time > this.loopCdUntil) {
            const hit = this.findLoopCross(trail, prev, np);
            if (hit) {
              this.triggerLoopBurst(trail, hit, time);
              trail.length = 0;
              trail.push({ x: p.x, y: p.y, t: time });
            }
          }
          trail.push(np);
          if (trail.length > LOOP_MAX_POINTS) trail.shift();
        }
      }
      this.drawLoopTrail(time);
    }

    // 새 선분 A→B 와 기존 궤적 세그먼트의 교차점 찾기 (경량 선분 교차)
    findLoopCross(trail, A, B) {
      const n = trail.length;
      for (let i = 0; i <= n - 6; i++) {
        const C = trail[i];
        const D = trail[i + 1];
        const x = this.segIntersect(A.x, A.y, B.x, B.y, C.x, C.y, D.x, D.y);
        if (x) return { idx: i, x: x.x, y: x.y };
      }
      return null;
    }

    segIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
      const r1x = bx - ax, r1y = by - ay;
      const r2x = dx - cx, r2y = dy - cy;
      const den = r1x * r2y - r1y * r2x;
      if (Math.abs(den) < 1e-6) return null;
      const t = ((cx - ax) * r2y - (cy - ay) * r2x) / den;
      const u = ((cx - ax) * r1y - (cy - ay) * r1x) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) return null;
      return { x: ax + r1x * t, y: ay + r1y * t };
    }

    polyArea(pts) {
      let a = 0;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        a += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
      }
      return Math.abs(a) * 0.5;
    }

    pointInPoly(x, y, pts) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
        if (((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)) inside = !inside;
      }
      return inside;
    }

    triggerLoopBurst(trail, hit, time) {
      // 닫힌 고리 다각형: 교차 지점 → 교차된 세그먼트 다음 점들 → … → 새 지점 → 교차 지점
      const poly = [{ x: hit.x, y: hit.y }];
      for (let i = hit.idx + 1; i < trail.length; i++) poly.push({ x: trail[i].x, y: trail[i].y });
      poly.push({ x: this.player.x, y: this.player.y });
      if (poly.length < 4) return;
      let area = this.polyArea(poly);
      if (area < LOOP_MIN_AREA) return;
      this.loopCdUntil = time + LOOP_CD_MS;
      this.loopCount = (this.loopCount || 0) + 1;
      // 팔레트 룬 '물감 꽃밭': 범위 +25% · 피해 +30%
      const hasBloom = this.hasArcana('bloom');
      if (hasBloom) {
        let ox = 0, oy = 0;
        poly.forEach((pt) => { ox += pt.x; oy += pt.y; });
        ox /= poly.length; oy /= poly.length;
        const k = 1.25;
        poly.forEach((pt) => { pt.x = ox + (pt.x - ox) * k; pt.y = oy + (pt.y - oy) * k; });
        area *= k * k;
      }
      let cx = 0, cy = 0;
      poly.forEach((pt) => { cx += pt.x; cy += pt.y; });
      cx /= poly.length; cy /= poly.length;
      const dmg = (32 + this.lv * 5 + this.elapsed * 0.4) * this.atkMult * (hasBloom ? 1.3 : 1);
      // 1) 내부 적 타격 (보스·엘리트는 최대체력 비례로 캡)
      let hitCount = 0;
      this.enemies.getChildren().slice().forEach((e) => {
        if (!e.active) return;
        if (!this.pointInPoly(e.x, e.y, poly)) return;
        hitCount++;
        const cap = (e.isBoss || e.isElite) ? Math.max(12, e.maxHp * 0.12) : 999999;
        this.damageEnemy(e, Math.min(dmg, cap), cx, cy, e.isBoss ? 0 : 140);
      });
      // 2) 내부를 물감으로 팡 칠한다 (그리드 셀 단위, 최대 60칸) + 피버 급상승
      const col = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      let filled = 0;
      if (this.paintedCells) {
        for (let cyi = 0; cyi < GRID_N && filled < 60; cyi++) {
          for (let cxi = 0; cxi < GRID_N && filled < 60; cxi++) {
            const gx = (cxi + 0.5) * CELL;
            const gy = (cyi + 0.5) * CELL;
            if (!this.pointInPoly(gx, gy, poly)) continue;
            filled++;
            this.stampSplash(gx, gy, 110, PALETTE[(cxi + cyi) % PALETTE.length]);
          }
        }
      }
      this.addFever(6 * (this.feverMult || 1) * (this.feverGainMult || 1) * (this.perk.feverGain || 1));
      // 3) 콤보 · 연출 (v30: 고리 닫힘 폭발에 마이크로 히트스톱 + 방향성 카메라 킥)
      this.addCombo(cx, cy);
      SFX.playBoom();
      SFX.playFever();
      this.tryHitStop(HITSTOP_RING_MS);
      this.camKick(Math.atan2(cy - this.player.y, cx - this.player.x), 10, 130);
      this.cameras.main.shake(200, 0.009);
      this.cameras.main.flash(160, 255, 240, 180);
      this.fxRing(cx, cy, 30, col, { dur: 420, width: 7, scale: Math.min(6, Math.max(2.2, Math.sqrt(area) / 60)), depth: 15 });
      this.fxRingDouble(cx, cy, 24, 0xffffff, { dur: 300, width: 4 });
      this.fxSpark(cx, cy, col, 20, { speed: 320, life: 0.5, r: 6, r0: 16 });
      this.fxSpark(cx, cy, 0xffd400, 10, { speed: 240, life: 0.4, r: 5 });
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        this.fxDot(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, {
          r: 6, color: PALETTE[i % PALETTE.length], vx: Math.cos(a) * 240, vy: Math.sin(a) * 220, life: 0.45, depth: 15,
        });
      }
      this.showFloatText(cx, cy - 52, t('loop.burst'), '#ff2a78', 22, { pop: true });
      this.hitLoop = { area: Math.round(area), hits: hitCount, cells: filled, dmg: Math.round(dmg), at: +this.elapsed.toFixed(1) };
    }

    drawLoopTrail(time, force) {
      const g = this.loopGfx;
      if (!g) return;
      // v29: 궤적은 34px마다 점이 추가되므로 매 프레임 다시 그릴 필요가 없다 (약 14fps로 제한)
      if (!force && time < (this._loopDrawAt || 0)) return;
      this._loopDrawAt = time + 70;
      g.clear();
      const trail = this.loopTrail;
      const p = this.player;
      const canOn = this.canActive();
      // 물감통 활성 중: 캐릭터 주변 링
      if (canOn) {
        const left = this.canUntil - this.elapsed;
        const pulse = 1 + Math.sin(time * 0.012) * 0.06;
        g.lineStyle(6, 0xffd400, 0.55);
        g.strokeCircle(p.x, p.y, 56 * pulse);
        g.lineStyle(3, 0x00ffd5, 0.8);
        g.strokeCircle(p.x, p.y, 66 + (left % 1) * 14);
      }
      if (trail.length < 2) return;
      const col = canOn ? 0xffd400 : this.hero.color;
      // 발광 테두리(굵고 투명) → 코어(얇고 진함)
      g.lineStyle(11, col, 0.18);
      g.beginPath();
      g.moveTo(trail[0].x, trail[0].y);
      for (let i = 1; i < trail.length; i++) g.lineTo(trail[i].x, trail[i].y);
      g.strokePath();
      g.lineStyle(4, 0xffffff, 0.72);
      g.beginPath();
      g.moveTo(trail[0].x, trail[0].y);
      for (let i = 1; i < trail.length; i++) g.lineTo(trail[i].x, trail[i].y);
      g.strokePath();
    }

    addFever(v) {
      if (this.feverTimer > 0) return;
      this.fever = Math.min(100, this.fever + v);
      if (this.fever >= 100) this.triggerFever();
    }

    // ================= v28: 물감통 (6초 폭발 물감) =================
    activateSplashCan() {
      const hasMire = this.hasArcana('mire');
      const dur = CAN_DURATION + (hasMire ? CAN_MIRE_BONUS : 0);
      this.canDur = dur;
      this.canUntil = this.elapsed + dur;
      this.canZones = [];
      this.canStampAt = 0;
      SFX.playFever();
      this.cameras.main.flash(220, 255, 220, 80);
      this.cameras.main.shake(140, 0.005);
      this.showFloatText(this.player.x, this.player.y - 74, t('can.pick', { s: dur }), '#b45309', 20, { pop: true });
      this.paintAt(this.player.x, this.player.y, 220);
    }

    canActive() {
      return this.canUntil > 0 && this.elapsed < this.canUntil;
    }

    updateSplashCan(time, dt) {
      const active = this.canActive();
      // v29: HUD 갱신을 10fps로 제한 (매 프레임 DOM 쓰기 제거). 표시 전환은 즉시 반영.
      if (this._canHudShown !== active) {
        this._canHudShown = active;
        const hudEl = $('hud-can');
        if (hudEl) hudEl.classList.toggle('hidden', !active);
        this._canHudAt = 0;
      }
      if (active && time >= (this._canHudAt || 0)) {
        this._canHudAt = time + 100;
        const left = Math.max(0, this.canUntil - this.elapsed);
        const fill = $('hud-can-fill');
        if (fill) fill.style.width = `${Math.min(100, (left / this.canDur) * 100)}%`;
        const txt = $('hud-can-text');
        if (txt) txt.textContent = t('can.hud', { s: left.toFixed(1) });
      }
      if (!active) {
        if (this.canUntil > 0) {
          this.showFloatText(this.player.x, this.player.y - 58, t('can.end'), '#64748b', 15);
          this.canUntil = 0;
          this.canZones = [];
        }
        return;
      }
      // 지나가는 자리에 폭발 물감 구역을 찍는다 (최대 24개)
      if (this.elapsed >= this.canStampAt) {
        this.canStampAt = this.elapsed + 0.12;
        const p = this.player;
        this.canZones.push({ x: p.x, y: p.y, at: this.elapsed + 0.25 });
        if (this.canZones.length > CAN_ZONE_MAX) this.canZones.shift();
        const col = NEON_COLS[Math.floor(Math.random() * NEON_COLS.length)];
        this.stampSplash(p.x + (Math.random() - 0.5) * 30, p.y + (Math.random() - 0.5) * 30, 118, col);
        this.spawnPaintBlob(p.x, p.y, 168, 0xffd400);
      }
      // 적이 닿으면 짧은 지연 후 연쇄 폭발 (80ms마다 검사 — 저사양 보호)
      if (time >= (this.canCheckAt || 0)) {
        this.canCheckAt = time + CAN_CHECK_EVERY_MS;
        const hasMire = this.hasArcana('mire');
        const blastR = (hasMire ? CAN_ZONE_R * 1.3 : CAN_ZONE_R) + 34;
        const zones = this.canZones;
        for (let i = zones.length - 1; i >= 0; i--) {
          const z = zones[i];
          if (this.elapsed < z.at) continue;
          if (this.elapsed - z.at > 2.8) { zones.splice(i, 1); continue; }
          let target = null;
          const enemies = this.enemies.getChildren();
          for (let k = 0; k < enemies.length; k++) {
            const e = enemies[k];
            if (!e.active) continue;
            const dx = e.x - z.x, dy = e.y - z.y;
            if (dx * dx + dy * dy <= CAN_ZONE_R * CAN_ZONE_R) { target = e; break; }
          }
          if (target) {
            zones.splice(i, 1);
            this.explodeCanZone(z, blastR);
          }
        }
      }
    }

    explodeCanZone(z, blastR) {
      const hasBloom = this.hasArcana('bloom');
      const dmg = (52 + this.elapsed * 0.55 + this.lv * 4) * this.atkMult * (hasBloom ? 1.15 : 1);
      const col = NEON_COLS[Math.floor(Math.random() * NEON_COLS.length)];
      this.canZonesDone = (this.canZonesDone || 0) + 1;
      this.paintAt(z.x, z.y, blastR * 1.5);
      this.spawnPaintBlob(z.x, z.y, blastR * 1.9, 0xffd400);
      this.hitFlash(z.x, z.y, blastR * 0.7, col);
      this.fxRing(z.x, z.y, blastR * 0.4, 0xffd400, { dur: 360, width: 6, scale: 2.4, depth: 15 });
      this.fxRing(z.x, z.y, blastR * 0.2, col, { dur: 300, width: 5, scale: 2.6, depth: 15 });
      this.fxSpark(z.x, z.y, col, 14, { speed: 300, life: 0.42, r: 5 });
      SFX.playBoom();
      // v30: 물감통 연쇄 폭발에도 짧은 히트스톱(쿨다운 스로틀) + 방향성 킥
      this.tryHitStop(HITSTOP_CAN_MS);
      this.camKick(Math.atan2(z.y - this.player.y, z.x - this.player.x), 8, 110);
      this.cameras.main.shake(110, 0.006);
      this.showFloatText(z.x, z.y - 56, t('can.blast'), '#b45309', 18, { pop: true });
      this.enemies.getChildren().slice().forEach((e) => {
        if (!e.active) return;
        if (Phaser.Math.Distance.Between(z.x, z.y, e.x, e.y) <= blastR) {
          const cap = (e.isBoss || e.isElite) ? Math.max(14, e.maxHp * 0.14) : 999999;
          this.damageEnemy(e, Math.min(dmg, cap), z.x, z.y, e.isBoss ? 0 : 110);
        }
      });
    }

    trailPaint() {
      const canOn = this.canActive();
      const col = canOn
        ? NEON_COLS[Math.floor(Math.random() * NEON_COLS.length)]
        : (this.feverTimer > 0 ? PALETTE[Math.floor(Math.random() * PALETTE.length)] : this.hero.color);
      const boosted = this.elapsed < (this.fieldBoostUntil || 0);
      const sz = canOn ? 104 : (this.feverTimer > 0 ? 115 : 54) * (boosted ? 1.6 : 1);
      this.stampSplash(this.player.x, this.player.y + 10, sz, col);
      if (boosted && Math.random() < 0.4) {
        this.stampSplash(this.player.x + (Math.random() - 0.5) * 70, this.player.y + (Math.random() - 0.5) * 50, 70, PALETTE[Math.floor(Math.random() * PALETTE.length)]);
      }
    }

    addWeapon(id) {
      this.weapons[id] = Math.min(5, (this.weapons[id] || 0) + 1);
      if (!this.save.discoveredWeapons.includes(id)) this.save.discoveredWeapons.push(id);
      if (id === 'roller' || id === 'shield') this.rebuildRollers();
      this.updateHUD();
    }

    addPassive(id) {
      this.passives[id] = Math.min(5, (this.passives[id] || 0) + 1);
      if (id === 'candy') {
        this.maxHp += 25;
        this.hp = Math.min(this.maxHp, this.hp + 25);
        this.drawHpBar();
      }
      this.recalcPassives();
      this.updateHUD();
    }

    recalcPassives() {
      const p = this.passives;
      this.spdMult = this.baseSpdMult * (1 + (p.sneakers || 0) * 0.15);
      this.magnetRadius = this.baseMagnet * (1 + (p.magnet || 0) * 0.35);
      this.cdMult = Math.max(0.45, (this.baseCdMult || 1.0) - (p.hourglass || 0) * 0.08);
      this.areaMult = (this.baseAreaMult || 1.0) + (p.jelly || 0) * 0.15;
      this.atkMult = this.baseAtkMult * (1 + (p.clover || 0) * 0.15);
    }

    getEvolvableWeapons() {
      return Object.keys(this.weapons).filter(
        (id) => this.weapons[id] >= 5 && !this.evolved[id] && (this.passives[WEAPONS[id].pair] || 0) >= 1
      );
    }

    tryEvolveWeapon(id) {
      const w = WEAPONS[id];
      if (!w || this.weapons[id] < 5 || this.evolved[id] || !(this.passives[w.pair] >= 1)) return false;
      this.evolved[id] = true;
      // v28: 진화 달성 누적 기록 (먹물 룬 해금 조건)
      this.save.totalEvolutions = (this.save.totalEvolutions || 0) + 1;
      persist();
      SFX.playEvolve();
      const banner = this.add.text(this.player.x, this.player.y - 58, t('bt.evolve', { name: L(w, 'evoName') }), {
        fontFamily: 'Jua', fontSize: '20px', color: '#ffd400', stroke: '#1e1b4b', strokeThickness: 5
      }).setOrigin(0.5).setDepth(30);
      this.tweens.add({ targets: banner, y: banner.y - 45, alpha: 0, duration: 1600, onComplete: () => banner.destroy() });
      if (id === 'roller' || id === 'shield') this.rebuildRollers();
      this.updateHUD();
      return true;
    }

    rebuildRollers() {
      this.rollers.forEach((r) => r.destroy());
      this.rollers = [];
      const rLv = this.weapons.roller || 0;
      const sLv = this.weapons.shield || 0;
      const cnt = Math.min(6, rLv > 0 ? 1 + rLv : 0);
      for (let i = 0; i < cnt; i++) {
        const cont = this.add.container(this.player.x, this.player.y).setDepth(11);
        const body = this.add.rectangle(0, 0, 28, 14, PALETTE[i % PALETTE.length]).setStrokeStyle(2.5, 0x1e1b4b);
        cont.add(body);
        cont.angleOffset = (Math.PI * 2 * i) / cnt;
        cont.rad = 76;
        cont.dmgBase = 14 + rLv * 6;
        cont.evo = !!this.evolved.roller;
        cont.hitMap = new Map();
        this.rollers.push(cont);
      }
      const sCnt = Math.min(6, sLv > 0 ? 1 + sLv + (this.perk.shield || 0) : 0);
      for (let i = 0; i < sCnt; i++) {
        const cont = this.add.container(this.player.x, this.player.y).setDepth(12);
        const shield = this.add.circle(0, 0, 14, 0xfbbf24).setStrokeStyle(3, 0x1e1b4b);
        cont.add(shield);
        cont.angleOffset = (Math.PI * 2 * i) / sCnt;
        cont.rad = 104;
        cont.dmgBase = 18 + sLv * 7;
        cont.evo = !!this.evolved.shield;
        cont.hitMap = new Map();
        this.rollers.push(cont);
      }
    }

    spawnWave() {
      if (this.elapsed >= this.nextChestAt) {
        this.spawnChest(this.player.x + (Math.random() - 0.5) * 260, this.player.y + (Math.random() - 0.5) * 260);
        this.nextChestAt += this.chestInterval || 30;
      }
      // v25/v30: 첫 포위 웨이브 (스테이지 길이 비율로 이동: 32초→43초→53초)
      if (!this.siege1Done && this.elapsed >= (this.siegeAt || 32)) this.miniSiege();
      // v28/v30: 엘리트 강습 · 보물상자 러시 (단발 리듬 포인트 — 스테이지 길이의 1/3 · 1/2 지점)
      if (!this.raid60Done && this.elapsed >= (this.raidAt || 60)) { this.raid60Done = true; this.eliteRaid(); }
      if (!this.chest90Done && this.elapsed >= (this.chestRushAt || 90)) { this.chest90Done = true; this.chestRush(); }
      // v25: 부술 수 있는 오브젝트 주기 스폰 (최대 6개)
      if (this.elapsed >= (this.nextBreakableAt || 0)) {
        if (this.breakables && this.breakables.countActive() < 6) {
          const ba = Math.random() * Math.PI * 2;
          const bd = 240 + Math.random() * 260;
          this.spawnBreakable(this.player.x + Math.cos(ba) * bd, this.player.y + Math.sin(ba) * bd);
        }
        this.nextBreakableAt = this.elapsed + 6.5;
      }
      if (this.elapsed >= this.nextBossAt && !this.boss && !this.bossPending) {
        // v30: 스테이지마다 미니보스(44% 지점) → 최종 보스(클리어 50초 전) … 무한 모드에서는 이후 45초마다
        const sched = this.bossSchedule || [];
        const idx = this.bossIdx || 0;
        const tier = (idx === 0 && sched.length > 1) ? 'mini' : 'boss';
        this.warnBoss(tier);
        this.bossIdx = idx + 1;
        if (this.bossIdx < sched.length) this.nextBossAt = sched[this.bossIdx];
        else this.nextBossAt = this.endless ? this.elapsed + 45 : 1e9;
      }
      const st = this.stageLevel();
      if (st > (this._waveStage || 0)) {
        this._waveStage = st;
        this.showBanner(t('wave.stageUp', { n: st }), t('wave.stageUpSub'));
        this.cameras.main.flash(160, 255, 120, 160);
        SFX.playBossWarn();
      }
      if (this.elapsed >= this.nextEliteAt && !this.bossPending) {
        this.spawnElite();
        this.nextEliteAt += Math.max(15, (this.eliteInterval || 22) * (st >= 1 ? 0.8 : 1));
      }
      // v30: 스테이지 진행 비율(prog) 기준 밀도 곡선 — 3분·4분·5분 모두 같은 리듬으로 차오른다
      const ct = this.clearTimeSec || 180;
      const prog = this.elapsed / ct;
      const early = prog < 0.12 ? 0 : prog < 0.65 ? 1 : 2;
      const rush = prog < 0.22 ? 1 : 0;
      const endlessBoost = this.endless ? Math.min(5, Math.floor(this.elapsed / 70)) : 0;
      const count = 2 + Math.floor(prog * 8) + early + endlessBoost + (this.hyper ? HYPER.countBonus : 0) + st;
      const cap = 9 + Math.floor(st * 0.75);
      const distBase = rush ? 290 : 330;
      const distSpan = rush ? 90 : 110;
      for (let i = 0; i < Math.min(cap, count); i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = distBase + Math.random() * distSpan;
        this.spawnMobAt(this.player.x + Math.cos(ang) * dist, this.player.y + Math.sin(ang) * dist);
      }
    }

    // v28: 60초 단발 이벤트 — 엘리트 강습 (원거리 1 + 돌진 2)
    eliteRaid() {
      this.showBanner(t('wave.eliteRaid'), t('wave.eliteRaidSub'));
      SFX.playBossWarn();
      this.cameras.main.shake(180, 0.006);
      this.spawnElite('ranged');
      this.spawnElite('charger');
      this.spawnElite('charger');
    }

    // v28: 90초 단발 이벤트 — 보물상자 러시 (상자 3개)
    chestRush() {
      this.showBanner(t('wave.chestRush'), t('wave.chestRushSub'));
      SFX.playFever();
      this.cameras.main.flash(180, 255, 230, 130);
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * 2 * i) / 3 + Math.random() * 0.5;
        const d = 150 + Math.random() * 70;
        this.spawnChest(this.player.x + Math.cos(a) * d, this.player.y + Math.sin(a) * d);
      }
    }

    // v21: 화면 밖 보스 방향 안내 — 가장자리에 👑 배지 + 방향 화살표 + 거리(m)
    createBossPointer() {
      const c = this.add.container(-300, -300).setScrollFactor(0).setDepth(46).setVisible(false);
      this.bossPCone = this.add.text(0, 0, '➤', {
        fontFamily: 'Nunito, Jua', fontSize: '24px', color: '#ff2a78', stroke: '#ffffff', strokeThickness: 5,
      }).setOrigin(0.5);
      this.bossPBadge = this.add.circle(0, 0, 21, 0x2a1030, 0.92).setStrokeStyle(3.5, 0xff2a78);
      this.bossPIco = this.add.text(0, -1, '👑', { fontFamily: 'Jua', fontSize: '21px' }).setOrigin(0.5);
      this.bossPDist = this.add.text(0, 44, '', {
        fontFamily: 'Jua', fontSize: '12px', color: '#ffffff', stroke: '#1e1b4b', strokeThickness: 4,
      }).setOrigin(0.5);
      c.add([this.bossPCone, this.bossPBadge, this.bossPIco, this.bossPDist]);
      this.bossPointer = c;
      this.bossPAlpha = 0;
      this.bossPMode = '';
      this._bossPDistTxt = null;
    }

    updateBossPointer(time, delta) {
      const p = this.bossPointer;
      if (!p) return;
      const cam = this.cameras.main;
      const v = cam.worldView;
      // HUD(상단)·조이스틱(하단) 영역을 피하는 안전 사각형 (게임 좌표)
      const SW = cam.width;
      const SH = cam.height;
      const left = 64, right = SW - 64, top = 126, bottom = SH - 104;
      let target = null;
      let mode = '';
      if (this.boss && this.boss.active) {
        target = this.boss;
        mode = 'boss';
      } else if (this.bossWarnPos) {
        target = this.bossWarnPos;
        mode = 'warn';
      }
      let show = false;
      if (target) {
        const dx = target.x - v.centerX;
        const dy = target.y - v.centerY;
        const sx = SW / 2 + dx;
        const sy = SH / 2 + dy;
        show = sx < left + 6 || sx > right - 6 || sy < top + 6 || sy > bottom - 6;
        if (show) {
          const ang = Math.atan2(dy, dx);
          const cs = Math.cos(ang);
          const sn = Math.sin(ang);
          let tt = Infinity;
          if (cs > 0.0001) tt = Math.min(tt, (right - SW / 2) / cs);
          if (cs < -0.0001) tt = Math.min(tt, (left - SW / 2) / cs);
          if (sn > 0.0001) tt = Math.min(tt, (bottom - SH / 2) / sn);
          if (sn < -0.0001) tt = Math.min(tt, (top - SH / 2) / sn);
          if (!isFinite(tt) || tt < 0) tt = 0;
          p.setPosition(SW / 2 + cs * tt, SH / 2 + sn * tt);
          this.bossPCone.setRotation(ang).setPosition(cs * 31, sn * 31);
          const meters = Math.max(1, Math.round(Phaser.Math.Distance.Between(v.centerX, v.centerY, target.x, target.y) / 10));
          if (this._bossPDistTxt !== meters) {
            this._bossPDistTxt = meters;
            this.bossPDist.setText(`${meters}m`);
          }
        }
        if (mode !== this.bossPMode) {
          this.bossPMode = mode;
          const warn = mode === 'warn';
          this.bossPIco.setText(warn ? '❗' : '👑');
          this.bossPBadge.setStrokeStyle(3.5, warn ? 0xffd400 : 0xff2a78);
          this.bossPCone.setColor(warn ? '#ffd400' : '#ff2a78');
        }
      }
      // 화면 안으로 들어오면 부드럽게 사라진다 (프레임레이트와 무관한 시간 기반 페이드)
      const k = Phaser.Math.Clamp(delta / 110, 0, 1);
      this.bossPAlpha = Phaser.Math.Linear(this.bossPAlpha, show ? 1 : 0, k);
      if (this.bossPAlpha < 0.02) {
        this.bossPAlpha = 0;
        p.setVisible(false);
        this._bossPDistTxt = null;
      } else {
        p.setVisible(true).setAlpha(this.bossPAlpha);
        p.setScale(1 + Math.sin(time * 0.009) * 0.07);
      }
    }

    // 보스 예고: 바닥 경고선 + 느낌표 → 1.4초 뒤 실제 등장
    warnBoss(tier = 'boss') {
      const ang = Math.random() * Math.PI * 2;
      const x = Phaser.Math.Clamp(this.player.x + Math.cos(ang) * 320, 80, WORLD - 80);
      const y = Phaser.Math.Clamp(this.player.y + Math.sin(ang) * 320, 80, WORLD - 80);
      this.bossPending = true;
      this.bossWarnPos = { x, y };
      SFX.playBossWarn();
      showWaveWarn(t('bt.warning'));
      this.cameras.main.shake(240, 0.006);

      const ring = this.add.circle(x, y, 120, 0xff2a78, 0.16).setDepth(5);
      ring.setStrokeStyle(6, 0xff2a78, 0.95);
      const mark = this.add.text(x, y - 4, '!', {
        fontFamily: 'Nunito, Jua', fontSize: '70px', color: '#ff2a78', stroke: '#ffffff', strokeThickness: 9,
      }).setOrigin(0.5).setDepth(6);
      this.tweens.add({ targets: ring, scale: { from: 0.35, to: 1 }, alpha: { from: 1, to: 0.2 }, duration: 1400, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: mark, scale: { from: 0.7, to: 1.2 }, yoyo: true, repeat: 3, duration: 175 });

      this.time.delayedCall(1400, () => {
        ring.destroy();
        mark.destroy();
        if (!this.scene.isActive()) { this.bossPending = false; this.bossWarnPos = null; return; }
        this.bossPending = false;
        this.bossWarnPos = null;
        this.spawnBoss(x, y, tier);
      });
    }

    spawnBoss(x0, y0, tier = 'boss') {
      const ang = Math.random() * Math.PI * 2;
      const x = x0 !== undefined ? x0 : Phaser.Math.Clamp(this.player.x + Math.cos(ang) * 320, 60, WORLD - 60);
      const y = y0 !== undefined ? y0 : Phaser.Math.Clamp(this.player.y + Math.sin(ang) * 320, 60, WORLD - 60);
      const b = this.enemies.create(x, y, 'mob_boss').setDepth(9);
      b.setDisplaySize(120, 120);
      b.baseScaleX = b.scaleX;
      b.baseScaleY = b.scaleY;
      b.body.setCircle(38, b.width / 2 - 38, b.height / 2 - 38);
      // v30: 미니보스(0.62×) / 최종 보스(1.05×) + 스테이지 강함 보정 일부 반영
      const tierMul = tier === 'mini' ? 0.62 : 1.05;
      b.bossTier = tier;
      b.hp = (420 + this.elapsed * 8) * (this.hyper ? 1.2 : 1) * (0.75 + 0.25 * (this.stage.enemyMult || 1)) * tierMul;
      b.maxHp = b.hp;
      b.spd = 78;
      b.isBoss = true;
      b.isElite = false;
      b.frozenUntil = 0;
      b.pattern = Math.random() < 0.5 ? 'dash' : 'barrage';
      b.phase = 1;
      b.groundNextAt = this.time.now + 2600;
      b.nextAttackAt = this.time.now + 2000;
      b.tellUntil = 0;
      b.dashUntil = 0;
      b.aura = this.add.circle(x, y, 62, 0xff2a78, 0.12).setDepth(7);
      this.boss = b;
      SFX.setBoss(true);
      if (this.avatar) this.setExpr('determined', 1200);
      const bossTitle = $('hud-boss-title');
      if (bossTitle) bossTitle.textContent = t('hud.bossName');
      $('hud-boss-bar').classList.remove('hidden');
      $('hud-boss-bar').classList.remove('phase2');
      this.showFloatText(this.player.x, this.player.y - 76, t(tier === 'mini' ? 'bt.miniBossAppear' : 'bt.bossAppear'), '#be123c', 22);
      this.cameras.main.shake(300, 0.012);
      this.camKick(Math.atan2(y - this.player.y, x - this.player.x), 13, 170);
      this.cameras.main.flash(220, 255, 60, 120);
    }

    // 엘리트: v28 — 원거리형(ranged) / 돌진형(charger) 2종
    spawnElite(type) {
      const etype = type || (Math.random() < 0.5 ? 'ranged' : 'charger');
      const ang = Math.random() * Math.PI * 2;
      const dist = 300 + Math.random() * 80;
      const x = Phaser.Math.Clamp(this.player.x + Math.cos(ang) * dist, 60, WORLD - 60);
      const y = Phaser.Math.Clamp(this.player.y + Math.sin(ang) * dist, 60, WORLD - 60);
      const key = etype === 'ranged' ? 'mob_octo' : 'mob_dust';
      const e = this.enemies.create(x, y, key).setDepth(8);
      const size = etype === 'ranged' ? 78 : 86;
      e.setDisplaySize(size, size);
      e.baseScaleX = e.scaleX;
      e.baseScaleY = e.scaleY;
      const br = etype === 'ranged' ? 26 : 28;
      e.body.setCircle(br, e.width / 2 - br, e.height / 2 - br);
      e.eliteType = etype;
      e.eliteTint = etype === 'ranged' ? 0xffd400 : 0xff7a00;
      e.setTint(e.eliteTint);
      e.hp = (150 + this.elapsed * 7) * this.stageHpScale() * this.stage.enemyMult;
      e.maxHp = e.hp;
      e.spd = (58 + Math.min(50, this.elapsed * 0.4)) * this.stageSpdScale() * (this.hyper ? HYPER.enemySpeed : 1) * (this.dailyMods.enemySpd || 1);
      e.isBoss = false;
      e.isElite = true;
      e.frozenUntil = 0;
      e.pattern = etype === 'ranged' ? 'ranged' : 'dash';
      e.nextAttackAt = this.time.now + 1700;
      e.tellUntil = 0;
      e.dashUntil = 0;
      e.aura = this.add.circle(x, y, 42, e.eliteTint, 0.2).setDepth(7);
      this.eliteCount = (this.eliteCount || 0) + 1;

      const warnRing = this.add.circle(x, y, 80, e.eliteTint, 0).setDepth(6);
      warnRing.setStrokeStyle(5, e.eliteTint, 0.95);
      this.tweens.add({ targets: warnRing, scale: { from: 0.4, to: 1 }, alpha: { from: 1, to: 0 }, duration: 900, onComplete: () => warnRing.destroy() });
      const bang = this.add.text(x, y - 66, '!', {
        fontFamily: 'Nunito, Jua', fontSize: '34px', color: etype === 'ranged' ? '#f59e0b' : '#ff4d8d', stroke: '#1e1b4b', strokeThickness: 6,
      }).setOrigin(0.5).setDepth(10);
      this.tweens.add({ targets: bang, y: y - 92, alpha: 0, duration: 900, onComplete: () => bang.destroy() });
      showWaveWarn(t(etype === 'ranged' ? 'bt.eliteRanged' : 'bt.eliteCharger'));
      SFX.playBossWarn();
      this.cameras.main.shake(140, 0.004);
      return e;
    }

    // v28: 공격 예고 링 (보스·엘리트 공통 — 누구나 명확히 보이게)
    spawnTellRing(e, ms, color) {
      const ring = this.add.circle(e.x, e.y, 46, color, 0.12).setDepth(7);
      ring.setStrokeStyle(5, color, 0.95);
      this.tweens.add({ targets: ring, scale: { from: 1.4, to: 0.55 }, alpha: { from: 1, to: 0.3 }, duration: ms, onComplete: () => ring.destroy() });
      const mark = this.add.text(e.x, e.y - 64, '!', {
        fontFamily: 'Nunito, Jua', fontSize: '26px', color: '#ffd400', stroke: '#1e1b4b', strokeThickness: 5,
      }).setOrigin(0.5).setDepth(10);
      this.tweens.add({ targets: mark, scale: { from: 0.8, to: 1.25 }, yoyo: true, repeat: 2, duration: Math.max(80, ms / 4), onComplete: () => mark.destroy() });
    }

    // 엘리트/보스 패턴: 예고 → 돌진 또는 탄막
    updateEnemyPatterns(time) {
      this.enemies.getChildren().forEach((e) => {
        if (!e.active) return;
        if (e.aura) e.aura.setPosition(e.x, e.y);
        if (!(e.isBoss || e.isElite)) return;
        // v23: 보스 2페이즈 — 분노 오라가 커졌다 작아지며 압박한다
        if (e.isBoss && e.phase === 2 && e.aura) {
          const k = 1.2 + Math.sin(time * 0.008) * 0.18;
          e.aura.setScale(k).setAlpha(0.75 + Math.sin(time * 0.012) * 0.2);
        }
        if (time < (e.frozenUntil || 0)) return;
        // v23: 보스는 패턴과 별개로 바닥 장판 예고를 깐다 (2페이즈엔 더 자주·많이)
        if (e.isBoss && time > (e.groundNextAt || 0)) {
          e.groundNextAt = time + (e.phase === 2 ? 2900 : 6200);
          this.bossGroundSlam(e, e.phase === 2 ? 4 : 1);
        }
        if (e.dashUntil && time < e.dashUntil) return;
        if (time < (e.nextAttackAt || 0)) return;
        this.startEnemyAttack(e, time);
      });
      this.eBullets.getChildren().forEach((b) => {
        if (Phaser.Math.Distance.Between(b.x, b.y, this.player.x, this.player.y) > 1000) b.destroy();
      });
    }

    startEnemyAttack(e, time) {
      const isBoss = !!e.isBoss;
      const p2 = isBoss && e.phase === 2;
      const pattern = e.pattern || 'dash';
      // v28: 원거리 엘리트 — 사거리 밖이면 다가오고, 안이면 탄막
      if (pattern === 'ranged') {
        const dist = Phaser.Math.Distance.Between(e.x, e.y, this.player.x, this.player.y);
        if (dist > 540) { e.nextAttackAt = time + 450; return; }
        const tellR = 520;
        e.tellUntil = time + tellR;
        e.nextAttackAt = time + 3200;
        e.setVelocity(0, 0);
        this.spawnTellRing(e, tellR, 0xa855f7);
        this.showFloatText(e.x, e.y - 54, t('bt.barrage'), '#a855f7', 16);
        const ringR = this.add.circle(e.x, e.y, 30, 0xa855f7, 0.25).setDepth(6);
        ringR.setStrokeStyle(4, 0xa855f7, 0.9);
        this.tweens.add({ targets: ringR, scale: 2.3, alpha: 0, duration: tellR, onComplete: () => ringR.destroy() });
        this.time.delayedCall(tellR, () => {
          if (!e.active || !this.scene.isActive()) return;
          e.tellUntil = 0;
          this.fireBarrage(e.x, e.y, 10, 205, 9);
        });
        return;
      }
      const tell = p2 ? 560 : isBoss ? 680 : 500;
      e.tellUntil = time + tell;
      e.nextAttackAt = time + (p2 ? 2100 : isBoss ? 3600 : e.eliteType === 'charger' ? 3400 : 4300);
      e.setVelocity(0, 0);
      // v28: 예고 링·느낌표를 보스·엘리트 모두에게 명확히 표시
      this.spawnTellRing(e, tell, isBoss ? 0xff2a78 : 0xffd400);

      if (pattern === 'dash') {
        const ang = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        const line = this.add.line(0, 0, e.x, e.y, e.x + Math.cos(ang) * 560, e.y + Math.sin(ang) * 560, 0xff2a78, 0.8)
          .setOrigin(0, 0).setLineWidth(isBoss ? 16 : 10).setDepth(5);
        this.tweens.add({ targets: line, alpha: 0, duration: tell, onComplete: () => line.destroy() });
        this.showFloatText(e.x, e.y - 54, t('bt.dash'), '#ff2a78', 16);
        this.time.delayedCall(tell, () => {
          if (!e.active || !this.scene.isActive()) return;
          e.tellUntil = 0;
          e.dashUntil = this.time.now + (e.eliteType === 'charger' ? 500 : 430);
          const sp = p2 ? 600 : isBoss ? 470 : (e.eliteType === 'charger' ? 480 : 400);
          e.setVelocity(Math.cos(ang) * sp, Math.sin(ang) * sp);
          this.cameras.main.shake(110, isBoss ? 0.008 : 0.005);
          this.hitFlash(e.x, e.y, 60, 0xff2a78);
          // v28: 보스 2페이즈 돌진 자리에 추가 장판 예고
          if (p2) this.time.delayedCall(140, () => { if (e.active && this.scene.isActive()) this.groundTelegraph(e.x, e.y, 86, 720, 14); });
        });
      } else {
        this.showFloatText(e.x, e.y - 54, t('bt.barrage'), '#a855f7', 16);
        const ring = this.add.circle(e.x, e.y, 30, 0xa855f7, 0.25).setDepth(6);
        ring.setStrokeStyle(4, 0xa855f7, 0.9);
        this.tweens.add({ targets: ring, scale: 2.6, alpha: 0, duration: tell, onComplete: () => ring.destroy() });
        this.time.delayedCall(tell, () => {
          if (!e.active || !this.scene.isActive()) return;
          e.tellUntil = 0;
          this.fireBarrage(e.x, e.y, p2 ? 20 : isBoss ? 12 : 8, p2 ? 255 : isBoss ? 215 : 185, p2 ? 13 : isBoss ? 11 : 8);
          if (p2) {
            this.time.delayedCall(380, () => { if (e.active && this.scene.isActive()) this.fireBarrage(e.x, e.y, 12, 215, 11); });
            this.time.delayedCall(760, () => { if (e.active && this.scene.isActive()) this.fireBarrage(e.x, e.y, 8, 235, 10); });
          }
        });
      }
    }

    fireBarrage(x, y, count, speed, dmg) {
      const base = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = base + (Math.PI * 2 * i) / count;
        if (!this.textures.exists('ink_tex')) break;
        const b = this.eBullets.create(x, y, 'ink_tex').setDepth(12);
        b.dmg = dmg;
        b.setScale(0.85 + Math.random() * 0.3);
        b.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
        this.time.delayedCall(5000, () => b.active && b.destroy());
      }
      SFX.playBossWarn();
      this.cameras.main.shake(90, 0.004);
    }

    onEnemyBulletHit(player, bullet) {
      if (!bullet.active || this.paused) return;
      bullet.destroy();
      this.takeDamage(Math.max(3, Math.round((bullet.dmg || 8) * (this.defMult || 1))));
    }

    hasArcana(id) {
      return this.arcanas.indexOf(id) !== -1;
    }

    applyArcana(id) {
      const a = getArcana(id);
      if (!a || this.hasArcana(id)) return;
      this.arcanas.push(id);
      if (!Array.isArray(this.save.discoveredArcanas)) this.save.discoveredArcanas = [];
      if (!this.save.discoveredArcanas.includes(id)) this.save.discoveredArcanas.push(id);

      if (id === 'glass') {
        this.baseAtkMult *= 1.35;
        this.maxHp = Math.max(30, Math.round(this.maxHp * 0.75));
        this.hp = Math.min(this.hp, this.maxHp);
        this.drawHpBar();
      } else if (id === 'magnet') {
        this.baseMagnet *= 1.9;
        this.xpPerGem *= 1.5;
      } else if (id === 'fever') {
        this.feverGainMult *= 1.6;
        this.feverDuration += 3;
      } else if (id === 'crit') {
        this.critChance = (this.critChance || 0.12) + 0.18;
        this.critMult = (this.critMult || 1.85) + 0.25;
      } else if (id === 'rage') {
        this.baseAtkMult *= 1.4;
        this.maxHp = Math.max(30, Math.round(this.maxHp * 0.8));
        this.hp = Math.min(this.hp, this.maxHp);
        this.drawHpBar();
      } else if (id === 'frenzy') {
        this.baseSpdMult *= 1.25;
        this.dmgTakenMult = (this.dmgTakenMult || 1) * 1.2;
      } else if (id === 'avarice') {
        this.xpPerGem *= 1.3;
        this.greedMult *= 1.3;
        this.enemySpdMult = (this.enemySpdMult || 1) * 1.15;
      } else if (id === 'mire') {
        this.maxHp = Math.max(30, Math.round(this.maxHp * 0.85));
        this.hp = Math.min(this.hp, this.maxHp);
        this.drawHpBar();
      }
      // 'bloom'은 triggerLoopBurst·explodeCanZone에서 hasArcana('bloom')로 즉시 반영
      this.recalcPassives();
      persist();
      SFX.playEvolve();
      if (this.player) {
        this.showFloatText(this.player.x, this.player.y - 72, t('rune.picked', { name: L(a) }), '#ffd400', 17);
        this.cameras.main.flash(230, 255, 240, 150);
      }
      this.updateHUD();
    }

    // 판 시작 전(또는 첫 보스 격파 후) 아르카나 3지선다
    openArcanaChoice(kind = 'first') {
      const pool = Phaser.Utils.Array.Shuffle(
        arcanaPool(this.save).filter((a) => !this.hasArcana(a.id))
      ).slice(0, 3);
      if (!pool.length) return;
      this.paused = true;
      this.physics.pause();
      const ribbon = $('arcana-ribbon');
      const sub = $('arcana-sub');
      const skip = $('btn-arcana-skip');
      if (ribbon) ribbon.textContent = t(kind === 'second' ? 'rune.secondRibbon' : 'rune.ribbon');
      if (sub) sub.textContent = t(kind === 'second' ? 'rune.secondSub' : 'rune.sub');
      if (skip) skip.textContent = t(kind === 'second' ? 'rune.skipSecond' : 'rune.skip');
      const box = $('arcana-choices');
      const lockedRow = arcanaLockedRow(this.save);
      box.innerHTML = pool.map((a) => `
        <button class="arcana-card" data-id="${a.id}">
          <div class="choice-ico">${a.icon}</div>
          <div class="choice-info">
            <h3>${L(a)}</h3>
            <p>${L(a, 'desc')}</p>
          </div>
        </button>
      `).join('') + (lockedRow ? `<div class="arcana-locked-row">${lockedRow}</div>` : '');
      $('arcana-modal').classList.remove('hidden');
      const close = () => {
        $('arcana-modal').classList.add('hidden');
        this.paused = false;
        this.physics.resume();
      };
      box.querySelectorAll('.arcana-card').forEach((btn) => {
        btn.onclick = () => {
          this.applyArcana(btn.dataset.id);
          close();
          this.updateHUD();
        };
      });
      if (skip) {
        skip.onclick = () => {
          close();
        };
      }
    }

    isMaxedBuild() {
      const wIds = Object.keys(this.weapons);
      const pIds = Object.keys(this.passives);
      return wIds.length >= 6 && wIds.every((k) => this.weapons[k] >= 5)
        && pIds.length >= 6 && pIds.every((k) => this.passives[k] >= 5);
    }

    // 리미트 브레이크: 모든 장비 만렙 이후에도 무한 미세 성장
    applyLimitBreak() {
      this.limitBreak = (this.limitBreak || 0) + 1;
      this.baseAtkMult *= 1.04;
      this.baseSpdMult *= 1.015;
      this.baseAreaMult = (this.baseAreaMult || 1) + 0.02;
      this.baseCdMult = Math.max(0.4, (this.baseCdMult || 1) * 0.985);
      this.recalcPassives();
      SFX.playEvolve();
      this.cameras.main.shake(190, 0.005);
      this.cameras.main.flash(220, 255, 230, 120);
      if (this.player) this.showFloatText(this.player.x, this.player.y - 74, t('levelup.limitFloat', { n: this.limitBreak }), '#ffd400', 20);
      this.updateHUD();
    }

    // ================= v24: 잔상·스파크·충격파 이펙트 풀 (v29: 링·플래시·데미지 숫자까지 풀링, tween 제거) =================
    // 같은 텍스처 이미지를 재사용해 드로우콜을 묶고, tween 없이 직접 alpha를 갱신한다.
    fxInit() {
      this.fxDots = [];
      this.fxDotPool = [];
      this.fxRings = [];
      this.fxRingPool = [];
      this.fxFlash = [];
      this.fxFlashPool = [];
    }

    // v29: 호출부에서 opt 객체를 만들지 않아도 되는 원시 인자 버전 (GC·할당 절약)
    fxDotRaw(x, y, r, color, vx, vy, life, grow, depth, alpha) {
      if (!this.fxDots) this.fxInit();
      let d = this.fxDotPool.pop();
      if (!d) {
        if (this.fxDots.length >= 220) {
          d = this.fxDots.shift();
        } else {
          d = this.add.image(x, y, 'dot_tex').setDepth(depth || 15);
        }
      }
      if (!d) return;
      const dp = depth || 15;
      d.setPosition(x, y)
        .setDisplaySize(r * 2, r * 2)
        .setTint(color === undefined ? 0xffffff : color)
        .setAlpha(alpha === undefined ? 1 : alpha)
        .setVisible(true);
      if (d.depth !== dp) d.setDepth(dp);
      d.fxVx = vx || 0;
      d.fxVy = vy || 0;
      d.fxAge = 0;
      d.fxLife = life || 0.34;
      d.fxR = r;
      d.fxGrow = grow || 0;
      d.fxA0 = alpha === undefined ? 1 : alpha;
      this.fxDots.push(d);
    }

    fxDot(x, y, opt = {}) {
      this.fxDotRaw(x, y, opt.r || 5, opt.color === undefined ? 0xffffff : opt.color, opt.vx || 0, opt.vy || 0,
        opt.life || 0.34, opt.grow || 0, opt.depth || 15, opt.alpha === undefined ? 1 : opt.alpha);
    }

    // 사방으로 튀는 반짝 스파크
    fxSpark(x, y, color, n = 8, opt = {}) {
      const speed = opt.speed || 150;
      const r0 = opt.r0 || 6;
      const rBase = opt.r || 4;
      const life = opt.life || 0.34;
      const depth = opt.depth || 15;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.9);
        this.fxDotRaw(x + Math.cos(a) * r0, y + Math.sin(a) * r0,
          rBase * (0.6 + Math.random() * 0.7), color,
          Math.cos(a) * sp, Math.sin(a) * sp,
          life * (0.7 + Math.random() * 0.6), 0, depth, 1);
      }
    }

    // v29: 퍼져 나가는 충격파 링 — 도형 Arc + tween 대신 풀링 이미지(ring_tex). updateFx에서 성장·소멸.
    fxRing(x, y, r, color, opt = {}) {
      if (!this.fxDots) this.fxInit();
      const arr = this.fxRings;
      let ring = this.fxRingPool.pop();
      if (!ring) {
        if (arr.length >= FX_RING_MAX) ring = arr.shift();
        else ring = this.add.image(x, y, 'ring_tex').setDepth(opt.depth || 14);
      }
      if (!ring) return null;
      const size = Math.max(8, (2 * r) / RING_R_FRAC);
      const a0 = opt.alpha === undefined ? 0.85 : opt.alpha;
      const dp = opt.depth || 14;
      ring.setPosition(x, y).setDisplaySize(size, size).setTint(color).setAlpha(a0).setVisible(true);
      if (ring.depth !== dp) ring.setDepth(dp);
      ring.fxAge = 0;
      ring.fxLife = Math.max(0.05, (opt.dur || 300) / 1000);
      ring.fxBase = ring.scaleX;
      ring.fxS1 = opt.scale || 2.6;
      ring.fxA0 = a0;
      arr.push(ring);
      return ring;
    }

    // 부모 기준으로 퍼지는 이중 링 (진화 무기/보스급 연출)
    fxRingDouble(x, y, r, color, opt = {}) {
      this.fxRing(x, y, r, color, opt);
      this.time.delayedCall(70, () => {
        if (this.scene.isActive()) this.fxRing(x, y, r * 0.6, 0xffffff, { ...opt, dur: (opt.dur || 300) * 0.8, width: 3, alpha: 0.7 });
      });
    }

    // v29: 피격 플래시 — 도형 Arc + tween 대신 풀링 이미지(flash_tex)
    hitFlash(x, y, size, color) {
      if (!this.fxDots) this.fxInit();
      const arr = this.fxFlash;
      let f = this.fxFlashPool.pop();
      if (!f) {
        if (arr.length >= FX_FLASH_MAX) f = arr.shift();
        else f = this.add.image(x, y, 'flash_tex').setDepth(16);
      }
      if (!f) return;
      f.setPosition(x, y).setDisplaySize(size, size).setTint(color || 0xffffff).setAlpha(0.9).setVisible(true);
      if (f.depth !== 16) f.setDepth(16);
      f.flAge = 0; f.flLife = 0.19; f.flBase = f.scaleX; f.flA0 = 0.9;
      arr.push(f);
    }

    updateFx(dt) {
      // 스파크 도트
      const dots = this.fxDots;
      if (dots && dots.length) {
        for (let i = dots.length - 1; i >= 0; i--) {
          const d = dots[i];
          d.fxAge += dt;
          if (d.fxAge >= d.fxLife) {
            d.setVisible(false);
            dots.splice(i, 1);
            if (this.fxDotPool.length < 220) this.fxDotPool.push(d);
            continue;
          }
          const k = d.fxAge / d.fxLife;
          if (d.fxVx || d.fxVy) {
            d.x += d.fxVx * dt;
            d.y += d.fxVy * dt;
            d.fxVx *= 0.90;
            d.fxVy *= 0.90;
          }
          if (d.fxGrow) {
            const s = Math.max(0.4, d.fxR + d.fxGrow * k);
            d.setDisplaySize(s * 2, s * 2);
          }
          d.setAlpha(d.fxA0 * (1 - k) * (1 - k * 0.3));
        }
      }
      // v29: 충격파 링 (Cubic.easeOut 성장 + 페이드)
      const rings = this.fxRings;
      if (rings && rings.length) {
        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i];
          r.fxAge += dt;
          if (r.fxAge >= r.fxLife) {
            r.setVisible(false);
            rings.splice(i, 1);
            if (this.fxRingPool.length < FX_RING_MAX) this.fxRingPool.push(r);
            continue;
          }
          const k = r.fxAge / r.fxLife;
          const e = 1 - (1 - k) * (1 - k) * (1 - k);
          r.setScale(r.fxBase * (1 + (r.fxS1 - 1) * e));
          r.setAlpha(r.fxA0 * (1 - e));
        }
      }
      // v29: 피격 플래시 (선형 성장 + 페이드)
      const fls = this.fxFlash;
      if (fls && fls.length) {
        for (let i = fls.length - 1; i >= 0; i--) {
          const f = fls[i];
          f.flAge += dt;
          if (f.flAge >= f.flLife) {
            f.setVisible(false);
            fls.splice(i, 1);
            if (this.fxFlashPool.length < FX_FLASH_MAX) this.fxFlashPool.push(f);
            continue;
          }
          const k = f.flAge / f.flLife;
          f.setScale(f.flBase * (1 + 1.1 * k));
          f.setAlpha(f.flA0 * (1 - k));
        }
      }
      // v29: 데미지 숫자 (풀링 텍스트, tween 대신 직접 이동·소멸)
      const fp = this._floatPool;
      if (fp && fp.length) {
        for (let i = 0; i < fp.length; i++) {
          const o = fp[i];
          if (!o.active) continue;
          o.fxAge += dt;
          const k = o.fxAge / o.fxLife;
          if (k >= 1) {
            o.setVisible(false).setActive(false).setScale(1);
            continue;
          }
          o.y = o.fxY0 - o.fxDist * k;
          o.setAlpha(1 - k);
          if (o.fxPop) {
            const t2 = Math.min(1, o.fxAge / (o.fxPop === 2 ? 0.13 : 0.11));
            const back = 1 + 2.70158 * Math.pow(t2 - 1, 3) + 1.70158 * Math.pow(t2 - 1, 2); // Back.easeOut
            if (o.fxPop === 2) o.setScale(0.5 + 0.92 * back);
            else o.setScale(0.55 + 0.63 * back);
          }
        }
      }
    }

    // v22: 월드 장식 — 개별 오브젝트 118개(컨테이너+자식) 대신 정적 Graphics 한 장에 그려 드로우콜 절약
    drawWorldLandmarks(g, id) {
      const OUT = 0x1e1b4b;
      const count = 118;
      const shadow = (x, y, w) => { g.fillStyle(OUT, 0.16); g.fillEllipse(x, y + 18, w, 16); };
      for (let i = 0; i < count; i++) {
        const lx = 110 + Math.random() * (WORLD - 220);
        const ly = 110 + Math.random() * (WORLD - 220);
        if (Phaser.Math.Distance.Between(lx, ly, WORLD / 2, WORLD / 2) < 200) continue;
        const pick = i % 7;
        const s = 0.85 + Math.random() * 0.5;
        if (id === 'meadow') {
          if (pick < 3) {
            shadow(lx, ly, 42 * s);
            g.fillStyle(0x92400e, 1);
            g.fillRect(lx - 6 * s, ly - 4 * s, 12 * s, 22 * s);
            g.lineStyle(2 * s, OUT, 1);
            g.strokeRect(lx - 6 * s, ly - 4 * s, 12 * s, 22 * s);
            g.fillStyle(0x22c55e, 1);
            g.fillCircle(lx, ly - 18 * s, 22 * s);
            g.strokeCircle(lx, ly - 18 * s, 22 * s);
            g.fillStyle(0x86efac, 0.8);
            g.fillCircle(lx - 7 * s, ly - 24 * s, 6 * s);
          } else if (pick < 5) {
            shadow(lx, ly, 30 * s);
            g.fillStyle(0x4ade80, 1);
            g.fillEllipse(lx - 10 * s, ly + 4 * s, 7 * s, 20 * s);
            g.fillEllipse(lx, ly + 2 * s, 7 * s, 22 * s);
            g.fillEllipse(lx + 10 * s, ly + 4 * s, 7 * s, 20 * s);
            g.fillStyle(PALETTE[i % PALETTE.length], 1);
            g.fillCircle(lx, ly - 12 * s, 7 * s);
            g.lineStyle(1.8 * s, OUT, 1);
            g.strokeCircle(lx, ly - 12 * s, 7 * s);
            g.fillStyle(0xfff7c0, 1);
            g.fillCircle(lx, ly - 12 * s, 2.6 * s);
          } else if (pick < 6) {
            shadow(lx, ly, 34 * s);
            [[-8, 4, 9], [7, 6, 7], [0, -6, 6]].forEach(([dx, dy, r]) => {
              g.fillStyle(0xd6d3c4, 1);
              g.fillCircle(lx + dx * s, ly + dy * s, r * s);
              g.lineStyle(1.8 * s, OUT, 1);
              g.strokeCircle(lx + dx * s, ly + dy * s, r * s);
            });
          } else {
            g.fillStyle(0xd9f99d, 0.95);
            g.fillEllipse(lx, ly + 2 * s, 30 * s, 12 * s);
          }
        } else if (id === 'beach') {
          if (pick < 3) {
            shadow(lx, ly, 40 * s);
            g.fillStyle(0xb45309, 1);
            g.fillRect(lx - 5 * s, ly - 8 * s, 10 * s, 26 * s);
            g.lineStyle(2 * s, OUT, 1);
            g.strokeRect(lx - 5 * s, ly - 8 * s, 10 * s, 26 * s);
            g.fillStyle(0x16a34a, 1);
            g.fillEllipse(lx - 13 * s, ly - 12 * s, 26 * s, 11 * s);
            g.fillStyle(0x22c55e, 1);
            g.fillEllipse(lx + 13 * s, ly - 14 * s, 24 * s, 10 * s);
            g.fillStyle(0x4ade80, 1);
            g.fillCircle(lx, ly - 18 * s, 11 * s);
            g.lineStyle(2 * s, OUT, 1);
            g.strokeCircle(lx, ly - 18 * s, 11 * s);
          } else if (pick < 5) {
            g.fillStyle(0xfde68a, 1);
            g.fillEllipse(lx, ly + 2 * s, 46 * s, 18 * s);
            g.lineStyle(2 * s, OUT, 1);
            g.strokeEllipse(lx, ly + 2 * s, 46 * s, 18 * s);
            g.fillStyle(0xfef3c7, 1);
            g.fillEllipse(lx, ly - 4 * s, 24 * s, 9 * s);
          } else {
            shadow(lx, ly, 24 * s);
            g.fillStyle(pick % 2 ? 0xfbcfe8 : 0xfda4af, 1);
            g.fillCircle(lx, ly, 10 * s);
            g.lineStyle(2 * s, OUT, 1);
            g.strokeCircle(lx, ly, 10 * s);
            g.fillStyle(0xffffff, 0.75);
            g.fillRect(lx - 9 * s, ly - 1 * s, 18 * s, 2 * s);
          }
        } else if (id === 'candy') {
          shadow(lx, ly, 30 * s);
          g.fillStyle(0xffffff, 1);
          g.fillRect(lx - 3.5 * s, ly - 4 * s, 7 * s, 26 * s);
          g.lineStyle(2 * s, OUT, 1);
          g.strokeRect(lx - 3.5 * s, ly - 4 * s, 7 * s, 26 * s);
          g.fillStyle(i % 2 === 0 ? 0xff4d8d : 0x38bdf8, 1);
          g.fillCircle(lx, ly - 16 * s, 16 * s);
          g.strokeCircle(lx, ly - 16 * s, 16 * s);
          g.fillStyle(0xffffff, 0.55);
          g.fillCircle(lx, ly - 16 * s, 8 * s);
        } else if (id === 'cosmos') {
          const col = i % 2 === 0 ? 0xa855f7 : 0x38bdf8;
          g.fillStyle(col, 1);
          g.fillTriangle(lx, ly - 26 * s, lx + 14 * s, ly - 6 * s, lx, ly + 12 * s);
          g.fillTriangle(lx, ly - 26 * s, lx - 14 * s, ly - 6 * s, lx, ly + 12 * s);
          g.lineStyle(2.2 * s, 0xffffff, 0.9);
          g.strokeTriangle(lx, ly - 26 * s, lx + 14 * s, ly - 6 * s, lx, ly + 12 * s);
          g.strokeTriangle(lx, ly - 26 * s, lx - 14 * s, ly - 6 * s, lx, ly + 12 * s);
        } else if (id === 'snow') {
          shadow(lx, ly, 36 * s);
          g.fillStyle(0x38bdf8, 1);
          g.fillTriangle(lx - 18 * s, ly + 18 * s, lx, ly - 24 * s, lx + 18 * s, ly + 18 * s);
          g.lineStyle(2.2 * s, OUT, 1);
          g.strokeTriangle(lx - 18 * s, ly + 18 * s, lx, ly - 24 * s, lx + 18 * s, ly + 18 * s);
          g.fillStyle(0xffffff, 0.9);
          g.fillTriangle(lx - 8 * s, ly + 8 * s, lx, ly - 18 * s, lx + 8 * s, ly + 8 * s);
        } else {
          shadow(lx, ly, 30 * s);
          g.fillStyle(0xfef3c7, 1);
          g.fillRect(lx - 10 * s, ly - 18 * s, 20 * s, 32 * s);
          g.lineStyle(2.2 * s, OUT, 1);
          g.strokeRect(lx - 10 * s, ly - 18 * s, 20 * s, 32 * s);
          g.fillStyle(0xfbbf24, 1);
          g.fillRect(lx - 13 * s, ly - 26 * s, 26 * s, 8 * s);
          g.strokeRect(lx - 13 * s, ly - 26 * s, 26 * s, 8 * s);
        }
      }
    }

    spawnAmbientParticles() {
      const cols = {
        meadow: [0xffffff, 0xfef08a, 0xf9a8d4],
        beach: [0x7dd3fc, 0xffffff, 0xfde047],
        candy: [0xf472b6, 0x38bdf8, 0xfde047],
        cosmos: [0xc084fc, 0x38bdf8, 0xffffff],
        snow: [0xffffff, 0xe0f2fe],
        castle: [0xfde047, 0xe879f9, 0xffffff],
      }[this.stage.id] || [0xffffff];
      for (let i = 0; i < 26; i++) {
        const p = this.add.circle(Math.random() * 450, Math.random() * 800, 3 + Math.random() * 3, cols[i % cols.length], 0.55)
          .setScrollFactor(0)
          .setDepth(25);
        this.tweens.add({
          targets: p,
          y: p.y + 180 + Math.random() * 140,
          x: p.x + (Math.random() - 0.5) * 90,
          alpha: 0.1,
          duration: 3200 + Math.random() * 2500,
          repeat: -1,
          onRepeat: () => {
            p.setPosition(Math.random() * 450, -10);
            p.setAlpha(0.55);
          },
        });
      }
    }

    // ================= v23: 스테이지별 환경 기믹 =================
    //  meadow: 솔솔 바람길 / beach: 밀려오는 파도 / candy: 젤리 트램폴린
    //  cosmos: 워프 게이트 / snow: 미끄러운 빙판 / castle: 마법 룬진
    initStageGimmick() {
      const id = this.stage.id;
      const gm = this.gm = {
        id, moveMult: 1, pushX: 0, pushY: 0, ovx: null, ovy: null,
        nextAt: 5.5, phase: 'idle', t: 0, ang: 0,
        pads: [], ice: [], portals: [], runes: [],
        onIce: false, driftX: 0, driftY: 0,
        bounceUntil: 0, bounceDir: 0,
        portalCd: 0, runeOn: false, wave: null,
      };
      this.gmGfx = this.add.graphics().setDepth(4);
      this.gmFxGfx = this.add.graphics().setDepth(6);
      this.runeBoost = 1;
      const cx = WORLD / 2;
      const cy = WORLD / 2;
      const rnd = (a, b) => a + Math.random() * (b - a);
      let n = { candy: 8, snow: 7, cosmos: 2, castle: 6 }[id] || 0;
      for (let i = 0; i < n; i++) {
        const ang = (Math.PI * 2 * i) / Math.max(1, n) + rnd(-0.25, 0.25);
        const rad = rnd(230, 950);
        const x = Phaser.Math.Clamp(cx + Math.cos(ang) * rad, 200, WORLD - 200);
        const y = Phaser.Math.Clamp(cy + Math.sin(ang) * rad, 200, WORLD - 200);
        if (id === 'candy') gm.pads.push({ x, y, r: 60, cd: 0 });
        else if (id === 'snow') gm.ice.push({ x, y, rx: rnd(130, 210), ry: rnd(95, 150), rot: rnd(0, Math.PI) });
        else if (id === 'cosmos') gm.portals.push({ x, y, r: 56, cd: 0 });
        else if (id === 'castle') gm.runes.push({ x, y, r: rnd(105, 140), ph: rnd(0, 6.28) });
      }
      // 워프 게이트는 쌍으로: 2개가 서로 연결된다
      this.drawGimmickStatic();
    }

    drawGimmickStatic() {
      const g = this.gmGfx;
      if (!g) return;
      g.clear();
      const gm = this.gm;
      gm.pads.forEach((pd) => {
        g.fillStyle(0xffc2d6, 0.55);
        g.fillCircle(pd.x, pd.y, pd.r);
        g.lineStyle(4, 0xff5c96, 0.85);
        g.strokeCircle(pd.x, pd.y, pd.r);
        g.fillStyle(0xffffff, 0.6);
        g.fillCircle(pd.x - pd.r * 0.28, pd.y - pd.r * 0.3, pd.r * 0.22);
      });
      gm.ice.forEach((ic) => {
        g.fillStyle(0xdff4ff, 0.72);
        g.fillEllipse(ic.x, ic.y, ic.rx * 2, ic.ry * 2);
        g.lineStyle(4, 0x7cc7ef, 0.8);
        g.strokeEllipse(ic.x, ic.y, ic.rx * 2, ic.ry * 2);
        g.lineStyle(2.5, 0xffffff, 0.85);
        g.beginPath();
        g.moveTo(ic.x - ic.rx * 0.45, ic.y + ic.ry * 0.2);
        g.lineTo(ic.x + ic.rx * 0.3, ic.y - ic.ry * 0.25);
        g.strokePath();
      });
      gm.portals.forEach((pt, i) => {
        const col = i % 2 === 0 ? 0xa855f7 : 0x38bdf8;
        g.fillStyle(col, 0.26);
        g.fillCircle(pt.x, pt.y, pt.r);
        g.lineStyle(6, col, 0.95);
        g.strokeCircle(pt.x, pt.y, pt.r);
        g.lineStyle(3, 0xffffff, 0.75);
        g.strokeCircle(pt.x, pt.y, pt.r * 0.55);
      });
      gm.runes.forEach((rn) => {
        g.lineStyle(5, 0xfde047, 0.7);
        g.strokeCircle(rn.x, rn.y, rn.r);
        g.lineStyle(2.5, 0xffffff, 0.55);
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8;
          g.beginPath();
          g.moveTo(rn.x + Math.cos(a) * (rn.r - 16), rn.y + Math.sin(a) * (rn.r - 16));
          g.lineTo(rn.x + Math.cos(a) * (rn.r + 8), rn.y + Math.sin(a) * (rn.r + 8));
          g.strokePath();
        }
      });
    }

    updateStageGimmick(time, dt) {
      const gm = this.gm;
      if (!gm || !this.player) return;
      const p = this.player;
      gm.moveMult = 1;
      gm.pushX = 0;
      gm.pushY = 0;
      gm.ovx = null;
      gm.ovy = null;
      this.runeBoost = 1;
      const fx = this.gmFxGfx;
      if (fx) fx.clear();

      // ---- 솔솔 바람길 (초원)
      if (gm.id === 'meadow') {
        if (gm.phase === 'idle' && this.elapsed >= gm.nextAt) {
          gm.phase = 'warn';
          gm.t = 0.9;
          gm.ang = Math.random() * Math.PI * 2;
          showWaveWarn(t('stage.gimmickTag', { name: L(this.stage, 'gimmickName') }));
          SFX.playPop();
        }
        if (gm.phase === 'warn') {
          gm.t -= dt;
          this.drawGustArrow(fx, gm.ang, 0.55);
          if (gm.t <= 0) { gm.phase = 'blow'; gm.t = 0.75; }
        } else if (gm.phase === 'blow') {
          gm.t -= dt;
          const k = Math.min(1, gm.t / 0.75);
          gm.pushX = Math.cos(gm.ang) * 330 * k;
          gm.pushY = Math.sin(gm.ang) * 330 * k;
          gm.moveMult = 1.12;
          this.drawGustArrow(fx, gm.ang, 1);
          // 바람에 날리는 물감: 지나간 자리에 넓게 칠해진다
          if (Math.random() < 0.5) this.stampSplash(p.x + (Math.random() - 0.5) * 90, p.y + (Math.random() - 0.5) * 90, 70, this.hero.color);
          if (gm.t <= 0) { gm.phase = 'idle'; gm.nextAt = this.elapsed + 9 + Math.random() * 4; }
        }
      }

      // ---- 밀려오는 파도 (해변)
      if (gm.id === 'beach') {
        if (!gm.wave && this.elapsed >= gm.nextAt) {
          const ang = Math.random() * Math.PI * 2;
          gm.wave = { ang, prog: 0, sx: p.x - Math.cos(ang) * 760, sy: p.y - Math.sin(ang) * 760 };
          SFX.playBoing();
          showWaveWarn(t('stage.gimmickTag', { name: L(this.stage, 'gimmickName') }));
        }
        if (gm.wave) {
          const w = gm.wave;
          w.prog += dt * 620;
          const front = { x: w.sx + Math.cos(w.ang) * w.prog, y: w.sy + Math.sin(w.ang) * w.prog };
          // 파도 선(직선)과 플레이어 거리
          const nxv = -Math.sin(w.ang);
          const nyv = Math.cos(w.ang);
          const dx = p.x - front.x;
          const dy = p.y - front.y;
          const along = dx * Math.cos(w.ang) + dy * Math.sin(w.ang);
          const side = Math.abs(dx * nxv + dy * nyv);
          if (fx) {
            for (let s = -7; s <= 7; s++) {
              const bx = front.x + nxv * s * 88;
              const by = front.y + nyv * s * 88;
              const wob = Math.sin(time * 0.007 + s * 0.9) * 9;
              fx.fillStyle(0x9be7ff, 0.42);
              fx.fillCircle(bx, by, 52 + wob);
              fx.fillStyle(0xffffff, 0.72);
              fx.fillCircle(bx, by, 30 + wob * 0.6);
              fx.fillStyle(0xffffff, 0.9);
              fx.fillCircle(bx - nxv * 12, by - nyv * 12, 12);
            }
            // 파도가 지나간 자리는 물감이 번진다
            if (Math.floor(w.prog / 90) !== Math.floor((w.prog - dt * 620) / 90)) {
              for (let s = -2; s <= 2; s++) {
                this.stampSplash(front.x + nxv * s * 150 + (Math.random() - 0.5) * 40,
                  front.y + nyv * s * 150 + (Math.random() - 0.5) * 40, 120, 0x7dd3fc);
              }
            }
          }
          if (Math.abs(along) < 60 && side < 760) {
            gm.pushX = Math.cos(w.ang) * 250;
            gm.pushY = Math.sin(w.ang) * 250;
            gm.moveMult = 1.1;
            if (Math.random() < 0.35) this.stampSplash(p.x, p.y + 10, 90, 0x7dd3fc);
          }
          if (w.prog > 1560) { gm.wave = null; gm.nextAt = this.elapsed + 10 + Math.random() * 4; }
        }
      }

      // ---- 젤리 트램폴린 (캔디)
      if (gm.id === 'candy') {
        gm.pads.forEach((pd, i) => {
          const d = Phaser.Math.Distance.Between(p.x, p.y, pd.x, pd.y);
          const near = d < pd.r;
          if (fx) {
            const pulse = near ? 1 + Math.sin(time * 0.02) * 0.06 : 1 + Math.sin(time * 0.004 + i) * 0.03;
            fx.lineStyle(near ? 5 : 3, 0xff2a78, near ? 0.95 : 0.45);
            fx.strokeCircle(pd.x, pd.y, pd.r * pulse);
          }
          if (near && time > pd.cd) {
            pd.cd = time + 900;
            gm.bounceUntil = time + 340;
            gm.bounceDir = Math.atan2(p.y - pd.y, p.x - pd.x);
            if (d < 8) gm.bounceDir = Math.random() * Math.PI * 2;
            this.paintAt(pd.x, pd.y, 120);
            SFX.playBoing();
            SFX.playPop();
            this.showFloatText(pd.x, pd.y - 42, t('stage.bounce'), '#ff2a78', 17);
            const ring = this.add.circle(pd.x, pd.y, pd.r, 0xffd400, 0.4).setDepth(9);
            this.tweens.add({ targets: ring, scale: 2, alpha: 0, duration: 340, onComplete: () => ring.destroy() });
          }
        });
        if (time < gm.bounceUntil) {
          gm.moveMult = 2.1;
          gm.ovx = Math.cos(gm.bounceDir);
          gm.ovy = Math.sin(gm.bounceDir);
        }
      }

      // ---- 워프 게이트 (코스모스)
      if (gm.id === 'cosmos' && gm.portals.length >= 2) {
        gm.portals.forEach((pt, i) => {
          const d = Phaser.Math.Distance.Between(p.x, p.y, pt.x, pt.y);
          if (fx) {
            fx.lineStyle(3, i % 2 ? 0x38bdf8 : 0xa855f7, 0.85);
            const rr = pt.r * (0.62 + 0.1 * Math.sin(time * 0.008 + i * 2));
            for (let k = 0; k < 3; k++) {
              const a0 = time * 0.004 + (Math.PI * 2 * k) / 3;
              fx.beginPath();
              fx.arc(pt.x, pt.y, rr, a0, a0 + 1.1);
              fx.strokePath();
            }
          }
          if (d < pt.r && time > gm.portalCd) {
            const other = gm.portals[1 - i];
            gm.portalCd = time + 2200;
            const ox = p.x, oy = p.y;
            this.paintAt(ox, oy, 120);
            p.setPosition(other.x, other.y);
            this.paintAt(other.x, other.y, 150);
            this.cameras.main.flash(180, 180, 120, 255);
            this.cameras.main.shake(120, 0.005);
            SFX.playBoost();
            this.showFloatText(other.x, other.y - 52, t('stage.warp'), '#a855f7', 18);
            for (let k = 0; k < 10; k++) {
              const a = Math.random() * Math.PI * 2;
              const sp = this.add.circle(ox, oy, 5, 0xa855f7, 0.8).setDepth(15);
              this.tweens.add({ targets: sp, x: ox + Math.cos(a) * 60, y: oy + Math.sin(a) * 60, alpha: 0, duration: 300, onComplete: () => sp.destroy() });
            }
          }
        });
      }

      // ---- 미끄러운 빙판 (스노우)
      if (gm.id === 'snow') {
        gm.onIce = false;
        gm.ice.forEach((ic) => {
          const dx = (p.x - ic.x) / ic.rx;
          const dy = (p.y - ic.y) / ic.ry;
          const inside = dx * dx + dy * dy < 1;
          if (inside) gm.onIce = true;
          if (fx && inside) {
            fx.lineStyle(3, 0xffffff, 0.8);
            fx.strokeEllipse(ic.x, ic.y, ic.rx * 2, ic.ry * 2);
          }
        });
        if (gm.onIce) {
          gm.moveMult = 1.3;
          gm.slideMode = true;
        }
      }

      // ---- 마법 룬진 (캐슬)
      if (gm.id === 'castle') {
        let on = false;
        gm.runes.forEach((rn, i) => {
          const d = Phaser.Math.Distance.Between(p.x, p.y, rn.x, rn.y);
          const inside = d < rn.r;
          if (inside) on = true;
          if (fx) {
            const a = time * 0.0016 + rn.ph;
            fx.lineStyle(inside ? 5 : 2.5, inside ? 0xfff3a8 : 0xfde047, inside ? 0.95 : 0.55);
            for (let k = 0; k < 6; k++) {
              const aa = a + (Math.PI * 2 * k) / 6;
              fx.beginPath();
              fx.arc(rn.x, rn.y, rn.r - 10, aa, aa + 0.7);
              fx.strokePath();
            }
            if (inside) {
              fx.fillStyle(0xfde047, 0.1 + 0.05 * Math.sin(time * 0.01));
              fx.fillCircle(rn.x, rn.y, rn.r - 6);
            }
          }
        });
        gm.runeOn = on;
        if (on) this.runeBoost = 1.18;
      }

      // 빙판 드리프트(관성): 방향 전환이 미끄덩
      if (gm.id === 'snow') {
        const targetX = this._inputX || 0;
        const targetY = this._inputY || 0;
        if (gm.onIce) {
          gm.driftX = Phaser.Math.Linear(gm.driftX, targetX, 0.055);
          gm.driftY = Phaser.Math.Linear(gm.driftY, targetY, 0.055);
          if (Math.hypot(gm.driftX, gm.driftY) > 0.08) {
            gm.ovx = gm.driftX;
            gm.ovy = gm.driftY;
          }
        } else {
          gm.driftX = Phaser.Math.Linear(gm.driftX, targetX, 0.5);
          gm.driftY = Phaser.Math.Linear(gm.driftY, targetY, 0.5);
        }
      }
    }

    drawGustArrow(g, ang, alpha) {
      if (!g) return;
      const p = this.player;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      // 바람이 부는 방향으로 흰색 물결 화살표 3개를 크게 그린다
      for (let k = -1; k <= 1; k++) {
        for (let row = 0; row < 3; row++) {
          const back = 60 + row * 74;
          const ox = p.x - c * back + -s * k * 74;
          const oy = p.y - s * back + c * k * 74;
          const a = alpha * (0.9 - row * 0.22);
          g.fillStyle(0xffffff, a);
          g.fillTriangle(
            ox + c * 34, oy + s * 34,
            ox - c * 18 - s * 26, oy - s * 18 + c * 26,
            ox - c * 18 + s * 26, oy - s * 18 - c * 26
          );
          g.lineStyle(3, 0x0d9488, a * 0.9);
          g.strokeTriangle(
            ox + c * 34, oy + s * 34,
            ox - c * 18 - s * 26, oy - s * 18 + c * 26,
            ox - c * 18 + s * 26, oy - s * 18 - c * 26
          );
        }
      }
    }

    update(time, delta) {
      if (this.paused) return;
      // v23: 보스 처치 히트스톱 — 0.13초 얼렸다가 화려한 폭발로 이어지는 손맛
      if (this.hitstopUntil) {
        if (this.time.now < this.hitstopUntil) return;
        this.hitstopUntil = 0;
        this.physics.world.resume();
      }
      // v30: 슬로모 펄스 종료 · 방향성 카메라 킥 감쇠
      if (this.slowMoUntil && this.time.now >= this.slowMoUntil) {
        this.slowMoUntil = 0;
        this.slowMoScale = 1;
        this.applySpeed();
      }
      if (this.camKickUntil) {
        const rem = this.camKickUntil - this.time.now;
        if (rem > 0) {
          const k = rem / (this.camKickDur || 1);
          this.cameras.main.setFollowOffset(Math.cos(this.camKickAng) * this.camKickPow * k, Math.sin(this.camKickAng) * this.camKickPow * k);
        } else {
          this.camKickUntil = 0;
          this.cameras.main.setFollowOffset(0, 0);
        }
      }
      if (this.pendingSecondArcana) {
        this.pendingSecondArcana = false;
        this.openArcanaChoice('second');
        return;
      }
      const dt = (delta / 1000) * (this.speedMult || 1);
      this.elapsed += dt;
      this.noHitTime += dt;
      this.updateHurtBlink(); // v21: 매 프레임 무적 점멸 상태 갱신

      // v25: 7.5초가 지나도록 레벨업이 없으면 살짝 밀어준다 (첫 레벨업 8~12초 보장)
      if (this.lv === 1 && this.elapsed > 7.5 && !this._firstNudge) {
        this._firstNudge = true;
        const need = Math.min(8, Math.max(1, Math.ceil((this.nextXp - this.xp) / Math.max(1, this.xpPerGem))));
        for (let i = 0; i < need; i++) {
          const g = this.dropGem(this.player.x + (Math.random() - 0.5) * 56, this.player.y + (Math.random() - 0.5) * 56, 'xp');
          if (g) { g.suckAt = this.time.now; g.suckSpeed = 780; }
        }
      }

      // v23: 겹친 레벨업 카드를 순서대로 이어서 띄운다
      if (!this.paused && this.pendingLevelUps > 0 && $('levelup-modal').classList.contains('hidden')) {
        this.openLevelUp();
        this.pendingLevelUps -= 1;
        return;
      }

      // v23: 콤보 지속 시간 (2.4초 안에 다음 처치가 없으면 끊긴다)
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.resetCombo();
      }

      if (this.feverTimer > 0) {
        this.feverTimer -= dt;
        this.fever = Math.max(0, (this.feverTimer / (this.feverDuration || 8.0)) * 100);
        if (this.feverTimer <= 0) {
          SFX.setFever(false);
          this.feverActive = false;
          const fr = $('fever-frame');
          if (fr) fr.classList.remove('on');
        }
      }

      // 이동 계산
      let vx = 0, vy = 0;
      if (this.cursors.left.isDown || this.keys.A.isDown) vx -= 1;
      if (this.cursors.right.isDown || this.keys.D.isDown) vx += 1;
      if (this.cursors.up.isDown || this.keys.W.isDown) vy -= 1;
      if (this.cursors.down.isDown || this.keys.S.isDown) vy += 1;
      if (this.joy.active) { vx = this.joy.dx; vy = this.joy.dy; }

      const onPaint = this.isOnPainted(this.player.x, this.player.y);
      if (this._onPaintShown !== onPaint) {
        this._onPaintShown = onPaint;
        $('hud-color-buff').classList.toggle('hidden', !onPaint);
      }

      const len = Math.hypot(vx, vy);
      let nx = 0, ny = 0;
      if (len > 0.05) {
        nx = vx / Math.max(1, len);
        ny = vy / Math.max(1, len);
      }
      this._inputX = nx;
      this._inputY = ny;
      // v23: 스테이지 환경 기믹(바람·파도·젤리·워프·빙판·룬)
      this.updateStageGimmick(time, dt);
      const gm = this.gm;
      let mx = nx, my = ny;
      if (gm && gm.ovx !== null && gm.ovx !== undefined) { mx = gm.ovx; my = gm.ovy; }
      const moving = len > 0.05 || (!!gm && gm.ovx !== null && gm.ovx !== undefined && Math.hypot(mx, my) > 0.12);
      const speed = 195 * this.spdMult * (onPaint ? 1.25 : 1.0) * (this.feverTimer > 0 ? 1.42 : 1.0)
        * (this.elapsed < this.fieldBoostUntil ? 1.3 : 1.0) * (gm ? gm.moveMult : 1);
      // v25: 대시 중에는 입력 무시하고 대시 속도로 미끄러진다
      const dashing = time < (this.dashUntil || 0);
      if (dashing) {
        this.player.setVelocity(this.dashVx, this.dashVy);
        if (time > (this.dashGhostAt || 0)) {
          this.dashGhostAt = time + 30;
          this.spawnDashGhost();
          this.damageBreakablesNear(this.player.x, this.player.y, 50, 9999);
        }
      } else {
        this.player.setVelocity(mx * speed + (gm ? gm.pushX : 0), my * speed + (gm ? gm.pushY : 0));
      }
      this.updateAvatar(time, delta, moving || dashing, mx, my);
      if (this.costumeHalo) this.costumeHalo.setPosition(this.player.x, this.player.y);
      if (this.costumeTag) this.costumeTag.setPosition(this.player.x, this.player.y - 52);

      // v24: 바닥 물감 자연 소멸 · 파티클 풀 · 발사체 잔상
      this.updatePaintLayer(dt);
      this.updateFx(dt);
      // v28: 고리 닫기 폭발용 궤적 갱신 · 물감통 6초 폭발 물감
      this.updateLoopTrail(time, dt);
      this.updateSplashCan(time, dt);
      if (this.projectiles) {
        this.projectiles.getChildren().forEach((p) => {
          if (!p.active) return;
          if ((p.trailAt || 0) > time) return;
          p.trailAt = time + 55;
          const tc = TRAIL_COLOR[p.texture && p.texture.key] || 0xffd400;
          const feverOn = this.feverTimer > 0;
          this.fxDotRaw(p.x, p.y, (p.trailR || 5) * (feverOn ? 1.25 : 1),
            feverOn ? PALETTE[Math.floor(Math.random() * PALETTE.length)] : tc, 0, 0, 0.26, 3, 10, 1);
        });
      }

      this.playerShadow.setPosition(this.player.x, this.player.y + 26);
      this.hpBg.setPosition(this.player.x, this.player.y + 39);
      this.hpFill.setPosition(this.player.x, this.player.y + 39).setSize(Math.max(0, (this.hp / this.maxHp) * 50), 5);
      this.feverAura.setPosition(this.player.x, this.player.y).setVisible(this.feverTimer > 0);
      if (this.feverTimer > 0) this.feverAura.setScale(1 + Math.sin(time * 0.02) * 0.14);

      // 무기 자동 발사 (아르카나 '스텝 템포': 빠를수록 공속 UP)
      let rateBonus = (onPaint ? 1.25 : 1.0) * (this.feverTimer > 0 ? 2.2 : 1.0);
      if (this.hasArcana('tempo')) {
        rateBonus *= 1 + Math.min(0.55, Math.max(0, (this.spdMult - 1) * 0.9 + (onPaint ? 0.12 : 0)));
      }
      this.fireWeapons((dt * rateBonus) / (this.cdMult || 1), time);

      // 롤러 & 마법방패 위성 회전 & 색칠
      this.rollers.forEach((r, idx) => {
        const ang = time * 0.0045 * (this.feverTimer > 0 ? 1.8 : 1) + r.angleOffset;
        const rad = r.rad || 76;
        const rx = this.player.x + Math.cos(ang) * rad;
        const ry = this.player.y + Math.sin(ang) * rad;
        r.setPosition(rx, ry).setRotation(ang + Math.PI / 2);
        if (Math.random() < 0.12) this.stampSplash(rx, ry, 42, PALETTE[idx % PALETTE.length]);
        // v24: 롤러 꼬리 반짝이 (v29: 풀링 스파크를 원시 인자로 직접 호출)
        if (Math.random() < 0.45) {
          this.fxDotRaw(rx, ry, 3.5, PALETTE[idx % PALETTE.length], 0, 0, 0.26, 2, 10, 1);
        }
        this.enemies.getChildren().forEach((e) => {
          if (Phaser.Math.Distance.Between(rx, ry, e.x, e.y) < 34) {
            const last = r.hitMap.get(e) || 0;
            if (time - last > 350) {
              r.hitMap.set(e, time);
              this.damageEnemy(e, (r.dmgBase || 18) * this.atkMult, rx, ry, 0, !!r.evo);
            }
          }
        });
      });

      // 몬스터 추적 & 자석 젬 (돌진/예고 중에는 속도 유지)
      const view = this.cameras.main.worldView;
      this.enemies.getChildren().forEach((e) => {
        if (!e.active) return;
        // v29: 피격 화이트 플래시 복원 (예전엔 피격마다 delayedCall 타이머를 만들었다)
        if (e.flashUntil && time >= e.flashUntil) { e.flashUntil = 0; this.refreshEnemyTint(e); }
        // 화면 근처 몬스터만 말랑 젤리 움직임(스쿼시) — 멀리 있는 개체는 건너뛴다
        // v29: 넉백 스쿼시도 피격마다 tween 대신 여기서 함께 계산
        if (e.baseScaleX && e.x > view.x - 120 && e.x < view.right + 120 && e.y > view.y - 120 && e.y < view.bottom + 120) {
          if (e.wobPhase === undefined) e.wobPhase = Math.random() * Math.PI * 2;
          const w = Math.sin(time * 0.009 + e.wobPhase) * 0.07;
          let sq = 0;
          if (e.squashUntil && time < e.squashUntil) sq = (e.squashAmt || 0.14) * ((e.squashUntil - time) / (e.squashDur || 75));
          e.setScale(e.baseScaleX * (1 + w) * (1 + sq), e.baseScaleY * (1 - w) * (1 - sq));
        }
        if (time < (e.frozenUntil || 0)) {
          e.setVelocity(0, 0);
          return;
        }
        if (e.tellUntil && time < e.tellUntil) {
          e.setVelocity(0, 0);
          return;
        }
        if (e.dashUntil && time < e.dashUntil) return;
        const ang = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        const slow = this.enemySlowUntil && this.time.now < this.enemySlowUntil ? 0.3 : 1;
        const esm = this.enemySpdMult || 1;
        e.setVelocity(Math.cos(ang) * e.spd * slow * esm, Math.sin(ang) * e.spd * slow * esm);
      });

      // 엘리트 · 보스 패턴 (예고 → 돌진/탄막)
      this.updateEnemyPatterns(time);

      // v23: 보석 흡입 — 자석 범위 안이거나 보스 드랍(suckAt)이면 강하게 빨려 들어온다
      const nowMs = this.time.now;
      this.gems.getChildren().forEach((g) => {
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, g.x, g.y);
        const sucking = g.suckAt && nowMs > g.suckAt;
        if (sucking || d < this.magnetRadius) {
          const ang = Math.atan2(this.player.y - g.y, this.player.x - g.x);
          const sp = Math.min(sucking ? (g.suckSpeed || 560) : 380, 130 + d * 4.2);
          g.setVelocity(Math.cos(ang) * sp, Math.sin(ang) * sp);
        }
      });

      if (this.boss && this.boss.active) {
        $('hud-boss-fill').style.width = `${Math.max(0, (this.boss.hp / this.boss.maxHp) * 100)}%`;
      }
      this.updateBossPointer(time, delta);

      if (Math.floor(time / 120) !== Math.floor((time - delta) / 120)) {
        this.updateHUD();
        this.checkDailyClear();
        // v23: 스테이지 클리어(생존 목표 달성) → 무한 모드 해금
        if (!this.stageCleared && !this.endless && this.elapsed >= (this.stage.clearTime || 120)) {
          this.onStageClear();
        }
      }
      // 미니맵 (약 8fps로 충분 — 900셀 루프 비용 절약)
      if (time > this.mmNextAt) {
        this.mmNextAt = time + 120;
        this.drawMinimap();
      }
      // v25: 대시 버튼 쿨타임 표시 (약 10fps)
      if (time > (this._dashUiAt || 0)) {
        this._dashUiAt = time + 100;
        dashUI(this);
      }
      // 필드 오브젝트 주기 스폰 (최대 18개)
      if (this.elapsed >= this.nextPickupAt) {
        this.nextPickupAt = this.elapsed + 7 + Math.random() * 5;
        if (this.pickups.countActive() < 18) this.spawnPickup();
      }
      // v29: 발사체 소프트 캡 — 화면 밖으로 멀리 날아간 것부터 정리(보이는 발사체는 건드리지 않는다)
      if (this.projectiles && time > (this._projPruneAt || 0)) {
        this._projPruneAt = time + 400;
        const pl = this.projectiles.getLength();
        if (pl > PROJ_CAP) {
          const list = this.projectiles.getChildren();
          let over = pl - PROJ_CAP + 20;
          for (let i = 0; i < list.length && over > 0; i++) {
            const p = list[i];
            if (!p.active) continue;
            const dx = p.x - this.player.x, dy = p.y - this.player.y;
            if (dx * dx + dy * dy > 560 * 560) { p.destroy(); over--; }
          }
        }
      }
    }

    // v19: 일일 도전 목표 달성 즉시 보상 지급 (판을 끝까지 보지 않아도 된다)
    checkDailyClear() {
      if (!this.daily || this.dailyGranted) return;
      const p = this.dailyProgress();
      if (!p.done) return;
      const save = getSave();
      if (save.dailyDoneDate === dateKey()) {
        this.dailyGranted = true;
        return;
      }
      save.dailyDoneDate = dateKey();
      save.gems += this.daily.reward.gems;
      save.coins += this.daily.reward.coins;
      persist();
      this.dailyGranted = true;
      SFX.playFever();
      this.cameras.main.flash(320, 255, 240, 120);
      if (this.player) this.showFloatText(this.player.x, this.player.y - 82, t('daily.clearedShort'), '#ffd400', 20);
      showToast(t('daily.cleared', { g: this.daily.reward.gems, c: this.daily.reward.coins }));
      this.updateHUD();
    }

    fireWeapons(dt, time) {
      for (let i = 0; i < WEAPON_FIRE.length; i++) {
        const cfg = WEAPON_FIRE[i];
        const lv = this.weapons[cfg.id];
        if (!lv) continue;
        this.wTimers[cfg.id] = (this.wTimers[cfg.id] || 0) - dt;
        if (this.wTimers[cfg.id] > 0) continue;
        this.wTimers[cfg.id] = Math.max(cfg.min, cfg.base - lv * cfg.step);
        this.castWeapon(cfg.id);
        // v24: 진화 무기·고레벨 무기는 발사 때마다 무지개 잔광을 두른다
        if (this.evolved[cfg.id] || lv >= 4) {
          const c = PALETTE[Math.floor(Math.random() * PALETTE.length)];
          this.fxRing(this.player.x, this.player.y, this.evolved[cfg.id] ? 34 : 24, c, {
            dur: this.evolved[cfg.id] ? 330 : 220,
            width: this.evolved[cfg.id] ? 5 : 3,
            scale: 2.4,
            depth: 10,
            alpha: 0.7,
          });
          this.fxSpark(this.player.x, this.player.y, c, this.evolved[cfg.id] ? 5 : 3, { speed: 170, life: 0.3, r: 4.5 });
        }
        // 아르카나 '메아리 팔레트': 25% 확률로 한 번 더
        if (this.hasArcana('echo') && Math.random() < 0.25) {
          this.time.delayedCall(110, () => this.scene.isActive() && this.castWeapon(cfg.id));
        }
      }
    }

    castWeapon(id) {
      switch (id) {
        case 'hammer': this.castHammer(); break;
        case 'bubble': this.castBubble(); break;
        case 'duck': this.castDuck(); break;
        case 'popcorn': this.castPopcorn(); break;
        case 'lemon': this.castLemon(); break;
        case 'balloon': this.castBalloon(); break;
        case 'note': this.castNote(); break;
        case 'prism': this.castPrism(); break;
        case 'fan': this.castFan(); break;
        case 'snowball': this.castSnowball(); break;
        case 'meteor': this.castMeteor(); break;
        case 'thunder': this.castThunder(); break;
        default: break;
      }
    }
    spawnChest(x, y) {
      const cx = Phaser.Math.Clamp(x, 60, WORLD - 60);
      const cy = Phaser.Math.Clamp(y, 60, WORLD - 60);
      const c = this.chests.create(cx, cy, 'chest_tex').setDepth(7);
      this.tweens.add({ targets: c, scale: 1.15, yoyo: true, repeat: -1, duration: 420 });
      return c;
    }

    // v25: 보물상자 잭팟 — 슬롯처럼 1 / 3 / 5 연속 강화가 팡파르와 함께 터진다
    onCollectChest(player, chest) {
      if (!chest || chest.active === false || this.paused) return;
      chest.destroy();
      this.paused = true;
      this.physics.pause();
      const r = Math.random();
      const tier = r < 0.13 ? 5 : r < 0.45 ? 3 : 1;
      this._chestGen = (this._chestGen || 0) + 1;
      const chestGen = this._chestGen;
      this.lastJackpotTier = tier;
      this.jackpotCount = (this.jackpotCount || 0) + 1;
      const tierEl = $('chest-tier');
      const reel = $('chest-reel');
      const rewards = $('chest-rewards');
      const okBtn = $('btn-chest-ok');
      if (tierEl) {
        tierEl.classList.remove('hidden', 'mega');
        tierEl.innerHTML = `<b>${t(tier === 5 ? 'chest.tier5' : tier === 3 ? 'chest.tier3' : 'chest.tier1')}</b>`
          + `<span>${t(tier === 5 ? 'chest.sub5' : tier === 3 ? 'chest.sub3' : 'chest.sub1')}</span>`;
        if (tier >= 3) tierEl.classList.add('mega');
      }
      if (reel) reel.classList.remove('hidden', 'stop');
      if (rewards) rewards.innerHTML = '';
      if (okBtn) okBtn.disabled = true;
      $('chest-modal').classList.remove('hidden');
      SFX.playJackpot(tier);
      if (tier >= 3) this.cameras.main.flash(260, 255, 240, 170);

      // 보상은 미리 정해 두고 한 칸씩 공개한다
      const plan = [];
      for (let i = 0; i < tier; i++) plan.push(this.rollChestReward(i));
      let shown = 0;
      let ticks = 0;
      const tickTimer = setInterval(() => {
        if (this._chestGen !== chestGen || !this.scene.isActive()) { clearInterval(tickTimer); return; }
        SFX.playSlotTick(ticks++);
      }, 95);
      const reveal = () => {
        if (this._chestGen !== chestGen) { clearInterval(tickTimer); return; }
        if (!this.scene.isActive()) { clearInterval(tickTimer); return; }
        if (shown >= plan.length) {
          clearInterval(tickTimer);
          if (reel) reel.classList.add('stop');
          const bonusGems = (this.save.vipActive ? 20 : 10) * tier;
          const bonusCoins = 60 * tier;
          this.runGems += bonusGems;
          this.save.coins += bonusCoins;
          persist();
          if (rewards) rewards.insertAdjacentHTML('beforeend', `<div class="chest-row ${tier >= 3 ? 'big' : ''}">${t('bt.chestCoins', { g: bonusGems, c: bonusCoins })}</div>`);
          if (okBtn) okBtn.disabled = false;
          SFX.playFever();
          this.updateHUD();
          return;
        }
        if (rewards) {
          rewards.insertAdjacentHTML('beforeend', `<div class="chest-row ${shown === plan.length - 1 && tier >= 3 ? 'big' : ''}">${plan[shown]}</div>`);
        }
        SFX.playSlotLand(shown);
        shown++;
        setTimeout(reveal, 250);
      };
      setTimeout(reveal, 430);
      if (okBtn) {
        okBtn.onclick = () => {
          if (okBtn.disabled) return;
          clearInterval(tickTimer);
          $('chest-modal').classList.add('hidden');
          this.paused = false;
          this.physics.resume();
        };
      }
    }

    // 잭팟 한 칸: 진화 > 무기 강화 > 패시브 강화 > 코인 > 보석 > 회복
    rollChestReward(i) {
      const evolvable = this.getEvolvableWeapons();
      if (evolvable.length > 0) {
        const evoId = evolvable[0];
        this.tryEvolveWeapon(evoId);
        const w = WEAPONS[evoId];
        const p = PASSIVES[w.pair];
        return `🌟 <b>[${t('chest.evolve')}]</b> ${w.icon}+${p.icon} → <b>${L(w, 'evoName')}</b>`;
      }
      const upW = Object.keys(this.weapons).filter((k) => this.weapons[k] < 5);
      const upP = Object.keys(this.passives).filter((k) => this.passives[k] < 5);
      const roll = Math.random();
      if (upW.length && (roll < 0.5 || !upP.length)) {
        const wId = upW[Math.floor(Math.random() * upW.length)];
        this.addWeapon(wId);
        const w = WEAPONS[wId];
        return t('chest.weaponUp', { icon: w.icon, name: L(w), lv: this.weapons[wId] });
      }
      if (upP.length && roll < 0.82) {
        const pId = upP[Math.floor(Math.random() * upP.length)];
        this.addPassive(pId);
        const p = PASSIVES[pId];
        return t('chest.passiveUp', { icon: p.icon, name: L(p), lv: this.passives[pId] });
      }
      if (roll < 0.92) {
        const n = Math.round((70 + Math.random() * 50) * (this.greedMult || 1));
        this.save.coins += n;
        persist();
        return t('chest.coins', { n });
      }
      if (roll < 0.98) {
        const n = 6 + Math.floor(Math.random() * 8);
        this.runGems += n;
        return t('chest.gems', { n });
      }
      this.hp = this.maxHp;
      this.drawHpBar();
      return t('chest.heal');
    }

    castLemon() {
      const target = this.nearestEnemy();
      const baseAng = target
        ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
        : Math.random() * Math.PI * 2;
      const cnt = 1 + Math.floor(this.weapons.lemon / 2);
      for (let i = 0; i < cnt; i++) {
        const a = baseAng + (i - (cnt - 1) / 2) * 0.16;
        const p = this.projectiles.create(this.player.x, this.player.y, 'lemon_tex').setDepth(11);
        p.kind = 'pop';
        p.evo = !!this.evolved.lemon;
        p.dmg = (14 + this.weapons.lemon * 5) * this.atkMult;
        p.setVelocity(Math.cos(a) * 440, Math.sin(a) * 440);
        p.trailR = 4;
        this.time.delayedCall(900, () => p.active && p.destroy());
      }
      this.fxRing(this.player.x, this.player.y, 14, 0xfef08a, { dur: 180, width: 3, scale: 1.8, depth: 10 });
    }

    castBalloon() {
      const evo = !!this.evolved.balloon;
      const tx = Phaser.Math.Clamp(this.player.x + (Math.random() - 0.5) * 200, 60, WORLD - 60);
      const ty = Phaser.Math.Clamp(this.player.y + (Math.random() - 0.5) * 200, 60, WORLD - 60);
      const b = this.add.image(tx, ty, 'balloon_tex').setDepth(14).setScale(0.6);
      this.tweens.add({
        targets: b,
        scale: 1.55,
        duration: 450,
        onComplete: () => {
          b.destroy();
          SFX.playBoom();
          this.stampSplash(tx, ty, 150, 0xfb7185);
          this.damageBreakablesNear(tx, ty, 120, (30 + this.weapons.balloon * 11) * this.atkMult);
          // v24: 풍선 터짐 — 파스텔 색종이 + 이중 링
          this.fxRingDouble(tx, ty, 26, 0xfb7185, { dur: 330, width: 5 });
          for (let k = 0; k < 3; k++) {
            this.fxSpark(tx, ty, PALETTE[Math.floor(Math.random() * PALETTE.length)], 5, { speed: 200, life: 0.4, r: 5, r0: 12 });
          }
          this.enemies.getChildren().forEach((e) => {
            if (Phaser.Math.Distance.Between(tx, ty, e.x, e.y) < 120) {
              this.damageEnemy(e, (30 + this.weapons.balloon * 11) * this.atkMult, tx, ty, 110, evo);
            }
          });
        },
      });
    }

    castNote() {
      const cnt = 4 + this.weapons.note * 2;
      for (let i = 0; i < cnt; i++) {
        const a = (Math.PI * 2 * i) / cnt;
        const n = this.projectiles.create(this.player.x, this.player.y, 'note_tex').setDepth(11);
        n.kind = 'pop';
        n.evo = !!this.evolved.note;
        n.dmg = (18 + this.weapons.note * 6) * this.atkMult;
        n.setVelocity(Math.cos(a) * 270, Math.sin(a) * 270);
        this.time.delayedCall(950, () => n.active && n.destroy());
      }
      this.stampSplash(this.player.x, this.player.y, 110, 0xc084fc);
      // v24: 음표 링이 사방으로 뻗어나간다
      this.fxRing(this.player.x, this.player.y, 24, 0xc084fc, { dur: 340, width: 4, scale: 3.2, depth: 10 });
      this.fxSpark(this.player.x, this.player.y, 0xe9d5ff, 8, { speed: 190, life: 0.3, r: 4 });
    }

    castPrism() {
      const target = this.nearestEnemy();
      const ang = target
        ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
        : Math.random() * Math.PI * 2;
      this.prismBeam(ang);
      // 샤인 고유 능력: 프리즘 빔 2줄
      if (this.perk.prism) this.prismBeam(ang + Math.PI * 0.5);
    }

    prismBeam(ang) {
      const len = 320;
      const ex = this.player.x + Math.cos(ang) * len;
      const ey = this.player.y + Math.sin(ang) * len;
      const evo = !!this.evolved.prism;
      const beam = this.add.line(0, 0, this.player.x, this.player.y, ex, ey, 0xf472b6, 0.9)
        .setOrigin(0, 0).setLineWidth(14 + this.weapons.prism * 3).setDepth(13);
      // v24: 프리즘 빔 — 잔상 빔 + 라인 따라 스파크 + 끝단 충격파
      if (evo) {
        const beam2 = this.add.line(0, 0, this.player.x, this.player.y, ex, ey, 0xffffff, 0.5)
          .setOrigin(0, 0).setLineWidth(5).setDepth(14);
        this.tweens.add({ targets: beam2, alpha: 0, duration: 320, onComplete: () => beam2.destroy() });
      }
      for (let s = 0.15; s <= 1.0; s += 0.12) {
        this.fxDot(this.player.x + Math.cos(ang) * len * s, this.player.y + Math.sin(ang) * len * s, {
          r: 4 + Math.random() * 3,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          life: 0.3,
          depth: 14,
        });
      }
      this.fxRing(ex, ey, 22, 0xf472b6, { dur: 260, width: 4, scale: 2.2 });
      SFX.playFever();
      for (let s = 0.2; s <= 1.0; s += 0.25) {
        this.stampSplash(this.player.x + Math.cos(ang) * len * s, this.player.y + Math.sin(ang) * len * s, 95, PALETTE[Math.floor(Math.random() * PALETTE.length)]);
      }
      this.enemies.getChildren().forEach((e) => {
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y);
        if (d < len) {
          const ea = Math.atan2(e.y - this.player.y, e.x - this.player.x);
          if (Math.abs(Phaser.Math.Angle.Wrap(ea - ang)) < 0.35) {
            this.damageEnemy(e, (34 + this.weapons.prism * 12) * this.atkMult, this.player.x, this.player.y, 90, evo);
          }
        }
      });
      // v25: 빔 줄기에 걸린 필드 오브젝트도 부순다
      if (this.breakables) {
        this.breakables.getChildren().slice().forEach((o) => {
          if (!o.active) return;
          const od = Phaser.Math.Distance.Between(this.player.x, this.player.y, o.x, o.y);
          if (od < len) {
            const oa = Math.atan2(o.y - this.player.y, o.x - this.player.x);
            if (Math.abs(Phaser.Math.Angle.Wrap(oa - ang)) < 0.42) {
              this.damageBreakable(o, (34 + this.weapons.prism * 12) * this.atkMult, this.player.x, this.player.y);
            }
          }
        });
      }
      this.tweens.add({ targets: beam, alpha: 0, duration: 240, onComplete: () => beam.destroy() });
    }

    castFan() {
      const target = this.nearestEnemy();
      const baseAng = target
        ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
        : 0;
      for (let k = -2; k <= 2; k++) {
        const a = baseAng + k * 0.22;
        const p = this.projectiles.create(this.player.x, this.player.y, 'popcorn_tex').setTint(0x10d998).setDepth(11);
        p.kind = 'pop';
        p.evo = !!this.evolved.fan;
        p.dmg = (16 + this.weapons.fan * 5) * this.atkMult;
        p.setVelocity(Math.cos(a) * 320, Math.sin(a) * 320);
        p.trailR = 4;
        this.time.delayedCall(650, () => p.active && p.destroy());
      }
      this.fxSpark(this.player.x, this.player.y, 0x10d998, 6, { speed: 170, life: 0.24, r: 4 });
    }

    castSnowball() {
      const lv = this.weapons.snowball;
      const count = lv >= 5 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const target = this.nearestEnemy();
        const baseA = target ? Math.atan2(target.y - this.player.y, target.x - this.player.x) : Math.random() * Math.PI * 2;
        const a = baseA + (i - (count - 1) / 2) * 0.26;
        const p = this.projectiles.create(this.player.x, this.player.y, 'bubble_tex').setTint(0x7dd3fc).setScale(1.15).setDepth(11);
        p.kind = 'pop';
        p.evo = !!this.evolved.snowball;
        p.dmg = (18 + lv * 6) * this.atkMult;
        p.freeze = (this.perk.freeze || 1) * (400 + lv * 60);
        p.trailR = 5;
        p.setVelocity(Math.cos(a) * 290, Math.sin(a) * 290);
        this.time.delayedCall(900, () => p.active && p.destroy());
      }
      this.fxSpark(this.player.x, this.player.y, 0x7dd3fc, 5, { speed: 150, life: 0.26, r: 4 });
    }

    castMeteor() {
      const lv = this.weapons.meteor;
      const evo = !!this.evolved.meteor;
      const count = (lv >= 5 ? 4 : (lv >= 3 ? 2 : 1)) + (this.perk.meteor || 0);
      for (let i = 0; i < count; i++) {
        const mx = this.player.x + Phaser.Math.Between(-150, 150);
        const my = this.player.y + Phaser.Math.Between(-150, 150);
        const warn = this.add.circle(mx, my, 46, 0x4ade80, 0.25).setStrokeStyle(2, 0x16a34a).setDepth(4);
        this.time.delayedCall(260, () => {
          warn.destroy();
          if (!this.scene.isActive()) return;
          const rad = lv >= 5 ? 115 : 85;
          this.paintAt(mx, my, rad * 0.72);
          this.damageBreakablesNear(mx, my, rad, (28 + lv * 8) * this.atkMult);
          SFX.playShock();
          const boom = this.add.circle(mx, my, 18, 0x4ade80, 0.7).setDepth(14);
          this.tweens.add({ targets: boom, scale: rad / 18, alpha: 0, duration: 280, onComplete: () => boom.destroy() });
          // v24: 별똥별 착탄 — 충격파 링 + 흖날리는 스파크
          this.fxRing(mx, my, rad * 0.45, 0x4ade80, { dur: 320, width: 5, scale: 1.9 });
          this.fxRing(mx, my, rad * 0.22, 0xffffff, { dur: 240, width: 3, scale: 2.4 });
          this.fxSpark(mx, my, 0x86efac, 8, { speed: 230, life: 0.34, r: 5 });
          this.cameras.main.shake(70, 0.0032);
          this.enemies.getChildren().forEach((e) => {
            if (Phaser.Math.Distance.Between(mx, my, e.x, e.y) <= rad) {
              this.damageEnemy(e, (28 + lv * 8) * this.atkMult, mx, my, 120, evo);
            }
          });
        });
      }
    }

    castThunder() {
      const lv = this.weapons.thunder;
      const list = this.enemies.getChildren().slice();
      if (!list.length) return;
      const hits = Math.min(list.length, (lv >= 5 ? 5 : 2 + Math.floor(lv / 2)) + (this.perk.thunder || 0));
      for (let i = 0; i < hits; i++) {
        const e = list[Math.floor(Math.random() * list.length)];
        if (!e || !e.active) continue;
        const bolt = this.add.line(0, 0, e.x, e.y - 160, e.x, e.y, 0xe879f9, 0.95).setOrigin(0, 0).setLineWidth(5).setDepth(15);
        this.tweens.add({ targets: bolt, alpha: 0, duration: 220, onComplete: () => bolt.destroy() });
        // v24: 번개 낙하 — 잔상 볼트 + 지면 스파크 링
        this.time.delayedCall(40, () => {
          if (!this.scene.isActive()) return;
          const b2 = this.add.line(0, 0, e.x + (Math.random() - 0.5) * 18, e.y - 150, e.x, e.y, 0xffffff, 0.7).setOrigin(0, 0).setLineWidth(2.5).setDepth(16);
          this.tweens.add({ targets: b2, alpha: 0, duration: 160, onComplete: () => b2.destroy() });
        });
        this.fxRing(e.x, e.y, 18, 0xe879f9, { dur: 240, width: 4, scale: 2.6 });
        this.fxSpark(e.x, e.y, 0xf5d0fe, 7, { speed: 200, life: 0.3, r: 4 });
        this.paintAt(e.x, e.y, 44);
        this.damageBreakablesNear(e.x, e.y, 54, (26 + lv * 9) * this.atkMult);
        this.damageEnemy(e, (26 + lv * 9) * this.atkMult, e.x, e.y - 20, 80, !!this.evolved.thunder);
      }
    }

    nearestEnemy() {
      let best = null, minD = 99999;
      this.enemies.getChildren().forEach((e) => {
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y);
        if (d < minD) { minD = d; best = e; }
      });
      return best;
    }

    castHammer() {
      const lv = this.weapons.hammer;
      const rad = 110 + lv * 16;
      const hx = this.player.x + (this.player.flipX ? -48 : 48);
      const hy = this.player.y - 10;

      const ring = this.add.circle(hx, hy, 18, 0xffd400, 0.45).setStrokeStyle(4, 0x1e1b4b).setDepth(14);
      const txt = this.add.text(hx, hy - 18, `🔨 ${t('bt.bonk')}`, { fontFamily: 'Jua', fontSize: '22px', color: '#ff2a78', stroke: '#fff', strokeThickness: 4 }).setOrigin(0.5).setDepth(15);
      this.tweens.add({ targets: ring, radius: rad, alpha: 0, duration: 280, onComplete: () => ring.destroy() });
      this.tweens.add({ targets: txt, y: hy - 54, alpha: 0, duration: 420, onComplete: () => txt.destroy() });

      SFX.playSwing();
      this.cameras.main.shake(95, 0.0055);
      this.stampSplash(hx, hy, rad * 1.35, PALETTE[Math.floor(Math.random() * PALETTE.length)]);
      // v24: 뿅망치 충격파 — 이중 링 + 바닥 먼지 + 스파크
      this.fxRingDouble(hx, hy, rad * 0.5, 0xffd400, { dur: 360, width: this.evolved.hammer ? 7 : 5, scale: 2.1 });
      this.fxSpark(hx, hy, 0xffe066, this.evolved.hammer ? 16 : 10, { speed: 240, life: 0.36, r: 5, r0: rad * 0.35 });
      this.fxSpark(hx, hy, 0xffffff, 6, { speed: 150, life: 0.28, r: 4, r0: rad * 0.5 });
      this.damageBreakablesNear(hx, hy, rad, (26 + lv * 10) * this.atkMult);

      this.enemies.getChildren().forEach((e) => {
        if (Phaser.Math.Distance.Between(hx, hy, e.x, e.y) <= rad) {
          this.damageEnemy(e, (26 + lv * 10) * this.atkMult, hx, hy, 120, !!this.evolved.hammer);
        }
      });
    }

    castBubble() {
      const target = this.nearestEnemy();
      const ang = target ? Math.atan2(target.y - this.player.y, target.x - this.player.x) : Math.random() * Math.PI * 2;
      const cnt = Math.min(4, 1 + Math.floor((this.weapons.bubble - 1) / 2));
      SFX.playPop();
      for (let i = 0; i < cnt; i++) {
        const a = ang + (i - (cnt - 1) / 2) * 0.22;
        const p = this.projectiles.create(this.player.x, this.player.y, 'bubble_tex').setDepth(11);
        p.kind = 'bubble';
        p.evo = !!this.evolved.bubble;
        p.dmg = (18 + this.weapons.bubble * 7) * this.atkMult;
        p.setVelocity(Math.cos(a) * 340, Math.sin(a) * 340);
        this.time.delayedCall(1500, () => p.active && p.destroy());
      }
    }

    castDuck() {
      const target = this.nearestEnemy();
      const ang = target ? Math.atan2(target.y - this.player.y, target.x - this.player.x) : 0;
      const cnt = Math.min(3, 1 + Math.floor(this.weapons.duck / 2));
      SFX.playQuack();
      for (let i = 0; i < cnt; i++) {
        const a = ang + i * 0.4;
        const d = this.projectiles.create(this.player.x, this.player.y, 'duck_tex').setDepth(12);
        d.kind = 'duck';
        d.evo = !!this.evolved.duck;
        d.dmg = (22 + this.weapons.duck * 8) * this.atkMult;
        d.setVelocity(Math.cos(a) * 390, Math.sin(a) * 390);
        this.tweens.add({ targets: d, angle: 720, duration: 1200 });
        this.time.delayedCall(520, () => {
          if (d.active && this.player.active) {
            const back = Math.atan2(this.player.y - d.y, this.player.x - d.x);
            d.setVelocity(Math.cos(back) * 430, Math.sin(back) * 430);
          }
        });
        this.time.delayedCall(1200, () => d.active && d.destroy());
      }
    }

    castPopcorn() {
      const evo = !!this.evolved.popcorn;
      const target = this.nearestEnemy();
      const tx = target ? target.x : this.player.x + (Math.random() - 0.5) * 200;
      const ty = target ? target.y : this.player.y + (Math.random() - 0.5) * 200;
      const corn = this.add.image(this.player.x, this.player.y, 'popcorn_tex').setDepth(12);
      this.tweens.add({
        targets: corn,
        x: tx,
        y: ty,
        scale: 1.5,
        duration: 360,
        onComplete: () => {
          corn.destroy();
          SFX.playShock();
          this.stampSplash(tx, ty, 130, 0xffd400);
          this.damageBreakablesNear(tx, ty, 100, (28 + this.weapons.popcorn * 10) * this.atkMult);
          this.fxRingDouble(tx, ty, 24, 0xffd400, { dur: 300, width: 4, scale: 3 });
          this.fxSpark(tx, ty, 0xfff3c4, 9, { speed: 220, life: 0.32, r: 5 });
          this.showFloatText(tx, ty - 28, `🍿 ${t('bt.pop')}`, '#ff7a00', 18);
          this.enemies.getChildren().forEach((e) => {
            if (Phaser.Math.Distance.Between(tx, ty, e.x, e.y) < 95) {
              this.damageEnemy(e, (28 + this.weapons.popcorn * 10) * this.atkMult, tx, ty, 90, evo);
            }
          });
          // 4방향 미니 팝콘탄
          for (let k = 0; k < 4; k++) {
            const a = (Math.PI / 2) * k + 0.4;
            const sub = this.projectiles.create(tx, ty, 'popcorn_tex').setScale(0.75).setDepth(11);
            sub.kind = 'pop';
            sub.evo = evo;
            sub.dmg = (12 + this.weapons.popcorn * 4) * this.atkMult;
            sub.setVelocity(Math.cos(a) * 260, Math.sin(a) * 260);
            this.time.delayedCall(600, () => sub.active && sub.destroy());
          }
        },
      });
    }

    onProjHit(proj, enemy) {
      if (!proj.active || !enemy.active) return;
      if (proj.kind === 'bubble') {
        enemy.frozenUntil = this.time.now + 550;
        this.stampSplash(enemy.x, enemy.y, 70, 0x00b4ff);
        this.fxRing(enemy.x, enemy.y, 14, 0x7dd3fc, { dur: 230, width: 3, scale: 2.4, depth: 12 });
        this.fxSpark(enemy.x, enemy.y, 0xbae6fd, 4, { speed: 140, life: 0.24, r: 4 });
        this.damageEnemy(enemy, proj.dmg, proj.x, proj.y, 40, proj.evo);
        this.trySplit(proj);
        proj.destroy();
      } else if (proj.kind === 'pop') {
        // v23: 눈덩이는 적을 얼려 이동을 멈춘다 (펭구 고유 능력으로 지속시간 증가)
        if (proj.freeze) {
          enemy.frozenUntil = Math.max(enemy.frozenUntil || 0, this.time.now + proj.freeze);
          enemy.setTint(0x7dd3fc);
          this.time.delayedCall(160, () => enemy.active && this.refreshEnemyTint(enemy));
          this.fxRing(enemy.x, enemy.y, 12, 0x7dd3fc, { dur: 240, width: 3, scale: 2.2, depth: 12 });
        }
        this.fxSpark(proj.x, proj.y, 0xfff3c4, 4, { speed: 120, life: 0.2, r: 3.5 });
        this.damageEnemy(enemy, proj.dmg, proj.x, proj.y, 34, proj.evo);
        this.trySplit(proj);
        proj.destroy();
      } else if (proj.kind === 'duck') {
        if (!proj.lastHit || this.time.now - proj.lastHit > 250) {
          proj.lastHit = this.time.now;
          this.fxSpark(proj.x, proj.y, 0xffe066, 4, { speed: 150, life: 0.22, r: 4 });
          this.damageEnemy(enemy, proj.dmg, proj.x, proj.y, 60, proj.evo);
        }
      }
    }

    // 아르카나 '분열 투사체': 명중 시 35% 확률로 두 갈래 분열
    trySplit(proj) {
      if (!this.hasArcana('split') || proj.noSplit || Math.random() >= 0.35) return;
      const v = proj.body ? proj.body.velocity : null;
      const ang = v ? Math.atan2(v.y, v.x) : Math.random() * Math.PI * 2;
      for (let i = 0; i < 2; i++) {
        const a = ang + (i === 0 ? 0.6 : -0.6);
        const p = this.projectiles.create(proj.x, proj.y, 'popcorn_tex').setTint(0x38bdf8).setScale(0.8).setDepth(11);
        p.kind = 'pop';
        p.noSplit = true;
        p.evo = proj.evo;
        p.dmg = proj.dmg * 0.55;
        p.setVelocity(Math.cos(a) * 300, Math.sin(a) * 300);
        this.time.delayedCall(600, () => p.active && p.destroy());
      }
    }

    // v27: 피격 화이트 플래시·눈덩이 빙결이 끝난 뒤 원래 색(엘리트=금색, 빙결 중=하늘색)으로 되돌린다
    refreshEnemyTint(e) {
      if (!e || !e.active) return;
      if (e.frozenUntil && this.time.now < e.frozenUntil) e.setTint(0x7dd3fc);
      else if (e.isElite) e.setTint(e.eliteTint || 0xffd400);
      else e.clearTint();
    }

    damageEnemy(e, dmg, srcX, srcY, knock = 0, evo = false) {
      if (!e.active) return;
      const nowMs = this.time.now;
      const crit = Math.random() < (this.critChance || 0.12);
      const val = Math.max(1, Math.round(dmg * (this.runeBoost || 1) * (crit ? (this.critMult || 1.85) : 1)));
      e.hp -= val;
      if (e.isBoss && e.phase === 1 && e.hp <= e.maxHp * 0.5) this.enterBossPhase2(e);

      // v24: 화이트 플래시 — 맞은 순간 1~2프레임 하얗게 번쩍인다 (v30: 크리티컬은 조금 더 길고 선명하게)
      e.setTintFill(0xffffff);
      // v29: delayedCall 타이머 대신 e.flashUntil — 적 순회 루프에서 제 시간에 복원(피격당 타이머 생성 제거)
      e.flashUntil = nowMs + (crit ? 100 : 64);

      // v30: 피격 방향 — 넉백·스쿼시·카메라 킥의 기준
      const hitAng = Math.atan2(e.y - srcY, e.x - srcX);
      const fromPlayer = Math.atan2(e.y - this.player.y, e.x - this.player.x);

      // v24/v30: 히트스톱 — 크리티컬·강타·보스 피격 순간 짧게 멈춰 손맛을 준다 (쿨다운으로 답답함 방지)
      if (!this.hitstopCooldownAt || nowMs > this.hitstopCooldownAt) {
        const heavy = val >= 60;
        if (crit || heavy || e.isBoss) {
          this.hitstopCooldownAt = nowMs + HITSTOP_COOLDOWN_MS;
          this.hitStop(crit ? HITSTOP_CRIT_MS : e.isBoss ? HITSTOP_BOSS_MS : HITSTOP_HEAVY_MS);
        }
      }

      if (crit) {
        // v30: 크리티컬 팝업 — 골드, 진화 무기 히트는 무지개 + 더 큰 바운스
        const critCol = evo ? RAINBOW_COLS[(this.combo + this.kills) % RAINBOW_COLS.length] : '#ffd400';
        this.showFloatText(e.x, e.y - 62, `${t('bt.crit')} ${val}!`, critCol, 25, { pop: true, big: true });
        this.hitFlash(e.x, e.y, 62, evo ? 0xffffff : 0xffd400);
        this.fxSpark(e.x, e.y, 0xffd400, 9, { speed: 210, life: 0.34, r: 5, depth: 16 });
        if (evo) this.fxSpark(e.x, e.y, PALETTE[Math.floor(Math.random() * PALETTE.length)], 5, { speed: 240, life: 0.32, r: 4.5, depth: 16 });
        this.fxRing(e.x, e.y, 16, 0xffffff, { dur: 240, width: 3, scale: 2.2, depth: 16 });
        if (!this.lastShake || nowMs - this.lastShake > 110) {
          this.lastShake = nowMs;
          this.cameras.main.shake(100, e.isBoss ? 0.0085 : 0.0068);
          this.camKick(fromPlayer, e.isBoss ? 11 : 5.5, 110);
          this.cameras.main.flash(55, 255, 255, 255);
        }
        SFX.playCrit(comboPitch(this.combo || 0));
      } else {
        const isBig = val >= 45;
        const size = isBig ? (evo ? 21 : 19) : (evo ? 16 : 15);
        const color = isBig ? (evo ? '#b45309' : '#ff2a78') : (evo ? '#6d28d9' : '#1e1b4b');
        this.showFloatText(e.x, isBig ? e.y - 38 : e.y - 24, isBig ? `${val}!` : `${val}`, color, size, { pop: isBig });
        if (isBig) {
          this.fxSpark(e.x, e.y, 0xff9ec4, 5, { speed: 130, life: 0.26, r: 4 });
          if (!this.lastShake || nowMs - this.lastShake > 150) {
            this.lastShake = nowMs;
            this.cameras.main.shake(55, e.isBoss ? 0.006 : 0.0032);
            this.camKick(fromPlayer, e.isBoss ? 8 : 3.5, 100);
          }
        } else {
          // v30: 일반 히트에도 잉크 방울이 톡 튀는 풀링 스플래터 (2방울, 할당 0)
          for (let k = 0; k < 2; k++) {
            const a = Math.random() * 6.2832;
            const sp = 80 + Math.random() * 130;
            this.fxDotRaw(e.x, e.y, 2.4 + Math.random() * 2.2, 0xfff6c9, Math.cos(a) * sp, Math.sin(a) * sp, 0.18 + Math.random() * 0.14, 0, 15, 0.95);
          }
          if (e.isBoss) this.camKick(fromPlayer, 6, 90);
          SFX.playHit(comboPitch(this.combo || 0));
        }
      }

      // v30: 리코일 넉백 + 스쿼시/스트레치 (크리티컬은 더 크게, 일반 타격도 살짝 밀려난다)
      const recoil = knock > 0 ? knock * 0.58 : (crit ? 9 : 2.6);
      if (recoil > 0) {
        e.x += Math.cos(hitAng) * recoil;
        e.y += Math.sin(hitAng) * recoil;
      }
      e.squashDur = crit ? 115 : 80;
      e.squashAmt = crit ? 0.22 : 0.15;
      e.squashUntil = nowMs + e.squashDur; // v29: 피격마다 tween 대신 적 루프에서 스쿼시 계산

      if (e.hp <= 0) this.killEnemy(e, srcX, srcY);
    }

    killEnemy(e, srcX, srcY) {
      const isBoss = !!e.isBoss;
      const isElite = !!e.isElite;
      this.kills++;
      this.save.totalKills = (this.save.totalKills || 0) + 1;
      this.addCombo(e.x, e.y);
      const col = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      this.stampSplash(e.x, e.y, isBoss ? 260 : isElite ? 150 : 92, col);
      this.hitFlash(e.x, e.y, isBoss ? 130 : isElite ? 80 : 56, col);

      // v24: 처치 순간 — 물감 방울이 톡 터지듯 스파크 + 충격파 링
      const cnt = isBoss ? 22 : isElite ? 14 : 8;
      this.fxSpark(e.x, e.y, col, cnt, { speed: isBoss ? 330 : 200, life: isBoss ? 0.6 : 0.36, r: isBoss ? 7 : 4.5, r0: isBoss ? 30 : 10 });
      this.fxSpark(e.x, e.y, 0xffffff, isBoss ? 10 : 4, { speed: 170, life: 0.3, r: 4 });
      this.fxRing(e.x, e.y, isBoss ? 60 : isElite ? 30 : 18, col, {
        dur: isBoss ? 520 : 300,
        width: isBoss ? 7 : 4,
        scale: isBoss ? 3.2 : 2.2,
        depth: 14,
      });
      if (!isBoss) SFX.playKill(comboPitch(this.combo || 0));

      // 아르카나 '물감 대폭발': 처치 시 45% 확률로 주변 폭발
      if (this.hasArcana('burst') && Math.random() < 0.45) {
        this.paintAt(e.x, e.y, 74);
        const burst = this.add.circle(e.x, e.y, 22, col, 0.55).setDepth(14);
        this.tweens.add({ targets: burst, scale: 6, alpha: 0, duration: 260, onComplete: () => burst.destroy() });
        this.enemies.getChildren().slice().forEach((o) => {
          if (o.active && o !== e && Phaser.Math.Distance.Between(e.x, e.y, o.x, o.y) < 120) {
            this.damageEnemy(o, (16 + this.lv * 2.4) * this.atkMult, e.x, e.y, 40);
          }
        });
      }

      this.dropGem(e.x, e.y, (isBoss || isElite) ? 'dia' : (Math.random() < 0.08 ? 'dia' : 'xp'));
      // v28: 물감 칠한 자리에서 적을 처치하면 피버 게이지가 미세하게 더 차오른다
      if (this.isOnPainted(e.x, e.y)) this.addFever(0.7 * (this.feverMult || 1) * (this.feverGainMult || 1) * (this.perk.feverGain || 1));
      // v19/v30: 초반 구간(스테이지 길이의 65%까지)은 경험치 보석이 한 번 더 떨어져 레벨업·진화가 빨라진다
      if (this.elapsed < (this.xpBonusUntil || 120) && !isBoss && !isElite && Math.random() < 0.45) {
        this.dropGem(e.x + (Math.random() - 0.5) * 26, e.y + (Math.random() - 0.5) * 26, 'xp');
      }

      if (e.aura) { e.aura.destroy(); e.aura = null; }
      if (isElite) {
        const eliteGems = Math.round(3 * this.hyperReward);
        this.runGems += eliteGems;
        this.showFloatText(e.x, e.y - 44, `👑 💎 +${eliteGems}`, '#a855f7', 16);
        SFX.playBoom();
        this.cameras.main.shake(180, 0.007);
        this.dropGemBurst(e.x, e.y, 9, false);
      }

      if (isBoss) {
        this.bossKillsThisRun = (this.bossKillsThisRun || 0) + 1;
        this.boss = null;
        SFX.setBoss(false);
        this.setExpr('joy', 1400);
        this.save.totalBossKills = (this.save.totalBossKills || 0) + 1;
        if (!this.save.discoveredMobs.includes('mob_boss')) this.save.discoveredMobs.push('mob_boss');
        if (this.save.totalBossKills >= 3 && !this.save.secretsUnlocked.includes('sec_boss3')) {
          this.save.secretsUnlocked.push('sec_boss3');
          this.save.gems += 300;
          this.showFloatText(e.x, e.y - 78, t('bt.secret'), '#9333ea', 18);
        }
        $('hud-boss-bar').classList.add('hidden');
        $('hud-boss-bar').classList.remove('phase2');
        checkArcanaUnlocks();
        const bossGems = Math.round((this.save.vipActive ? 40 : 20) * this.hyperReward);
        this.runGems += bossGems;
        // v23/v30: 보스 격파 셀레브레이션 — 정지 프레임 → 0.35초 슬로모 펄스 + 방사형 물감 폭발 + 전용 격파음
        this.hitStop(140);
        this.enemySlowUntil = this.time.now + 560;
        this.slowMoPulse(SLOWMO_PULSE_MS, 2.2, 150);
        this.bossPaintNova(e.x, e.y);
        this.dropGemBurst(e.x, e.y, 22, true);
        this.setExpr('joy', 1600);
        if (this.avatar) this.avatar.setScale(this.avatarBaseScale * 1.12);
        this.time.delayedCall(260, () => {
          if (this.avatar && this.avatar.active) this.avatar.setScale(this.avatarBaseScale);
        });
        this.spawnChest(e.x, e.y);
        this.showFloatText(e.x, e.y - 52, t('bt.bossKill', { g: bossGems }), '#ff2a78', 22, { pop: true, big: true });
        SFX.playBossKill();
        this.camKick(Math.atan2(e.y - this.player.y, e.x - this.player.x), 16, 220);
        this.cameras.main.shake(430, 0.016);
        this.cameras.main.flash(340, 255, 240, 160);

        // 첫 보스 격파 후 아르카나 한 장 더 (다른 모달이 닫힌 뒤 표시)
        if (this.bossKillsThisRun === 1 && !this.secondArcanaOffered) {
          this.secondArcanaOffered = true;
          this.pendingSecondArcana = true;
        }
      }
      e.destroy();
    }


    // ================= v23: 콤보 · 히트스톱 · 보스 연출 =================
    hitStop(ms = 120) {
      this.physics.world.pause();
      this.hitstopUntil = this.time.now + ms;
      this.hitstopCount = (this.hitstopCount || 0) + 1;
    }

    // v30: 쿨다운 스로틀 히트스톱 — 일반 플레이가 끊기지 않게 최소 간격을 둔다
    tryHitStop(ms = HITSTOP_CRIT_MS) {
      const nowMs = this.time.now;
      if (this.hitstopCooldownAt && nowMs <= this.hitstopCooldownAt) return false;
      this.hitstopCooldownAt = nowMs + HITSTOP_COOLDOWN_MS;
      this.hitStop(ms);
      return true;
    }

    // v30: 방향성 마이크로 카메라 킥 — 때린 방향으로 카메라를 순간적으로 밀었다가 감쇠시킨다 (월드 px)
    camKick(angle, power = 5, dur = 110) {
      this.camKickAng = angle;
      this.camKickPow = power;
      this.camKickDur = dur;
      this.camKickUntil = this.time.now + dur;
      this.camKickCount = (this.camKickCount || 0) + 1;
    }

    // v30: 짧은 슬로모 펄스 — Arcade 물리 timeScale을 잠시 올려 적·투사체가 슬로모션처럼 흐른다
    slowMoPulse(ms = SLOWMO_PULSE_MS, scale = 2.2, delayMs = 0) {
      const fire = () => {
        if (!this.scene || !this.scene.isActive() || !this.physics || !this.physics.world) return;
        this.slowMoScale = scale;
        this.physics.world.timeScale = scale / (this.speedMult || 1);
        this.slowMoUntil = this.time.now + ms;
        this.slowMoCount = (this.slowMoCount || 0) + 1;
      };
      if (delayMs > 0) this.time.delayedCall(delayMs, fire);
      else fire();
    }

    addCombo(x, y) {
      this.combo += 1;
      this.comboTimer = COMBO_WINDOW;
      if (this.combo > this.comboMax) this.comboMax = this.combo;
      if (this.combo % 4 === 0) SFX.playCombo(comboPitch(this.combo));
      if (this.combo === 25 || this.combo === 50 || this.combo === 100 || this.combo === 150) {
        const livesave = getSave();
        livesave.bestCombo = Math.max(livesave.bestCombo || 0, this.combo);
        persist();
        checkArcanaUnlocks();
        const bonus = this.combo >= 100 ? 3 : this.combo >= 50 ? 2 : 1;
        this.runGems += bonus;
        this.save.coins += this.combo * 6;
        persist();
        this.showFloatText(x, y - 56, t('combo.milestone', { n: this.combo }), '#ffd400', 20);
        this.cameras.main.flash(200, 255, 230, 130);
        SFX.playFever();
      }
      this.updateComboHud();
    }

    resetCombo() {
      this.combo = 0;
      this.comboTimer = 0;
      this.updateComboHud();
    }

    updateComboHud() {
      const el = $('hud-combo');
      if (!el) return;
      if (this.combo < 3) {
        el.classList.add('hidden');
        el.classList.remove('hit');
        return;
      }
      el.classList.remove('hidden');
      const tierCls = this.combo >= 60 ? 'c3' : this.combo >= 25 ? 'c2' : 'c1';
      el.innerHTML = `<b>${this.combo}</b><span>COMBO</span>`;
      el.className = `combo-badge ${tierCls}`;
      // 팝 애니메이션 재시작
      void el.offsetWidth;
      el.classList.add('hit');
    }

    drawDashedRing(g, x, y, r, color, alpha, segs = 16) {
      g.lineStyle(4, color, alpha);
      for (let i = 0; i < segs; i++) {
        const a0 = (Math.PI * 2 * i) / segs;
        g.beginPath();
        g.arc(x, y, r, a0, a0 + (Math.PI * 2) / segs * 0.55);
        g.strokePath();
      }
    }

    // 바닥 위험 장판 예고 → 1.2초 뒤 물감/먹물 폭발 (점선 원 + 채워지는 원)
    groundTelegraph(x, y, r, delay = 1200, dmg = 12, color = 0xff2a78) {
      const g = this.add.graphics().setDepth(5);
      const proxy = { p: 0 };
      let done = false;
      const tw = this.tweens.add({
        targets: proxy,
        p: 1,
        duration: delay,
        ease: 'Sine.easeIn',
        onUpdate: () => {
          if (!g.scene) return;
          g.clear();
          this.drawDashedRing(g, x, y, r, color, 0.9);
          g.fillStyle(color, 0.08 + 0.18 * proxy.p);
          g.fillCircle(x, y, Math.max(4, r * proxy.p));
          g.lineStyle(3, 0xffffff, 0.4 + 0.4 * proxy.p);
          g.strokeCircle(x, y, r);
          g.lineStyle(2, 0xffffff, 0.25 + 0.3 * proxy.p);
          g.strokeCircle(x, y, Math.max(4, r * proxy.p));
        },
        onComplete: () => {
          done = true;
          if (g.scene) g.destroy();
          if (!this.scene.isActive() || this.paused) return;
          this.groundExplode(x, y, r, dmg, color);
        },
      });
      this.time.delayedCall(delay + 40, () => {
        if (!done && g.scene) g.destroy();
        if (tw) tw.stop();
      });
    }

    groundExplode(x, y, r, dmg = 12, color = 0xff2a78) {
      this.paintAt(x, y, r * 1.6);
      this.hitFlash(x, y, r * 1.2, color);
      SFX.playBoom();
      const ring = this.add.circle(x, y, r * 0.5, color, 0.6).setDepth(14);
      this.tweens.add({ targets: ring, scale: 2.6, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = this.add.circle(x, y, 3 + Math.random() * 5, PALETTE[i % PALETTE.length], 0.9).setDepth(15);
        this.tweens.add({
          targets: sp,
          x: x + Math.cos(a) * (r * 0.4 + Math.random() * 40),
          y: y + Math.sin(a) * (r * 0.4 + Math.random() * 40),
          alpha: 0, scale: 0.3, duration: 340, onComplete: () => sp.destroy(),
        });
      }
      this.cameras.main.shake(130, 0.006);
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, x, y) < r + 14) {
        this.takeDamage(Math.max(4, Math.round(dmg * (this.defMult || 1))));
      }
    }

    // 보스의 바닥 장판 공격: 플레이어 예상 위치에 여러 개를 순차 예고
    bossGroundSlam(b, count = 2) {
      const vx = this.player.body ? this.player.body.velocity.x : 0;
      const vy = this.player.body ? this.player.body.velocity.y : 0;
      for (let i = 0; i < count; i++) {
        const ahead = 0.35 + i * 0.3;
        const x = Phaser.Math.Clamp(this.player.x + vx * ahead + (Math.random() - 0.5) * 90, 70, WORLD - 70);
        const y = Phaser.Math.Clamp(this.player.y + vy * ahead + (Math.random() - 0.5) * 90, 70, WORLD - 70);
        const r = Phaser.Math.Between(80, 106);
        this.time.delayedCall(i * 240, () => {
          if (this.scene.isActive() && !this.paused) this.groundTelegraph(x, y, r, 1200, b && b.phase === 2 ? 16 : 12);
        });
      }
    }

    // 보스 2페이즈 (HP 50% 이하): 분노 — 빨라지고 장판·탄막이 늘어난다
    enterBossPhase2(b) {
      if (!b || !b.active || b.phase === 2) return;
      b.phase = 2;
      b.spd = (b.spd || 78) * 1.45;
      b.nextAttackAt = this.time.now + 600;
      b.groundNextAt = this.time.now + 1000;
      if (b.aura) b.aura.setFillStyle(0xff1744, 0.22).setScale(1.25);
      this.cameras.main.flash(340, 255, 70, 130);
      this.cameras.main.shake(380, 0.013);
      this.camKick(Math.atan2(b.y - this.player.y, b.x - this.player.x), 14, 180);
      this.tryHitStop(55);
      SFX.playBossWarn();
      this.setExpr('hurt', 700);
      this.showFloatText(b.x, b.y - 106, t('bt.phase2'), '#ff2a78', 24);
      showWaveWarn(t('bt.phase2'));
      this.showBanner(t('bt.phase2'), t('wave.bossHard'));
      $('hud-boss-bar').classList.add('phase2');
      // 2페이즈 진입 폭발: 보스 주변 물감 파동 + 미니언 4마리
      this.paintAt(b.x, b.y, 240);
      const wave = this.add.circle(b.x, b.y, 60, 0xff2a78, 0.4).setDepth(14);
      this.tweens.add({ targets: wave, scale: 4.5, alpha: 0, duration: 460, onComplete: () => wave.destroy() });
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI * 2 * i) / 4 + Math.random() * 0.4;
        this.spawnMinion(b.x + Math.cos(a) * 96, b.y + Math.sin(a) * 96);
      }
    }

    spawnMinion(x, y) {
      const key = ['mob_ink', 'mob_dust', 'mob_octo'][Math.floor(Math.random() * 3)];
      const m = this.enemies.create(Phaser.Math.Clamp(x, 40, WORLD - 40), Phaser.Math.Clamp(y, 40, WORLD - 40), key).setDepth(8);
      m.setDisplaySize(46, 46);
      m.baseScaleX = m.scaleX;
      m.baseScaleY = m.scaleY;
      m.body.setCircle(15, m.width / 2 - 15, m.height / 2 - 15);
      m.hp = (20 + this.elapsed * 0.9) * this.stage.enemyMult;
      m.maxHp = m.hp;
      m.spd = 96 * (this.hyper ? HYPER.enemySpeed : 1.15);
      m.isBoss = false;
      m.isElite = false;
      m.frozenUntil = 0;
      return m;
    }

    // 보스 처치: 히트스톱 → 물감 대폭발 노바 + 보석 폭탄
    bossPaintNova(x, y) {
      // v24: 보스 처치 — 3중 충격파 + 대량 스파크
      this.fxRing(x, y, 70, 0xffffff, { dur: 760, width: 9, scale: 5, depth: 15 });
      this.time.delayedCall(90, () => this.scene.isActive() && this.fxRing(x, y, 50, 0xffd400, { dur: 680, width: 7, scale: 4.4, depth: 15 }));
      this.time.delayedCall(180, () => this.scene.isActive() && this.fxRing(x, y, 30, 0xff4d8d, { dur: 600, width: 5, scale: 4, depth: 15 }));
      this.fxSpark(x, y, 0xffd400, 26, { speed: 420, life: 0.7, r: 7, r0: 20 });
      for (let i = 0; i < 22; i++) {
        const a = (Math.PI * 2 * i) / 22;
        const d = 60 + Math.random() * 220;
        this.stampSplash(x + Math.cos(a) * d, y + Math.sin(a) * d, 120 + Math.random() * 90, PALETTE[i % PALETTE.length]);
      }
      this.stampSplash(x, y, 320, 0xffd400);
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 20 + Math.random() * 260;
        const sp = this.add.circle(x, y, 4 + Math.random() * 7, PALETTE[i % PALETTE.length], 0.95).setDepth(16);
        this.tweens.add({
          targets: sp, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
          alpha: 0, scale: 0.2, duration: 460 + Math.random() * 260, onComplete: () => sp.destroy(),
        });
      }
      const rings = [0, 160, 320];
      rings.forEach((delay, i) => {
        this.time.delayedCall(delay, () => {
          if (!this.scene.isActive()) return;
          const ring = this.add.circle(x, y, 50, i === 1 ? 0xff4d8d : 0xffd400, 0.45).setDepth(15);
          this.tweens.add({ targets: ring, scale: 4 + i, alpha: 0, duration: 520, onComplete: () => ring.destroy() });
        });
      });
      this.cameras.main.flash(420, 255, 240, 170);
      this.cameras.main.shake(240, 0.012);
      this.cameras.main.zoomTo(1.06, 90, 'Sine.easeOut', true);
      this.time.delayedCall(220, () => this.cameras.main.zoomTo(1, 320, 'Sine.easeInOut', true));
    }

    // 보석 폭탄: 보스·엘리트 처치 시 잔뜩 떨어져 캐릭터로 빨려 들어온다
    dropGemBurst(x, y, count = 16, big = true) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 20 + Math.random() * 130;
        const gtype = (big && i % 5 === 0) ? 'dia' : 'xp';
        if (this.gems.getLength() >= GEM_CAP) { this.grantGemDirect(gtype); continue; } // v29: 보석 상한
        const g = this.gems.create(x + Math.cos(a) * d * 0.3, y + Math.sin(a) * d * 0.3, gtype === 'dia' ? 'gem_dia' : 'gem_xp').setDepth(6);
        g.gemType = gtype;
        g.suckAt = this.time.now + 320 + Math.random() * 180;
        g.suckSpeed = 520 + Math.random() * 220;
        this.tweens.add({
          targets: g,
          x: x + Math.cos(a) * d,
          y: y + Math.sin(a) * d,
          duration: 300,
          ease: 'Cubic.easeOut',
        });
      }
    }

    // v23: 스테이지 클리어(생존 목표 달성) — 무한 모드 해금 + 보상
    onStageClear() {
      this.stageCleared = true;
      const save = getSave();
      const first = !save.endlessUnlocked;
      save.endlessUnlocked = true;
      save.stageClears = (save.stageClears || 0) + 1;
      // v32: 클리어한 스테이지 기록(빠른 색칠·스테이지 랭킹) + 주간 시즌·시즌 패스 적립
      if (!Array.isArray(save.clearedStages)) save.clearedStages = [];
      if (!save.clearedStages.includes(this.stage.id)) save.clearedStages.push(this.stage.id);
      if (!save.stageBest || typeof save.stageBest !== 'object') save.stageBest = {};
      const clearSec = Math.floor(this.elapsed);
      if (!save.stageBest[this.stage.id] || clearSec < save.stageBest[this.stage.id]) save.stageBest[this.stage.id] = clearSec;
      awardSeason(save, 20 + this.stage.num * 5, 40);
      const gems = first ? 200 : 60;
      save.gems += gems;
      this.runGems += 0;
      persist();
      checkArcanaUnlocks();
      SFX.playEvolve();
      this.cameras.main.flash(420, 255, 245, 190);
      this.showFloatText(this.player.x, this.player.y - 96, t('stage.clearBanner'), '#ffd400', 26);
      showToast(t('stage.clearToast', { g: gems }));
      const el = $('hud-stage-intro');
      if (el) {
        el.innerHTML = `<div class="si-stage">🏁 ${t('stage.clearBanner')}</div>
          <div class="si-gimmick">${t('stage.clearSub')}</div>`;
        el.classList.remove('hidden');
        el.classList.add('show', 'clear');
        if (this._introT) clearTimeout(this._introT);
        this._introT = setTimeout(() => {
          el.classList.remove('show', 'clear');
          setTimeout(() => el.classList.add('hidden'), 400);
        }, 3600);
      }
      this.updateHUD();
    }

    showStageIntro() {
      const el = $('hud-stage-intro');
      if (!el) return;
      const st = this.stage;
      const perkLabel = t(`perk.${this.hero.id}`);
      const gi = L(st, 'gimmickName');
      // v31.1: 2줄 슬림 배너 — 스테이지 + (기믹 · 영웅). 능력치 요약은 로비·영웅 화면에 그대로 남는다
      const heroShort = L(this.hero).replace(/\s*[(（].*[)）]\s*$/, '');
      el.title = `🦸 ${L(this.hero)} · ${perkLabel}`;
      el.innerHTML = `
        <div class="si-stage">${st.icon} Stage ${st.num} · ${L(st)}${this.endless ? ' · <b>∞ ENDLESS</b>' : ''}</div>
        <div class="si-gimmick">${t('stage.gimmickTag', { name: gi })} · 🦸 ${heroShort}</div>
      `;
      el.classList.remove('hidden');
      el.classList.add('show');
      if (this._introT) clearTimeout(this._introT);
      this._introT = setTimeout(() => {
        el.classList.remove('show');
        setTimeout(() => el.classList.add('hidden'), 400);
      }, 4200);
    }

    drawHpBar() {
      if (!this.hpFill) return;
      this.hpFill.setSize(Math.max(0, (this.hp / this.maxHp) * 50), 5);
    }
    // v29: 경험치 지급 공통 경로 (보석 획득과 상한 초과 직접 합산이 같은 규칙을 쓰도록 분리)
    gainXp(amount) {
      this.xp += amount;
      if (this.xp >= this.nextXp) {
        this.xp -= this.nextXp;
        this.lv++;
        if (this.lv === 2 && !this.firstLevelAt) this.firstLevelAt = this.elapsed;
        this.nextXp = Math.round(this.nextXp * 1.22 + 3);
        this.queueLevelUp();
      }
    }

    // v29: 보석 상한(GEM_CAP) 초과 드롭은 스프라이트를 만들지 않고 즉시 보상으로 합산 (경제는 동일)
    grantGemDirect(type) {
      if (type === 'dia') this.runGems += Math.max(1, Math.round(2 * this.hyperReward));
      else this.gainXp(Math.round((this.xpPerGem || 3) * (this.elapsed < (this.xpBonusUntil || 120) ? 1.05 : 1)));
    }

    dropGem(x, y, type) {
      if (this.gems.getLength() >= GEM_CAP) { this.grantGemDirect(type); return null; }
      const g = this.gems.create(x, y, type === 'dia' ? 'gem_dia' : 'gem_xp').setDepth(6);
      g.gemType = type;
      return g;
    }

    onCollectGem(player, g) {
      if (!g.active || this.paused) return;
      const type = g.gemType;
      g.destroy();
      // v23: 연속 획득하면 음이 계단식으로 올라가는 젬 연쇄 사운드
      const gnow = this.time.now;
      if (gnow - (this.gemChainAt || 0) < 700) this.gemChain = Math.min(30, (this.gemChain || 0) + 1);
      else this.gemChain = 0;
      this.gemChainAt = gnow;
      SFX.playGemChain(this.gemChain);
      this.grantGemDirect(type);
    }

    onPlayerHit(player, enemy) {
      if (!enemy.active || this.paused) return;
      const base = enemy.isBoss ? 18 : enemy.isElite ? 13 : 9;
      this.takeDamage(Math.max(1, Math.round(base * (this.defMult || 1))));
    }

    // v21: 450ms 무적 동안 명확한 깜빡임(점멸) 피드백 — 무적 판정과 같은 시계를 써서 정확하다
    // v22: 보이는 모찌 아바타에 직접 적용
    updateHurtBlink() {
      const p = this.avatar || this.player;
      if (!p || !p.active) return;
      const since = this.time.now - (this.lastHurt || 0);
      if (this.lastHurt && since >= 0 && since < INVULN_MS) {
        p.setAlpha(Math.floor(since / BLINK_STEP_MS) % 2 === 0 ? 1 : 0.22);
      } else if (p.alpha !== 1) {
        p.setAlpha(1);
      }
    }

    takeDamage(amount) {
      if (this.paused) return;
      if (this.time.now < (this.dashInvulnUntil || 0)) return; // v25: 대시 무적
      if (this.feverTimer > 0) return; // 피버 중 무적!
      if (this.lastHurt && this.time.now - this.lastHurt <= INVULN_MS) return;
      this.lastHurt = this.time.now;
      this.noHitTime = 0;
      // v28: 먹물 룬 '질주하는 먹물' — 받는 피해 증가
      if (this.dmgTakenMult && this.dmgTakenMult !== 1) amount = Math.max(1, Math.round(amount * this.dmgTakenMult));
      this.hp -= amount;
      SFX.playHurt();
      this.cameras.main.shake(150, 0.011);
      this.cameras.main.flash(90, 255, 90, 120);
      this.fxRing(this.player.x, this.player.y, 26, 0xff4d8d, { dur: 320, width: 5, scale: 2.8, depth: 16 });
      this.fxSpark(this.player.x, this.player.y, 0xff9ec4, 8, { speed: 190, life: 0.34, r: 4 });
      this.hitFlash(this.player.x, this.player.y, 62, 0xff4d8d);
      if (this.avatar) {
        this.avatar.setTint(0xff4d8d);
        this.time.delayedCall(150, () => this.avatar && this.avatar.active && this.avatar.clearTint());
      }
      this.setExpr('hurt', 520);
      this.updateHurtBlink();

      // 아르카나 '물감 가시': 피격 반격
      if (this.hasArcana('thorn')) {
        this.paintAt(this.player.x, this.player.y, 74);
        const ring = this.add.circle(this.player.x, this.player.y, 32, 0x10d998, 0.45).setDepth(15);
        this.tweens.add({ targets: ring, scale: 5, alpha: 0, duration: 280, onComplete: () => ring.destroy() });
        this.fxRingDouble(this.player.x, this.player.y, 30, 0x10d998, { dur: 320, width: 5 });
        this.fxSpark(this.player.x, this.player.y, 0x6ee7b7, 10, { speed: 230, life: 0.34, r: 5 });
        this.enemies.getChildren().slice().forEach((o) => {
          if (o.active && Phaser.Math.Distance.Between(this.player.x, this.player.y, o.x, o.y) < 150) {
            this.damageEnemy(o, (20 + this.lv * 3) * this.atkMult, this.player.x, this.player.y, 90);
          }
        });
      }

      if (this.hp <= 0) {
        if (this.freeRevives > 0) {
          this.freeRevives--;
          this.hp = this.maxHp;
          this.drawHpBar();
          this.triggerFever();
          this.showFloatText(this.player.x, this.player.y - 56, t('bt.revive'), '#ffd400', 18);
          return;
        }
        this.hp = 0;
        this.drawHpBar();
        this.triggerGameOver();
      }
    }

    showFloatText(x, y, msg, color = '#1e1b4b', size = 15, opts = null) {
      if (!this._floatPool || this._floatPool.some((o) => !o.scene)) {
        this._floatPool = [];
        for (let i = 0; i < FLOAT_POOL_N; i++) {
          const obj = this.add.text(-999, -999, '', {
            fontFamily: 'Jua',
            fontSize: '16px',
            color: '#1e1b4b',
            stroke: '#1e1b4b',
            strokeThickness: 4,
            // v31.1: 밝은 물감·하늘 위에서도 글자가 묻히지 않게 짙은 드롭 섀도
            shadow: { offsetX: 0, offsetY: 2, color: '#0b0a1f', blur: 2, fill: true, stroke: true },
          }).setOrigin(0.5).setDepth(20).setVisible(false).setActive(false);
          this._floatPool.push(obj);
        }
      }
      const o = this._floatPool.find((q) => !q.active);
      if (!o) return;
      const pop = !!(opts && opts.pop);
      const big = !!(opts && opts.big);
      // v31.1: 밝은 글자(노랑·금색·흰색·분홍…)는 짙은 남색 외곽선(+굵게), 어두운 글자는 흰 외곽선
      let lum = 33;
      if (typeof color === 'string' && color.charAt(0) === '#' && color.length >= 7) {
        lum = 0.299 * parseInt(color.slice(1, 3), 16) + 0.587 * parseInt(color.slice(3, 5), 16) + 0.114 * parseInt(color.slice(5, 7), 16);
      }
      const strokeCol = lum >= 96 ? '#1e1b4b' : '#ffffff';
      const strokeW = big ? 5 : (pop ? 4 : 3);
      const strokeMode = `${strokeCol}:${strokeW}`;
      if (o._strokeMode !== strokeMode) {
        o._strokeMode = strokeMode;
        o.setStroke(strokeCol, strokeW);
      }
      // v29: 색·크기는 바뀔 때만 스타일을 다시 쓴다 (setColor/setFontSize 각각이 텍스트 캔버스를 다시 굽는다)
      const fs = `${size}px`;
      if (o.style.color !== color) o.setColor(color);
      if (o.style.fontSize !== fs) o.setFontSize(fs);
      o.setText(msg);
      // v31.1: 같은 순간 근처에 뜬 다른 팝업과 겹치면 위로 비켜 쌓는다 (글자 크기별 간격·최대 4칸)
      let sy = y;
      const fpool = this._floatPool;
      const minGap = big ? 44 : (pop ? 36 : 18);
      const stepY = big ? 42 : (pop ? 30 : 16);
      for (let tries = 0; tries < 5; tries++) {
        let clash = false;
        for (let i = 0; i < fpool.length; i++) {
          const q = fpool[i];
          if (!q.active || q === o) continue;
          if (Math.abs(q.x - x) < 74 && Math.abs(q.y - sy) < minGap) { clash = true; break; }
        }
        if (!clash) break;
        sy -= stepY;
      }
      // v24: 크리티컬·강타 숫자는 톡 튀는 팝업으로 (크기·색상 차등)
      // v29: tween 대신 updateFx에서 직접 이동·페이드·팝 스케일을 계산 (팝업당 tween 1~2개 제거)
      o.setPosition(x, sy).setAlpha(1).setScale(pop ? (big ? 0.5 : 0.55) : 1).setVisible(true).setActive(true);
      o.fxAge = 0;
      o.fxLife = pop ? (big ? 0.72 : 0.62) : 0.48;
      o.fxY0 = sy;
      o.fxDist = pop ? (big ? 48 : 40) : 30;
      o.fxPop = pop ? (big ? 2 : 1) : 0;
    }

    // v23: 보석을 몰아 먹어 레벨업이 겹치면 순서대로 카드를 띄운다
    queueLevelUp() {
      if (this.paused || this.pendingLevelUps > 0) {
        this.pendingLevelUps = (this.pendingLevelUps || 0) + 1;
        return;
      }
      this.openLevelUp();
    }

    // ================= v25: 레벨업 카드 (가독성 + 고르는 재미) =================
    // 무기 카드의 스탯 변화 한 줄 (실제 cast 식과 동일한 수치)
    weaponStatLine(id, lv) {
      const st = WEAPON_STATS[id];
      if (!st) return '';
      const cur = lv;
      const next = lv + 1;
      const mul = this.atkMult * (this.runeBoost || 1);
      const d0 = Math.round(st.dmg(Math.max(1, cur)) * mul);
      const d1 = Math.round(st.dmg(next) * mul);
      const pct = d0 > 0 ? Math.round(((d1 - d0) / d0) * 100) : 0;
      const rows = [];
      if (cur === 0) {
        rows.push(`<span class="lv-stat"><i>${t('lvui.dmg')}</i><em>${d1}</em> <u>${t('lvui.stFirst')}</u></span>`);
      } else {
        rows.push(`<span class="lv-stat"><i>${t('lvui.dmg')}</i><s>${d0}</s><b>→</b><em>${d1}</em>${pct > 0 ? `<u>+${pct}%</u>` : ''}</span>`);
      }
      const second = st.range ? 'range' : st.count ? 'count' : st.hits ? 'hits' : null;
      if (second) {
        const f = st[second];
        const a = f(Math.max(1, cur));
        const b = f(next);
        if (a !== b) {
          const label = second === 'range' ? t('lvui.range') : second === 'count' ? t('lvui.count') : t('lvui.hits');
          rows.push(`<span class="lv-stat"><i>${label}</i><s>${a}</s><b>→</b><em>${b}</em></span>`);
        }
      }
      return `<span class="lv-stats">${rows.join('')}</span>`;
    }

    // 패시브 카드의 누적 수치 변화
    passiveStatLine(id, lv) {
      const st = PASSIVE_STATS[id];
      if (!st) return '';
      const a = st.pct * (lv + 1);
      const b = st.pct * (lv + 2);
      const fmt = (v) => `${v > 0 ? '+' : ''}${v}${st.unit}`;
      const body = lv === 0
        ? `<em>${fmt(a)}</em>`
        : `<s>${fmt(a)}</s><b>→</b><em>${fmt(b)}</em>`;
      return `<span class="lv-stats"><span class="lv-stat"><i>${t(st.label)}</i>${body}</span></span>`;
    }

    // v28: 진화가 코앞일 때만 ⭐ 추천
    isEvoImminent(c) {
      if (c.kind === 'evolve') return true;
      if (c.kind === 'weapon') {
        const cur = this.weapons[c.id] || 0;
        const hasPair = (this.passives[WEAPONS[c.id].pair] || 0) > 0;
        return cur >= 4 && hasPair;
      }
      if (c.kind === 'passive') {
        return Object.keys(this.weapons).some((wid) => WEAPONS[wid].pair === c.id && (this.weapons[wid] || 0) >= 5 && !this.evolved[wid]);
      }
      return false;
    }

    // v28: 레벨업 카드 한 줄 효과 (자세한 수치는 일시정지 모달로)
    weaponEffectLine(id, lv) {
      const st = WEAPON_STATS[id];
      if (!st) return '';
      const mul = this.atkMult * (this.runeBoost || 1);
      const d1 = Math.round(st.dmg(Math.max(1, lv + 1)) * mul);
      if (lv === 0) return t('lvui.effWeaponNew', { d: d1 });
      const d0 = Math.round(st.dmg(Math.max(1, lv)) * mul);
      const pct = d0 > 0 ? Math.round(((d1 - d0) / d0) * 100) : 0;
      return t('lvui.effWeapon', { a: d0, b: d1, pct });
    }

    passiveEffectLine(id, lv) {
      const st = PASSIVE_STATS[id];
      if (!st) return '';
      const fmt = (v) => `${v > 0 ? '+' : ''}${v}${st.unit}`;
      const label = t(st.label);
      const a = fmt(st.pct * (lv + 1));
      if (lv === 0) return t('lvui.effPassiveNew', { label, v: a });
      return t('lvui.effPassive', { label, a, b: fmt(st.pct * (lv + 2)) });
    }

    // v25 → v28: 이름 + 한 줄 효과 (+진화 짝꿍만) · 긴 수치는 일시정지로
    levelCardHTML(c, idx, reco) {
      let cls = 'kind-weapon';
      let icon = '💖';
      let name = '';
      let effect = '';
      let pair = '';
      let evo = '';
      if (c.kind === 'evolve') {
        const w = WEAPONS[c.id];
        const p = PASSIVES[w.pair];
        cls = 'kind-evolve';
        evo = 'evo';
        icon = w.icon;
        name = L(w, 'evoName');
        effect = t('lvui.effEvolve');
        pair = `<span class="lv-pair ok"><span>${p.icon}</span><span>${t('lvui.pairShort')} ${L(p)}</span><span class="lp-chk">${t('lvui.owned')}</span></span>`;
      } else if (c.kind === 'weapon') {
        const w = WEAPONS[c.id];
        const cur = this.weapons[c.id] || 0;
        const pairPassive = PASSIVES[w.pair];
        const hasPair = (this.passives[w.pair] || 0) > 0;
        cls = 'kind-weapon';
        icon = w.icon;
        name = L(w);
        effect = this.weaponEffectLine(c.id, cur);
        pair = `<span class="lv-pair ${hasPair ? 'ok' : 'miss'}"><span>${pairPassive.icon}</span><span>${t('lvui.pairShort')} <b>${L(pairPassive)}</b> → <b class="lp-evo">${L(w, 'evoName')}</b></span>${hasPair ? `<span class="lp-chk">${t('lvui.owned')}</span>` : ''}</span>`;
      } else if (c.kind === 'passive') {
        const p = PASSIVES[c.id];
        const cur = this.passives[c.id] || 0;
        const owns = Object.keys(WEAPONS).filter((wid) => WEAPONS[wid].pair === c.id && (this.weapons[wid] || 0) > 0);
        const ready = Object.keys(WEAPONS).some((wid) => WEAPONS[wid].pair === c.id && (this.weapons[wid] || 0) >= 5 && !this.evolved[wid]);
        cls = 'kind-passive';
        icon = p.icon;
        name = L(p);
        effect = this.passiveEffectLine(c.id, cur);
        if (owns.length) {
          const list = owns.slice(0, 2).map((wid) => `${WEAPONS[wid].icon} ${L(WEAPONS[wid])}`).join(', ') + (owns.length > 2 ? ` +${owns.length - 2}` : '');
          pair = `<span class="lv-pair ${ready ? 'ok' : 'miss'}"><span>${t('lvui.passiveEvo', { list })}</span>${ready ? `<span class="lp-chk">${t('lvui.buyFirst')}</span>` : ''}</span>`;
        }
      } else {
        cls = 'kind-heal';
        icon = '💖';
        name = t('levelup.healTitle');
        effect = t('levelup.healDesc');
      }
      return `
        <button class="lv-card ${cls} ${evo} ${reco ? 'reco' : ''}" data-kind="${c.kind}" data-id="${c.id}">
          ${reco ? `<span class="lv-top"><span class="lv-badge b-reco">${t('lvui.reco')}</span></span>` : ''}
          <span class="lv-main">
            <span class="lv-ico">${icon}</span>
            <span class="lv-body">
              <span class="lv-name">${name}</span>
              <span class="lv-eff">${effect}</span>
              ${pair}
            </span>
          </span>
          <span class="lv-key">${idx + 1}</span>
        </button>`;
    }

    openLevelUp() {
      if (this.paused) { this.pendingLevelUps = (this.pendingLevelUps || 0) + 1; return; }
      // 모든 슬롯 만렙 → 리미트 브레이크 자동 적용 (전투를 끊지 않음)
      if (this.isMaxedBuild()) {
        this.applyLimitBreak();
        return;
      }
      this.paused = true;
      this.physics.pause();
      this._lvPicking = false;
      SFX.playLevelUp();
      this.setExpr('joy', 900);
      const box = $('levelup-choices');
      const candidates = [];
      // 1) 진화 가능 무기
      this.getEvolvableWeapons().forEach((wId) => { candidates.push({ kind: 'evolve', id: wId }); });
      // 2) 액티브 무기 후보 (6칸 미만이면 신규 허용, 6칸이면 보유만)
      const wKeys = Object.keys(this.weapons).length < 6 ? Object.keys(WEAPONS) : Object.keys(this.weapons);
      wKeys.forEach((wId) => { if ((this.weapons[wId] || 0) < 5) candidates.push({ kind: 'weapon', id: wId }); });
      // 3) 패시브 후보
      const pKeys = Object.keys(this.passives).length < 6 ? Object.keys(PASSIVES) : Object.keys(this.passives);
      pKeys.forEach((pId) => { if ((this.passives[pId] || 0) < 5) candidates.push({ kind: 'passive', id: pId }); });

      let pool = Phaser.Utils.Array.Shuffle(candidates.slice()).slice(0, 3);
      // 진화 가능 카드는 반드시 한 장 보여준다 (놓치면 재미가 없다)
      const evoNow = candidates.filter((c) => c.kind === 'evolve');
      if (evoNow.length && !pool.some((p) => p.kind === 'evolve')) {
        pool = [evoNow[0], ...pool.slice(0, 2)];
      } else if (!evoNow.length) {
        // v30: 5레벨 무기의 진화 짝 패시브가 아직 없으면 카드 한 장을 확보해 진화가 스테이지 중후반에 자연스럽게 완성되게 한다
        const needPair = Object.keys(this.weapons)
          .filter((k) => this.weapons[k] >= 5 && !this.evolved[k] && !(this.passives[WEAPONS[k].pair] >= 1))
          .map((k) => WEAPONS[k].pair)
          .find((pid) => (this.passives[pid] || 0) < 5 && candidates.some((c) => c.kind === 'passive' && c.id === pid));
        if (needPair && !pool.some((p) => p.kind === 'passive' && p.id === needPair)) {
          pool = [{ kind: 'passive', id: needPair }, ...pool.slice(0, 2)];
        }
      }
      if (!pool.length) pool = [{ kind: 'heal', id: 'heal' }];

      box.classList.remove('picked-all');
      // v28: ⭐ 추천은 진화 임박 카드에만
      box.innerHTML = pool.map((c, i) => this.levelCardHTML(c, i, this.isEvoImminent(c))).join('');

      const ribbon = document.querySelector('#levelup-modal .modal-ribbon');
      if (ribbon) {
        ribbon.textContent = t('levelup.ribbon') + (this.pendingLevelUps > 0 ? ` × ${this.pendingLevelUps + 1}` : '');
        ribbon.classList.add('ribbon-pop');
        setTimeout(() => ribbon.classList.remove('ribbon-pop'), 420);
      }
      $('levelup-modal').classList.remove('hidden');
      const cards = Array.from(box.querySelectorAll('.lv-card'));
      cards.forEach((el, i) => {
        el.style.animationDelay = `${i * 80}ms`;
        el.classList.add('card-in');
        setTimeout(() => SFX.playCardTick(i), 70 + i * 80);
      });
      this._lvCards = cards;
      cards.forEach((btn) => { btn.onclick = () => this.pickLevelCard(btn); });
    }

    pickLevelCard(btn) {
      if (!btn || this._lvPicking) return;
      this._lvPicking = true;
      const { kind, id } = btn.dataset;
      this._lvCards.forEach((c) => c.classList.add(c === btn ? 'picked' : 'dim'));
      $('levelup-choices').classList.add('picked-all');
      const mark = document.createElement('span');
      mark.className = 'lv-pickmark';
      mark.textContent = t('lvui.picked');
      btn.appendChild(mark);
      SFX.playCardPick();
      if (kind === 'evolve') this.tryEvolveWeapon(id);
      else if (kind === 'weapon') this.addWeapon(id);
      else if (kind === 'passive') this.addPassive(id);
      else { this.hp = this.maxHp; this.runGems += 15; this.drawHpBar(); SFX.playPickup(); }
      setTimeout(() => {
        $('levelup-modal').classList.add('hidden');
        this._lvPicking = false;
        this._lvCards = null;
        // v27: 카드 선택 직후 장면이 이미 끝났다면(중단·재시작) 예전 씬의 일시정지를 풀지 않는다
        if (this.scene && this.scene.isActive()) {
          this.paused = false;
          this.physics.resume();
        }
      }, 300);
    }

    reviveWithRainbow() {
      this.hp = this.maxHp;
      this.triggerFever();
      this.enemies.getChildren().forEach((e) => {
        if (!e.isBoss && Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y) < 300) {
          this.damageEnemy(e, 999, this.player.x, this.player.y, 180);
        }
      });
      this.paused = false;
      this.physics.resume();
      this.applySpeed(); // v32: 부활 후에도 1x/2x 배속 유지
    }

    triggerGameOver() {
      this.paused = true;
      this.physics.pause();
      this.physics.world.timeScale = 1;
      this.slowMoUntil = 0;
      this.slowMoScale = 1;
      if (this.time) this.time.timeScale = 1;
      if (this.tweens) this.tweens.timeScale = 1;
      this.camKickUntil = 0;
      if (this.cameras && this.cameras.main) this.cameras.main.setFollowOffset(0, 0);
      SFX.stopBGM();
      SFX.setBoss(false);
      SFX.setFever(false);
      const ffEnd = $('fever-frame');
      if (ffEnd) ffEnd.classList.remove('on');
      // v21: 피격 점멸·보스 화살표 정리
      if (this.avatar && this.avatar.active) this.avatar.setAlpha(1);
      if (this.bossPointer) this.bossPointer.setVisible(false);
      // 마지막 프레임에 목표를 채우고 쓰러진 경우에도 일일 도전 보상을 놓치지 않게
      this.checkDailyClear();

      const paintPct = PAINT_PCT(this.paintedCount);
      const earnedCoins = Math.round((this.kills * 2 + paintPct * 3) * this.greedMult);
      const save = getSave();
      save.coins += earnedCoins;
      save.gems += this.runGems;
      if (this.elapsed > save.bestTime) save.bestTime = Math.floor(this.elapsed);
      if (this.endless) {
        save.endlessBest = Math.max(save.endlessBest || 0, Math.floor(this.elapsed));
      }
      save.bestCombo = Math.max(save.bestCombo || 0, this.comboMax || 0);
      if (this.stage.id === 'candy' && this.elapsed > (save.candyBestTime || 0)) save.candyBestTime = Math.floor(this.elapsed);
      if (paintPct > save.bestPaint) save.bestPaint = paintPct;
      if (paintPct >= 40 && !save.secretsUnlocked.includes('sec_paint40')) {
        save.secretsUnlocked.push('sec_paint40');
        save.gems += 400;
      }
      if (this.elapsed >= 45 && this.noHitTime >= 45 && !save.secretsUnlocked.includes('sec_nohit')) {
        save.secretsUnlocked.push('sec_nohit');
        save.gems += 200;
      }
      // v19: 일일 도전 결과 (목표 달성 보상은 checkDailyClear 에서 즉시 지급)
      let dailyLine = '';
      if (this.daily) {
        const dp = this.dailyProgress();
        if (save.dailyDoneDate === dateKey()) {
          dailyLine = `<div class="go-note daily-done">${t('daily.cleared', { g: this.daily.reward.gems, c: this.daily.reward.coins })}</div>`;
        } else {
          dailyLine = `<div class="go-note">${t('daily.missed', { cur: dp.cur, target: dp.target })}</div>`;
        }
      }
      checkStageAutoUnlock(save);
      // v32: 주간 시즌 점수 + 시즌 패스 XP (생존 시간·보스·클리어)
      const runPts = 10 + Math.min(30, Math.floor(this.elapsed / 15)) + (this.bossKillsThisRun || 0) * 4 + (this.stageCleared ? 15 : 0);
      const runPass = 15 + Math.min(30, Math.floor(this.elapsed / 20)) + (this.bossKillsThisRun || 0) * 3 + (this.stageCleared ? 20 : 0);
      awardSeason(save, runPts, runPass);
      persist();
      // v24: 처치·콤보·생존 기록으로 새 아르카나 해금 확인
      checkArcanaUnlocks();

      const arcLine = this.arcanas.length
        ? `<div class="go-note">${t('go.runes', { list: this.arcanas.map((id) => { const a = getArcana(id); return a ? `${a.icon}${L(a)}` : id; }).join(' · ') })}</div>`
        : '';
      // v23: 생존 시간 티어 (브론즈~마스터) — 다음 티어까지 남은 시간을 함께 보여준다
      const bestForTier = Math.max(save.bestTime || 0, save.endlessBest || 0);
      const tier = tierFor(bestForTier);
      const nt = nextTier(bestForTier);
      const tierBadge = tier
        ? `<span class="tier-badge" style="--tc:${tier.color}">${tier.icon} ${L(tier)}</span>`
        : `<span class="tier-badge dim">${t('tier.none')}</span>`;
      const tierNext = nt
        ? `<span class="tier-next">${t('tier.next', { name: L(nt), n: Math.max(1, nt.min - Math.floor(bestForTier)) })}</span>`
        : `<span class="tier-next">${t('tier.max')}</span>`;
      const clearLine = (!this.endless && !this.stageCleared)
        ? `<div class="go-note">${t('stage.clearHint', { t: fmtTime(this.stage.clearTime || 120) })}</div>`
        : '';
      const powerNow = powerOf(save); // v31: 결과 화면 전투력 카운트업 + 직전 대비 델타
      $('go-summary').innerHTML = `
        <div class="go-power" id="go-power">
          <span class="gp-label">${t('power.resTitle')}</span>
          <b class="gp-val" id="go-power-val">0</b>
          <span class="gp-delta" id="go-power-delta"></span>
        </div>
        <div class="go-stat"><span>${t('go.sTime')}</span><b>${fmtTime(this.elapsed)}</b></div>
        <div class="go-stat"><span>${t('go.sPaint')}</span><b>${paintPct}%</b></div>
        <div class="go-stat"><span>${t('go.sKills')}</span><b>${this.kills}</b></div>
        <div class="go-stat"><span>${t('go.sCombo')}</span><b>x${this.comboMax || 0}</b></div>
        <div class="go-stat"><span>${t('go.sReward')}</span><b>+${earnedCoins} 🪙</b><span>💎 +${this.runGems}</span></div>
        <div class="go-tier">${tierBadge}${tierNext}</div>
        <div class="go-coins" id="go-coins">
          <span class="gc-label">${t('go.coinsTitle')}</span>
          <b class="gc-val" id="go-coin-val">+0</b>
          <span class="gc-bit b1">🪙</span><span class="gc-bit b2">🪙</span><span class="gc-bit b3">🪙</span><span class="gc-bit b4">🪙</span>
        </div>
        <div class="go-nextup" id="go-nextup">${this.nextUpgradeText(save)}</div>
        ${clearLine}
        ${dailyLine}
        ${this.endless ? `<div class="go-note endless">∞ ${t('go.endlessBest', { t: fmtTime(save.endlessBest || 0) })}</div>` : ''}
        ${this.hyper ? `<div class="go-note">${t('go.hyperBonus')}</div>` : ''}
        ${arcLine}
      `;
      const offerWrap = $('go-offer-wrap');
      if (offerWrap) {
        if (save.noAdsBoost) {
          offerWrap.innerHTML = `<div class="go-note" style="color:#0d9488;">${t('go.passActive')}</div>`;
        } else {
          // v32: 보상형 광고 슬롯 ② — 결과 골드 2배 (Safe Mode 에서는 미리보기 상태)
          offerWrap.innerHTML = `
            <div class="go-offer-box${ADS_ENABLED ? '' : ' preview'}">
              <div class="gob-head"><span>${t('ads.gold2x')}</span>${ADS_ENABLED ? '' : `<i class="ad-soon">${t('ads.soon')}</i>`}</div>
              <button class="btn-cartoon btn-yellow" id="btn-go-ad2x" style="width:100%;font-size:12.5px;">${t('ads.gold2xBtn', { c: earnedCoins })}</button>
            </div>
            <button class="btn-ghost" id="btn-go-noads" style="width:100%;">${t('go.offerNoAds')}</button>
          `;
          $('btn-go-ad2x').onclick = async () => {
            if ($('btn-go-ad2x').disabled) return;
            if (!(await requestRewarded('gold2x'))) return;
            save.coins += earnedCoins;
            persist(); SFX.playFever();
            $('btn-go-ad2x').disabled = true;
            $('btn-go-ad2x').textContent = t('go.adDone', { c: earnedCoins });
          };
          // 결과 화면 위로 상점이 올라오지 않으므로(게임오버 모달이 DOM상 뒤에 있음)
          // 상점을 열 때 결과 화면을 잠시 닫아 두고, 상점을 닫으면 결과 화면으로 되돌린다.
          // (그대로 숨겨 두면 일시정지된 전장에 갇혀 로비로 나갈 수 없다)
          $('btn-go-noads').onclick = () => {
            goBackToGameover = true;
            $('gameover-modal').classList.add('hidden');
            openDrawer('shop');
          };
        }
      }
      // v32: 결과 화면 ⚡ 빠른 색칠 버튼 (클리어한 스테이지 · 무한/일일 제외) + 광고 부활 상태
      const qcBtn = $('btn-go-quickclear');
      if (qcBtn) {
        const canQc = !this.endless && !this.daily && (save.clearedStages || []).includes(this.stage.id);
        qcBtn.classList.toggle('hidden', !canQc);
        if (canQc) {
          const qci = quickClearInfo(save);
          qcBtn.innerHTML = `${t('qc.btn')} <small>(${qci.left > 0 ? qci.left + '/3' : '⚡' + qci.tickets})</small>`;
        }
      }
      const adRevBtn = $('btn-revive-ad');
      if (adRevBtn) {
        adRevBtn.disabled = !!this.adRevived;
        adRevBtn.style.opacity = this.adRevived ? '0.55' : '';
      }
      $('gameover-modal').classList.remove('hidden');
      this.playCoinReveal(earnedCoins);
      this.playPowerReveal(powerNow, this.powerAtStart || 0);
      this.renderQuickUpgrade();
      dashUI(null);
    }

    // v31: 결과 화면 🎨 전투력 0 → 최종값 0.8초 카운트업 + 직전 대비 ▲% 배지
    playPowerReveal(finalP, beforeP) {
      const el = $('go-power-val');
      const dEl = $('go-power-delta');
      const box = $('go-power');
      if (!el) return;
      this.goPowerFinal = finalP;
      this.setResultPowerBadge(finalP, beforeP);
      const t0 = performance.now();
      const dur = 800;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - k, 2);
        el.textContent = fmtPower(Math.max(0, Math.round(finalP * eased)));
        if (k < 1) requestAnimationFrame(step);
        else el.textContent = fmtPower(finalP);
      };
      requestAnimationFrame(step);
      if (box) box.title = t('power.title', { n: fmtPowerFull(finalP) });
      if (dEl) { dEl.classList.remove('pop'); void dEl.offsetWidth; dEl.classList.add('pop'); }
    }
    // 결과 화면 전투력 배지 갱신 (원클릭 강화 직후에도 호출)
    setResultPowerBadge(nowP, beforeP) {
      const dEl = $('go-power-delta');
      const box = $('go-power');
      if (box) box.title = t('power.title', { n: fmtPowerFull(nowP) });
      if (!dEl) return;
      const delta = nowP - beforeP;
      if (delta > 0) {
        const pct = beforeP > 0 ? Math.round((delta / beforeP) * 100) : 0;
        dEl.textContent = t('power.resDelta', { p: pct });
        dEl.classList.add('up');
      } else {
        dEl.textContent = t('power.resSame');
        dEl.classList.remove('up');
      }
    }

    // v28: 결과 화면 코인 수령 연출 (카운트업 + 코인 팝) & 「다음 강화까지 N코인」
    playCoinReveal(coins) {
      const el = $('go-coin-val');
      if (!el) return;
      SFX.playGem();
      const t0 = performance.now();
      const dur = 720;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - k, 2);
        el.textContent = `+${Math.round(coins * eased).toLocaleString()}`;
        if (k < 1) requestAnimationFrame(step);
        else el.textContent = `+${coins.toLocaleString()}`;
      };
      requestAnimationFrame(step);
    }

    nextUpgradeText(save) {
      const opts = UPGRADES.map((it) => {
        const lv = save.upgrades[it.k] || 0;
        return { it, lv, isMax: lv >= it.max, cost: it.base + lv * it.step };
      }).filter((o) => !o.isMax).sort((a, b) => a.cost - b.cost);
      if (!opts.length) return t('go.maxUp');
      const gap = Math.max(0, opts[0].cost - save.coins);
      if (gap <= 0) return t('go.readyUp');
      return t('go.nextUp', { n: gap.toLocaleString() });
    }

    // v25: 결과 화면 원클릭 영구 강화 — 방금 번 코인으로 바로
    renderQuickUpgrade() {
      const el = $('go-quickup');
      if (!el) return;
      const save = getSave();
      const nu = $('go-nextup');
      if (nu) nu.textContent = this.nextUpgradeText(save);
      const opts = UPGRADES.map((it) => {
        const lv = save.upgrades[it.k] || 0;
        return { it, lv, isMax: lv >= it.max, cost: it.base + lv * it.step };
      }).filter((o) => !o.isMax).sort((a, b) => a.cost - b.cost).slice(0, 3);
      if (!opts.length) {
        el.innerHTML = `<div class="gq-bought">${t('goup.max')}</div>`;
        return;
      }
      el.innerHTML = `
        <div class="gq-head"><b>${t('goup.title')}</b><span>${t('goup.coins', { n: save.coins })}</span></div>
        <div class="gq-list">
          ${opts.map((o) => `
            <button class="gq-btn" data-k="${o.it.k}" data-cost="${o.cost}" ${save.coins < o.cost ? 'disabled' : ''} title="${L(o.it, 'desc')}">
              <span class="gq-ic">${o.it.icon}</span>
              <b class="gq-name">${L(o.it)}</b>
              <small class="gq-lv">Lv.${o.lv}→${o.lv + 1}</small>
              <span class="gq-cost">🪙 ${o.cost}</span>
            </button>`).join('')}
        </div>`;
      el.querySelectorAll('.gq-btn').forEach((b) => {
        b.onclick = () => {
          const cost = Number(b.dataset.cost);
          if (!cost || save.coins < cost) return;
          const prevP = powerOf(save);
          save.coins -= cost;
          save.upgrades[b.dataset.k] = (save.upgrades[b.dataset.k] || 0) + 1;
          persist();
          SFX.playLevelUp();
          showToast(t('goup.bought'));
          // v31: 결과 화면 전투력 즉시 갱신 + 로비 배지 델타 팝
          const nowP = powerOf(save);
          const pv = $('go-power-val');
          if (pv) pv.textContent = fmtPower(nowP);
          this.setResultPowerBadge(nowP, this.powerAtStart || 0);
          this.goPowerFinal = nowP;
          refreshPower(prevP);
          this.renderQuickUpgrade();
        };
      });
    }

    dailyProgress() {
      if (!this.daily) return { cur: 0, target: 0, done: false };
      const g = this.daily.goal;
      const paintPct = PAINT_PCT(this.paintedCount);
      let raw = 0;
      if (g.stat === 'time') raw = Math.floor(this.elapsed);
      else if (g.stat === 'paint') raw = paintPct;
      else if (g.stat === 'kills') raw = this.kills;
      else if (g.stat === 'bosses') raw = this.bossKillsThisRun || 0;
      return { cur: Math.min(raw, g.target), raw, target: g.target, done: raw >= g.target };
    }

    updateHUD() {
      const paintPct = PAINT_PCT(this.paintedCount);
      $('hud-lv').textContent = `LV.${this.lv}`;
      $('hud-xp-fill').style.width = `${Math.min(100, (this.xp / this.nextXp) * 100)}%`;
      $('hud-timer').textContent = fmtTime(this.elapsed);
      $('hud-paint').textContent = `${paintPct}%`;
      $('hud-kills').textContent = this.kills;
      $('hud-gems').textContent = this.runGems;
      $('hud-fever-fill').style.width = `${Math.round(this.fever)}%`;
      $('hud-fever-text').textContent = this.feverTimer > 0
        ? t('hud.feverOn', { s: this.feverTimer.toFixed(1) })
        : t('hud.fever', { p: Math.round(this.fever) });

      const lb = this.limitBreak || 0;
      const dailyEl = $('hud-daily');
      if (dailyEl) {
        if (this.daily) {
          const dp = this.dailyProgress();
          dailyEl.classList.remove('hidden');
          dailyEl.textContent = t('daily.hud', { cur: dp.cur, target: dp.target });
        } else {
          dailyEl.classList.add('hidden');
        }
      }
      const lbEl = $('hud-limit');
      if (lbEl) {
        lbEl.classList.toggle('hidden', lb <= 0);
        lbEl.textContent = t('hud.limit', { n: lb });
      }
      const endEl = $('hud-endless');
      if (endEl) endEl.classList.toggle('hidden', !this.endless);

      // v18: 획득한 아이콘만 작은 칩으로 (빈 슬롯 없음) · 상세는 일시정지에서
      const equipEl = $('hud-equip');
      if (equipEl) {
        const chips = [];
        this.arcanas.forEach((id) => {
          const a = getArcana(id);
          if (a) chips.push({ key: `a:${id}`, cls: 'arcana', icon: a.icon, title: L(a) });
        });
        Object.entries(this.weapons).forEach(([k, lv]) => {
          const w = WEAPONS[k];
          if (!w) return;
          const isEvo = !!this.evolved[k];
          chips.push({ key: `w:${k}:${lv}:${isEvo ? 1 : 0}`, cls: isEvo ? 'evolved' : '', icon: w.icon, star: isEvo, title: `${isEvo ? L(w, 'evoName') : L(w)} Lv.${lv}` });
        });
        Object.entries(this.passives).forEach(([k, lv]) => {
          const p = PASSIVES[k];
          if (!p) return;
          chips.push({ key: `p:${k}:${lv}`, cls: 'passive', icon: p.icon, title: `${L(p)} Lv.${lv}` });
        });
        const sig = chips.map((c) => c.key).join('|');
        if (sig !== this._equipSig) {
          this._equipSig = sig;
          // v31: 좌하단 미니 핍은 최대 6개까지 (상세는 일시정지 장비 창에서)
          const pips = chips.slice(0, 6);
          equipEl.innerHTML = pips.map((c) =>
            `<div class="equip-chip ${c.cls}" title="${c.title}">${c.icon}${c.star ? '<i class="ec-star">★</i>' : ''}</div>`).join('');
          equipEl.title = chips.map((c) => c.title).join(' · ');
        }
      }

      if (this.boss && this.boss.active) {
        const bt = $('hud-boss-title');
        if (bt) bt.textContent = t('hud.bossName');
      }
    }
  }

  // ---------- 영구 Phaser 인스턴스 & 페이드 전환 ----------
  function ensureGame() {
    if (game) return game;
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-container',
      width: 450,
      height: 800,
      backgroundColor: '#140f33',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER },
      physics: { default: 'arcade', arcade: { debug: false } },
      scene: [BootScene, BattleScene],
    });
    return game;
  }

  function fadeTransition(action) {
    const curtain = $('transition-curtain');
    curtain.classList.add('active');
    setTimeout(() => {
      action();
      setTimeout(() => curtain.classList.remove('active'), 80);
    }, 220);
  }

  // 앱 시작 시 백그라운드 에셋 프리로드!
  ensureGame();

  // ---------- 시작 & 부활/로비 복귀 ----------
  function beginBattle(daily = false) {
    // 판 시작 전 팔레트 룬 선택 (첫 3판은 모달을 건너뛰고 자동 적용)
    const saveNow = getSave();
    checkArcanaUnlocks();
    const unlocked = arcanaPool(saveNow);
    const totalRuns = saveNow.totalRuns || 0;
    const box = $('arcana-choices');

    const startBattle = () => {
      runDaily = daily;
      $('arcana-modal').classList.add('hidden');
      saveNow.totalRuns = (saveNow.totalRuns || 0) + 1;
      persist();
      fadeTransition(() => {
        $('lobby-ui').classList.add('hidden');
        $('hud-ui').classList.remove('hidden');
        $('hud-boss-bar').classList.add('hidden');
        const g = ensureGame();
        g.scene.stop('BattleScene');
        g.scene.start('BattleScene');
      });
    };

    // v28: 첫 3판 보호 — 룬 모달 없이 시작 룬 1장 자동 적용
    if (!daily && totalRuns < 3) {
      const starters = unlocked.filter((a) => a.unlock && a.unlock.type === 'start');
      const src = starters.length ? starters : unlocked;
      const pick = src.length ? src[Math.floor(Math.random() * src.length)] : null;
      runArcanas = pick ? [pick.id] : [];
      SFX.playPop();
      if (pick) showToast(t('rune.autoApplied', { name: L(pick) }));
      startBattle();
      return;
    }

    const pool = Phaser.Utils.Array.Shuffle(unlocked.slice()).slice(0, 3);
    const lockedCount = ARCANA.length - unlocked.length;
    $('arcana-ribbon').textContent = t('rune.ribbon');
    $('arcana-sub').textContent = t('rune.sub')
      + (totalRuns === 3 ? ` · ${t('rune.unlockNotice')}` : '')
      + (lockedCount > 0 ? ` · ${t('rune.lockedNote', { n: lockedCount })}` : '');
    $('btn-arcana-skip').textContent = t('rune.skip');
    box.innerHTML = pool.map((a) => `
      <button class="arcana-card ${a.kind === 'dark' ? 'dark' : ''}" data-id="${a.id}">
        <div class="choice-ico">${a.icon}</div>
        <div class="choice-info">
          <h3>${L(a)}${a.kind === 'dark' ? ` <span class="ar-kind-tag">${t('rune.darkTag')}</span>` : ''}</h3>
          <p>${L(a, 'desc')}</p>
        </div>
      </button>
    `).join('') + (lockedCount > 0
      ? `<div class="arcana-locked-row">${arcanaLockedRow(saveNow)}</div>`
      : '');
    $('arcana-modal').classList.remove('hidden');

    box.querySelectorAll('.arcana-card').forEach((btn) => {
      btn.onclick = () => {
        runArcanas = [btn.dataset.id];
        SFX.playEvolve();
        startBattle();
      };
    });
    $('btn-arcana-skip').onclick = () => {
      runArcanas = [];
      SFX.playPop();
      startBattle();
    };
  }

  $('btn-play').onclick = () => beginBattle(false);

  // v25: 대시 버튼 · 레벨업 카드 키보드 선택 (1 / 2 / 3)
  const dashBtnEl = $('btn-dash');
  if (dashBtnEl) {
    dashBtnEl.onclick = () => {
      if (activeScene && !activeScene.paused) activeScene.tryDash();
    };
  }
  window.addEventListener('keydown', (e) => {
    if (!activeScene || !$('levelup-modal') || $('levelup-modal').classList.contains('hidden')) return;
    const n = Number(e.key);
    if (n >= 1 && n <= 3 && activeScene._lvCards && activeScene._lvCards[n - 1]) {
      e.preventDefault();
      activeScene.pickLevelCard(activeScene._lvCards[n - 1]);
    }
  });

  // v23: 로비의 ∞ 무한 모드 칩 → 스테이지 선택에서 켜고 끈다
  const endChipBtn = $('endless-chip');
  if (endChipBtn) endChipBtn.onclick = () => { SFX.playPop(); openDrawer('stages'); };

  $('btn-pause').onclick = () => {
    if (!activeScene || activeScene.paused) return;
    activeScene.paused = true;
    activeScene.physics.pause();
    renderPauseEquip(activeScene);
    $('btn-pause-sound').textContent = pauseSoundLabel(SFX.isMuted());
    $('pause-modal').classList.remove('hidden');
    dashUI(null);
  };
  $('btn-pause-close').onclick = () => $('btn-resume').onclick();
  $('btn-resume').onclick = () => {
    $('pause-modal').classList.add('hidden');
    if (activeScene) {
      activeScene.paused = false;
      activeScene.physics.resume();
      dashUI(activeScene);
    }
  };
  const pauseSoundLabel = (muted) => `${muted ? '🔇' : '🔊'} ${t('menu.sound')} ${muted ? t('menu.soundOff') : t('menu.soundOn')}`;
  $('btn-pause-sound').onclick = () => {
    const muted = SFX.toggleMute();
    $('btn-pause-sound').textContent = pauseSoundLabel(muted);
  };
  $('btn-pause-quit').onclick = () => {
    fadeTransition(() => {
      $('pause-modal').classList.add('hidden');
      $('hud-ui').classList.add('hidden');
      $('lobby-ui').classList.remove('hidden');
      if (game) {
        game.scene.stop('BattleScene');
        game.scene.start('BootScene');
      }
      activeScene = null;
      SFX.setFever(false);
      SFX.setBoss(false);
      SFX.playTrack('main');
      renderLobby();
    });
  };

  $('btn-revive').onclick = () => {
    const save = getSave();
    if (save.gems < 10) return alert(t('alert.reviveNeed'));
    save.gems -= 10;
    persist();
    goBackToGameover = false;
    $('gameover-modal').classList.add('hidden');
    SFX.startBGM();
    if (activeScene) activeScene.reviveWithRainbow();
  };

  $('btn-to-lobby').onclick = () => {
    fadeTransition(() => {
      goBackToGameover = false;
      $('gameover-modal').classList.add('hidden');
      $('hud-ui').classList.add('hidden');
      $('lobby-ui').classList.remove('hidden');
      SFX.setBoss(false);
      SFX.setFever(false);
      SFX.playTrack('main');
      if (game) {
        game.scene.stop('BattleScene');
        game.scene.start('BootScene');
      }
      activeScene = null;
      renderLobby();
    });
  };

  // QA·디버그용 핸들 (게임 진행에는 영향 없음)
  window.__csDebug = {
    scene: () => activeScene,
    game: () => game,
    save: () => getSave(),
    // v31 QA: 전투력 · 가이드 · 뽑기 결과
    power: () => powerOf(getSave()),
    powerOf: (s) => powerOf(s || getSave()),
    powerBreakdown: (s) => powerBreakdown(s || getSave()),
    fmtPower: (n) => fmtPower(n),
    fmtPowerFull: (n) => fmtPowerFull(n),
    guide: () => ({ idx: guideStepIdx(getSave()), step: getSave().guideStep, skipped: getSave().guideSkipped }),
    gachaLast: () => gachaLast,
    gachaCost: (n) => gachaCostFor(n),
    runGacha: (n) => runGacha(n, gachaCostFor(n), $('drawer-body')),
    arcanaRoom: () => ARCANA.map((a) => ({ id: a.id, unlocked: isArcanaUnlocked(a, getSave()), prog: arcanaProgress(a, getSave()) })),
    pool: () => arcanaPool(getSave()).map((a) => a.id),
    checkArcana: () => checkArcanaUnlocks().map((a) => a.id),
    // v25
    dash: () => activeScene && activeScene.tryDash(),
    breakables: () => (activeScene && activeScene.breakables ? activeScene.breakables.countActive() : -1),
    breakAll: () => {
      if (!activeScene) return 0;
      let n = 0;
      activeScene.breakables.getChildren().slice().forEach((o) => { if (o.active) { activeScene.breakObject(o); n++; } });
      return n;
    },
    jackpot: (tier) => {
      if (!activeScene) return null;
      const n = tier || 3;
      const out = [];
      for (let i = 0; i < n; i++) out.push(activeScene.rollChestReward(i));
      return out;
    },
    openChest: () => {
      if (!activeScene) return null;
      const c = activeScene.spawnChest(activeScene.player.x + 40, activeScene.player.y);
      activeScene.onCollectChest(activeScene.player, c);
      return true;
    },
    lvCard: () => {
      if (!activeScene) return null;
      activeScene.openLevelUp();
      return document.querySelectorAll('#levelup-choices .lv-card').length;
    },
    stats: () => {
      if (!activeScene) return null;
      const s = activeScene;
      return {
        firstLevelAt: +(s.firstLevelAt || 0).toFixed(2), lv: s.lv, dashCount: s.dashCount || 0,
        breakKills: s.breakKills || 0, jackpots: s.jackpotCount || 0,
        siege: !!s.siege1Done, breakables: s.breakables ? s.breakables.countActive() : 0,
      };
    },
    // v28 QA: 난이도 곡선 · 엘리트 · 루프 · 물감통
    stageLevel: () => (activeScene ? activeScene.stageLevel() : -1),
    hpScale: () => (activeScene ? +activeScene.stageHpScale().toFixed(3) : 0),
    spdScale: () => (activeScene ? +activeScene.stageSpdScale().toFixed(3) : 0),
    spawnElite: (type) => { if (!activeScene) return null; const e = activeScene.spawnElite(type); return { type: e.eliteType, hp: Math.round(e.hp), spd: Math.round(e.spd), tint: e.eliteTint }; },
    eliteRaid: () => { if (activeScene) activeScene.eliteRaid(); },
    chestRush: () => { if (activeScene) activeScene.chestRush(); },
    wave: () => { if (activeScene) activeScene.spawnWave(); },
    setElapsed: (sec) => { if (activeScene) activeScene.elapsed = sec; },
    grantCan: () => { if (activeScene) activeScene.activateSplashCan(); return activeScene ? activeScene.canDur : 0; },
    canState: () => (activeScene ? { active: activeScene.canActive(), dur: activeScene.canDur, left: +Math.max(0, activeScene.canUntil - activeScene.elapsed).toFixed(1), zones: activeScene.canZones ? activeScene.canZones.length : 0, done: activeScene.canZonesDone || 0 } : null),
    loopState: () => (activeScene ? { trail: activeScene.loopTrail.length, count: activeScene.loopCount || 0, hit: activeScene.hitLoop || null } : null),
    spawnMobNear: (dx, dy, hpMul) => (activeScene ? activeScene.spawnMobAt(activeScene.player.x + (dx || 0), activeScene.player.y + (dy || 0), { hpMul: hpMul === undefined ? 0.01 : hpMul }) : null),
    // 실제 updateLoopTrail 경로로 고리를 그려 닫힘 폭발을 검증
    simLoop: (r, steps) => {
      const sc = activeScene;
      if (!sc) return null;
      const rad = r || 130;
      const n = steps || 64;
      const before = sc.loopCount || 0;
      const hx = sc.player.x, hy = sc.player.y;
      let now = sc.time.now + 10;
      sc.loopTrail.length = 0;
      sc.loopCdUntil = 0;
      for (let i = 0; i <= n; i++) {
        const a = (Math.PI * 2 * i) / n + (i > n - 6 ? 0.25 : 0);
        sc.player.x = hx + Math.cos(a) * rad;
        sc.player.y = hy + Math.sin(a) * rad;
        now += 16;
        sc.updateLoopTrail(now, 0.016);
      }
      sc.player.x = hx; sc.player.y = hy;
      return { before, after: sc.loopCount || 0, hit: sc.hitLoop || null, trail: sc.loopTrail.length };
    },
    enemiesOnPoint: (x, y) => (activeScene ? activeScene.enemies.getChildren().filter((e) => e.active && Math.abs(e.x - x) < 30 && Math.abs(e.y - y) < 30).length : -1),
    playerPos: () => (activeScene ? { x: activeScene.player.x, y: activeScene.player.y } : null),
    grantArcana: (id) => { if (activeScene) activeScene.applyArcana(id); },
    pause: () => { if (activeScene) { activeScene.paused = true; activeScene.physics.pause(); } },
    resume: () => { if (activeScene) { activeScene.paused = false; activeScene.physics.resume(); } },
    // v32 QA: 코스튬 · 랭킹 · 빠른 색칠 · 시즌 패스 · 2배속 · 광고 슬롯
    v32: () => ({ safeMode: SAFE_MODE, adsEnabled: ADS_ENABLED, battleSpeed: getSave().battleSpeed }),
    costumes: () => ({ bonus: costumeBonus(getSave()), owned: getSave().costumesOwned.slice(), equipped: getSave().costumeEquipped }),
    rank: (tab) => {
      const d = buildRanking(tab || rankTab, getSave());
      return {
        tab: d.tab, myRank: d.myRank, total: d.total, myVal: d.myVal,
        top3: d.entries.slice(0, 3).map((e) => ({ rank: e.rank, name: e.kind === 'me' ? 'me' : L(e.rival), val: e.val })),
      };
    },
    setRankTab: (rt) => { rankTab = rt; if (currentDrawerTab === 'ranking') renderRanking(getSave(), $('drawer-body')); },
    quickInfo: () => quickClearInfo(getSave()),
    quickClear: (id) => doQuickClear(id || getSave().selectedStage),
    pass: () => ({ level: passLevelOf(getSave()), xpInLevel: passXpInLevel(getSave()), xp: getSave().pass.xp, claimableFree: passClaimableFree(getSave()), key: passSeasonInfo().key, number: passSeasonInfo().number }),
    awardSeason: (pts, xp) => { awardSeason(getSave(), pts, xp); persist(); renderLobby(); },
    season: () => ({ weekKey: weekKeyOf(), week: getSave().seasonWeek, nextReset: nextWeekReset().toISOString() }),
    speed: () => (activeScene ? activeScene.speedMult : getSave().battleSpeed),
    setSpeed: (n) => { const s = getSave(); s.battleSpeed = n === 2 ? 2 : 1; persist(); if (activeScene) { activeScene.speedMult = s.battleSpeed; activeScene.applySpeed(); } return s.battleSpeed; },
    openRival: (rid) => openRivalModal(rid),
  };

  renderLobby();
  applyStaticText();
})();
